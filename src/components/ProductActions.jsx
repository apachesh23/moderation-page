import { Icon } from './Icon.jsx';
import { SourceLink } from './SourceLink.jsx';

/*
 * Панель действий над товаром (справа от Available / Exclude).
 * Режимы редактора (Simple / Custom / Position) — в шапке редактора; Sticky Points и IST Editor — здесь.
 * Кнопки Save и ошибки страницы — в плавающей панели внизу (SaveBar), здесь их нет.
 */
export function ProductActions() {
  return (
    <section id="product-actions" className="card actions" aria-label="Product actions">
      <div className="actions-head">
        <span className="sec">Actions</span>
      </div>
      <div className="actions-row">
        <button type="button" className="btn">
          <Icon name="monitor" size={15} />
          Widget
        </button>
        <button type="button" className="btn">
          <Icon name="clock" size={15} />
          Audit Log
        </button>
        <span className="actions-sep" />
        <button type="button" className="btn">Sticky Points Editor</button>
        <button type="button" className="btn">IST Editor</button>
        <button type="button" className="btn btn--danger actions-defect">
          <Icon name="alert" size={15} />
          Defect
        </button>
      </div>
      <SourceLink />
    </section>
  );
}
