import { useEffect, useId, useState } from 'react';
import { Icon } from './Icon.jsx';
import { Picker } from './Picker.jsx';
import { Tooltip } from './Tooltip.jsx';
import { RETAILERS, getCategories } from '../data/mock.js';
import { useDims } from '../data/DimsContext.jsx';
import { DIM_KEYS } from './DimensionsTable.jsx';

/*
 * Плавающая панель под навбаром: появляется, когда верхний блок товара (ProductHeader) ушёл за экран.
 * Только самое важное. Сетка — та же, что у шапки (10 колонок), поля стоят примерно над своими местами:
 *   1–2 Retailer · 3–4 SKU / Name (где Brand / External Id / Name) · 5–6 Category ·
 *   7–10 (где таблица размеров) Tags, Published, размеры одной строкой.
 * Поля — те же, что в шапке (общее состояние ProductHeader): правка здесь сразу видна в шапке и наоборот.
 * Размеры — только чтение: заданные (≠ 0) в cm, под ними — в in; клик — к таблице размеров.
 * Кнопка ↑ — прокрутить к шапке.
 *   anchorRef — ref на блок шапки; f / upd — состояние полей шапки; tags — теги товара.
 */
const NAVBAR_H = 52;

export function StickyProductBar({ anchorRef, f, upd, tags, published }) {
  const [shown, setShown] = useState(false);
  const id = useId();
  const { cm, inch } = useDims();
  const dims = DIM_KEYS.filter(([k]) => Number(String(cm?.[k] ?? '').replace(',', '.')) > 0);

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

  const toTop = () => {
    const el = anchorRef.current;
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - NAVBAR_H - 12, behavior: 'smooth' });
  };

  return (
    <div className={`psb ${shown ? 'is-shown' : ''}`} role="region" aria-label="Product summary" aria-hidden={!shown} inert={!shown ? '' : undefined}>
      <div className="page-width">
        <div className="psb-inner">
          <div className="psb-cell psb-cell--retailer" title="Retailer">
            <span className="sr-only" id={`${id}-r`}>
              Retailer
            </span>
            <Picker labelId={`${id}-r`} items={RETAILERS} value={f.retailer} onChange={upd('retailer')} search />
          </div>

          <div className="psb-cell psb-id">
            <span className="psb-name" title={f.name}>
              {f.name}
            </span>
            <span className="psb-sku" title="External Id">
              {f.externalId}
            </span>
          </div>

          <div className="psb-cell psb-cell--category" title="Category">
            <span className="sr-only" id={`${id}-c`}>
              Category
            </span>
            <Picker labelId={`${id}-c`} items={getCategories(true)} value={f.category} onChange={upd('category')} tree search="auto" searchThreshold={12} />
          </div>

          <div className="psb-cell psb-right">
            <span className="psb-tags" title="Tags">
              {tags.length ? (
                tags.map((t) => (
                  <span key={t} className="tag">
                    {t}
                  </span>
                ))
              ) : (
                <span className="psb-empty">No tags</span>
              )}
            </span>
            <span className="psb-pub">
              <span className="psb-label" id={`${id}-p`}>
                Published
              </span>
              <Picker labelId={`${id}-p`} items={published} value={f.published} onChange={upd('published')} search={false} />
            </span>

            <Tooltip text="Размеры" hint="Клик — к таблице размеров" placement="bottom">
              <button type="button" className="psb-dims" onClick={toTop} aria-label="Dimensions">
                {dims.length ? (
                  dims.map(([k, label]) => (
                    <span key={k} className="psb-dim">
                      <b>{label === 'FixedSize' ? 'F' : label[0]}</b>
                      <span>{cm[k]}</span>
                      <small>{inch?.[k]}</small>
                    </span>
                  ))
                ) : (
                  <span className="psb-empty">No dimensions</span>
                )}
                <span className="psb-units">
                  <span>cm</span>
                  <small>in</small>
                </span>
              </button>
            </Tooltip>

            <Tooltip text="К верхнему блоку" placement="bottom">
              <button type="button" className="psb-top" aria-label="Scroll to product header" onClick={toTop}>
                <Icon name="arrowUp" size={16} />
              </button>
            </Tooltip>
          </div>
        </div>
      </div>
    </div>
  );
}
