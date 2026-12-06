import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { Picker } from './Picker.jsx';
import { Tooltip } from './Tooltip.jsx';
import { RETAILERS, STATUSES, getCategories } from '../data/mock.js';
import { useDims } from '../data/DimsContext.jsx';
import { useLab } from '../lab/LabContext.jsx';
import { DimensionsTable } from './DimensionsTable.jsx';
import { TagButton } from './TagPicker.jsx';

/*
 * Плавающая панель под навбаром: появляется, когда верхний блок товара (ProductHeader) ушёл за экран.
 * Сетка — та же, что у шапки (--ph-cols, 5 колонок):
 *   слева (колонки 1–3), два ряда: Status · Retailer · Category / Tags · Published (Status по ширине — до конца Published);
 *   справа (4–5) — таблица размеров как в шапке (без строки parsed), компактная.
 * Поля и размеры — те же, что в шапке (общее состояние ProductHeader и DimsContext): правка здесь сразу видна в шапке.
 * К шапке: клик по пустому месту панели за пределами контейнера; если по бокам есть место — там же кнопка ↑.
 *   anchorRef — ref на блок шапки; f / upd — состояние полей шапки (в т.ч. тег).
 */
const NAVBAR_H = 52;

export function StickyProductBar({ anchorRef, f, upd, published }) {
  const [shown, setShown] = useState(false);
  const id = useId();
  const { lab } = useLab();
  const { cm, inch, setCm, setInch } = useDims();

  useEffect(() => {
    const el = anchorRef.current;
    if (!el) return;
    // шапка целиком ушла под навбар (вверх) — показываем панель
    const io = new IntersectionObserver(([e]) => setShown(!e.isIntersecting && e.boundingClientRect.top < NAVBAR_H), {
      rootMargin: `-${NAVBAR_H}px 0px 0px 0px`,
      threshold: 0,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [anchorRef]);

  // кнопка ↑ — справа за контейнером, если там хватает места
  const innerRef = useRef(null);
  const [roomRight, setRoomRight] = useState(false);
  const [hot, setHot] = useState(false); // мышь над пустым местом за контейнером
  useEffect(() => {
    const check = () => {
      const r = innerRef.current?.getBoundingClientRect();
      setRoomRight(!!r && window.innerWidth - r.right >= 56);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [shown]);

  // пустое место панели за контейнером. Проверяем по DOM: события из порталов (окно Tags, тултипы) тоже всплывают сюда
  // по дереву React, но лежат вне панели — их не считаем
  const outside = (e) => e.currentTarget.contains(e.target) && !innerRef.current?.contains(e.target);

  const toTop = () => {
    const el = anchorRef.current;
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - NAVBAR_H - 12, behavior: 'smooth' });
  };

  return (
    <div
      className={`psb ${shown ? 'is-shown' : ''} ${hot ? 'is-hot' : ''}`}
      role="region"
      aria-label="Product summary"
      aria-hidden={!shown}
      inert={!shown ? '' : undefined}
      onClick={(e) => outside(e) && !e.target.closest('.psb-top') && toTop()}
      onMouseMove={(e) => setHot(outside(e))}
      onMouseLeave={() => setHot(false)}
    >
      <div className="page-width">
        <div className="psb-inner" ref={innerRef}>
          <div className="psb-left">
            <div className="psb-cell psb-cell--status" title="Status">
              <span className="sr-only" id={`${id}-s`}>
                Status
              </span>
              <Picker labelId={`${id}-s`} items={STATUSES} value={f.status} onChange={upd('status')} search={false} showColors={lab.statusColors} />
            </div>
            <div className="psb-cell" title="Retailer">
              <span className="sr-only" id={`${id}-r`}>
                Retailer
              </span>
              <Picker labelId={`${id}-r`} items={RETAILERS} value={f.retailer} onChange={upd('retailer')} search />
            </div>
            <div className="psb-cell" title="Category">
              <span className="sr-only" id={`${id}-c`}>
                Category
              </span>
              <Picker labelId={`${id}-c`} items={getCategories(true)} value={f.category} onChange={upd('category')} tree search="auto" searchThreshold={12} />
            </div>

            <div className="psb-meta">
              <span className="psb-label" id={`${id}-t`}>
                Tags
              </span>
              <span className="psb-tags">
                <TagButton labelId={`${id}-t`} value={f.tags} onChange={upd('tags')} />
              </span>
              <span className="psb-label" id={`${id}-p`}>
                Published
              </span>
              <span className="psb-pub">
                <Picker labelId={`${id}-p`} items={published} value={f.published} onChange={upd('published')} search={false} />
              </span>
            </div>
          </div>

          <div className="psb-dims">
            <DimensionsTable cm={cm} inch={inch} setCm={setCm} setInch={setInch} showParsed={false} compact />
          </div>
        </div>
      </div>
      {roomRight && (
        <Tooltip text="К верхнему блоку" hint="Или клик по пустому месту панели" placement="bottom">
          <button type="button" className="psb-top" aria-label="Scroll to product header" onClick={toTop}>
            <Icon name="arrowUp" size={16} />
          </button>
        </Tooltip>
      )}
    </div>
  );
}
