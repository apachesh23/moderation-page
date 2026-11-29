import { useState } from 'react';
import { Icon } from './Icon.jsx';
import { useProduct } from '../data/useProduct.js';

// Ссылка на страницу товара у ретейлера (Source Url): редактируемое поле + кнопка «открыть».
// Вид как был в сайдбаре редактора, место — блок Actions (нужна всегда, а сайдбар можно скрыть).
export function SourceLink() {
  const { sourceUrl } = useProduct();
  const [url, setUrl] = useState(sourceUrl);
  return (
    <div className="src-link">
      <input className="control" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Source URL" placeholder="Source Url" />
      <a href={url || undefined} target="_blank" rel="noreferrer" className="ed-icon-btn ed-icon-btn--box" aria-label="Open source page" title="Source Url">
        <Icon name="external" size={14} />
      </a>
    </div>
  );
}
