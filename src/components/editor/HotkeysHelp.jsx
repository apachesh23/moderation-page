import { useEffect, useRef } from 'react';
import { Tooltip } from '../Tooltip.jsx';
import { Icon } from '../Icon.jsx';
import { HOTKEY_GROUPS } from './hotkeys.js';

// Кнопка в правом нижнем углу холста + список горячих клавиш (открывается вверх). Клавиша ? — то же самое.
export function HotkeysHelp({ open, onToggle, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !ref.current?.contains(e.target) && onClose();
    const onKey = (e) => e.key === 'Escape' && (e.preventDefault(), onClose());
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <div className="hk" ref={ref}>
      {open ? (
        <button type="button" className="hk-btn is-on" aria-expanded={open} aria-label="Keyboard shortcuts" onClick={onToggle}>
          <Icon name="keyboard" size={16} />
        </button>
      ) : (
        <Tooltip text="Горячие клавиши" keys={['?']}>
          <button type="button" className="hk-btn" aria-expanded={open} aria-label="Keyboard shortcuts" onClick={onToggle}>
            <Icon name="keyboard" size={16} />
          </button>
        </Tooltip>
      )}
      {open && (
        <div className="hk-pop" role="dialog" aria-label="Keyboard shortcuts">
          <div className="hk-head">
            Горячие клавиши
            <button type="button" className="ed-icon-btn" aria-label="Close" onClick={onClose}>
              <Icon name="x" size={14} />
            </button>
          </div>
          <div className="hk-groups">
            {HOTKEY_GROUPS.map((g) => (
              <section key={g.title} className="hk-group">
                <h4>{g.title}</h4>
                <ul>
                  {g.items.map(([keys, text]) => (
                    <li key={text}>
                      <span className="hk-keys">
                        {keys.map((k) => (
                          <kbd key={k}>{k}</kbd>
                        ))}
                      </span>
                      <span className="hk-text">{text}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
