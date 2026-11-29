import { useState } from 'react';
import { Thumb } from './Thumb.jsx';

/*
 * Правая панель редактора: Similar products — тот же товар у других локалей / ретейлеров.
 * Узкая колонка с вертикальными карточками, по ширине и компоновке как в оригинале:
 *   формат · размер → превью → «Название - Локаль» → To Admin / To Doubtful (в Pending).
 * Фильтр — в шапке редактора. Стиль карточек — как у строк в списке Images.
 */
export function SimilarPanel({ items, filter, onNotify }) {
  const [sent, setSent] = useState({}); // id → 'Admin' | 'Doubtful'
  const withActions = filter.id === 'pending';

  const send = (item, to) => {
    setSent((s) => ({ ...s, [item.id]: to }));
    onNotify?.(`${item.locale}: sent to ${to}`);
  };

  return (
    <aside className="ed-props sim" aria-label={`Similar products: ${filter.label}`}>
      <ul className="sim-list">
        {items.map((it) => (
          <li key={it.id} className="sim-card">
            <div className="sim-meta">
              <span>.{it.ext}</span>
              <span>{it.date ?? it.size?.replace(' × ', '×')}</span>
            </div>
            <div className="sim-thumb">
              <Thumb src={it.src} size={44} />
            </div>
            <a href="#" className="sim-title" title={`${it.title} - ${it.locale}`} onClick={(e) => e.preventDefault()}>
              {it.title} - <b>{it.locale}</b>
            </a>
            {withActions &&
              (sent[it.id] ? (
                <div className="sim-sent">Sent to {sent[it.id]}</div>
              ) : (
                <div className="sim-actions">
                  <button type="button" onClick={() => send(it, 'Admin')}>To Admin</button>
                  <button type="button" onClick={() => send(it, 'Doubtful')}>To Doubtful</button>
                </div>
              ))}
          </li>
        ))}
        {!items.length && <li className="sim-empty">No products</li>}
      </ul>
    </aside>
  );
}
