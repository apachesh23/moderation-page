import { useEffect, useRef } from 'react';
import { Icon } from './Icon.jsx';

/*
 * Панель поверх шапки товара — как Additional Properties: раскрывается над полями, страница не сдвигается.
 * Закрытие: клик вне панели (кроме своей кнопки-переключателя), Esc, крестик.
 *   title — заголовок; toggleRef — кнопка, которая открывает панель (клик по ней не считается «вне»).
 */
export function HeaderOverlay({ open, onClose, toggleRef, title, children, className = '' }) {
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (rootRef.current?.contains(e.target) || toggleRef?.current?.contains(e.target)) return;
      if (e.target.closest?.('.lab-panel, .lab-tab, .tt-bubble')) return;
      onClose();
    };
    const onKey = (e) => e.key === 'Escape' && !e.target.closest?.('.picker.is-open') && onClose();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, toggleRef]);

  if (!open) return null;
  return (
    <div ref={rootRef} className={`ap--overlay hov ${className}`} role="region" aria-label={title}>
      <div className="hov-head">
        <span className="hov-title">{title}</span>
        <button type="button" className="ed-icon-btn" aria-label="Close" onClick={onClose}>
          <Icon name="x" size={15} />
        </button>
      </div>
      {children}
    </div>
  );
}
