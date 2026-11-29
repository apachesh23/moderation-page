import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { CopyProduct } from './CopyProduct.jsx';

// Кнопка Copy в тулбаре шапки (справа): копирование товара в другого ретейлера, с подтверждением.
export function CopyMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (ref.current?.contains(e.target) || e.target.closest?.('.lab-panel, .lab-tab')) return;
      setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape' && !e.target.closest?.('.picker.is-open')) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="admin-menu">
      <button type="button" className="btn btn--ghost-neutral" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}>
        <Icon name="copy" size={15} />
        Copy
        <Icon name="chevronDown" size={14} strokeWidth={2.2} className={open ? 'rot' : ''} />
      </button>
      {open && (
        <div className="admin-pop" role="dialog" aria-label="Copy product to retailer">
          <CopyProduct />
        </div>
      )}
    </div>
  );
}
