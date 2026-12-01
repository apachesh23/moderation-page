import { useEffect, useId, useState } from 'react';
import { Icon } from './Icon.jsx';
import { Picker } from './Picker.jsx';
import { Tooltip } from './Tooltip.jsx';
import { RETAILERS, getCategories } from '../data/mock.js';

/*
 * Плавающая панель под навбаром: появляется, когда верхний блок товара (ProductHeader) ушёл за экран.
 * Только самое важное: Name / SKU (для ориентира, только чтение), Retailer, Category, Tags, Published.
 * Поля — те же, что в шапке (общее состояние ProductHeader): правка здесь сразу видна в шапке и наоборот.
 * Кнопка ↑ — прокрутить к шапке.
 *   anchorRef — ref на блок шапки; f / upd — состояние полей шапки; tags — теги товара.
 */
const NAVBAR_H = 52;

export function StickyProductBar({ anchorRef, f, upd, tags, published }) {
  const [shown, setShown] = useState(false);
  const id = useId();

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
      <div className="page-width psb-inner">
        <div className="psb-id">
          <span className="psb-name" title={f.name}>
            {f.name}
          </span>
          <span className="psb-sku" title="External Id">
            {f.externalId}
          </span>
        </div>

        <div className="psb-field psb-field--retailer">
          <span className="psb-label" id={`${id}-r`}>
            Retailer
          </span>
          <Picker labelId={`${id}-r`} items={RETAILERS} value={f.retailer} onChange={upd('retailer')} search />
        </div>
        <div className="psb-field psb-field--category">
          <span className="psb-label" id={`${id}-c`}>
            Category
          </span>
          <Picker labelId={`${id}-c`} items={getCategories(true)} value={f.category} onChange={upd('category')} tree search="auto" searchThreshold={12} />
        </div>
        <div className="psb-field psb-field--tags">
          <span className="psb-label">Tags</span>
          <span className="psb-tags">
            {tags.length ? (
              tags.map((t) => (
                <span key={t} className="tag">
                  {t}
                </span>
              ))
            ) : (
              <span className="psb-empty">—</span>
            )}
          </span>
        </div>
        <div className="psb-field psb-field--published">
          <span className="psb-label" id={`${id}-p`}>
            Published
          </span>
          <Picker labelId={`${id}-p`} items={published} value={f.published} onChange={upd('published')} search={false} />
        </div>

        <Tooltip text="К верхнему блоку" placement="bottom">
          <button type="button" className="psb-top" aria-label="Scroll to product header" onClick={toTop}>
            <Icon name="arrowUp" size={16} />
          </button>
        </Tooltip>
      </div>
    </div>
  );
}
