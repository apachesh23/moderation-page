import { useEffect, useState } from 'react';
import { usePageUi } from '../data/PageUiContext.jsx';
import { Icon } from './Icon.jsx';
import { WidgetWindow } from './WidgetWindow.jsx';
import { SourceLink } from './SourceLink.jsx';

/*
 * Панель действий над товаром (справа от Available / Exclude).
 * Режимы редактора (Simple / Custom / Position) — в шапке редактора; Sticky Points и IST Editor — здесь.
 * Кнопки Save и ошибки страницы — в плавающей панели внизу (SaveBar), здесь их нет.
 * Widget — плавающее окно-макет виджета (WidgetWindow): тянется за шапку, сворачивается.
 */
export function ProductActions() {
  const [widget, setWidget] = useState(false);
  // пока открыт виджет, плавающая панель Save спрятана (SaveBar)
  const { setWidgetOpen } = usePageUi();
  useEffect(() => {
    setWidgetOpen(widget);
    return () => setWidgetOpen(false);
  }, [widget, setWidgetOpen]);
  return (
    <section id="product-actions" className="card actions" aria-label="Product actions">
      <div className="actions-head">
        <span className="sec">Actions</span>
      </div>
      <div className="actions-row">
        <button type="button" className={`btn ${widget ? 'is-on' : ''}`} aria-pressed={widget} onClick={() => setWidget((w) => !w)}>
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
      {widget && <WidgetWindow onClose={() => setWidget(false)} />}
    </section>
  );
}
