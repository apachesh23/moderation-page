import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../Icon.jsx';
import { Tooltip } from '../Tooltip.jsx';
import { HOTKEY_TABS } from './hotkeys.js';

/*
 * Горячие клавиши: кнопка «⌨» в правом нижнем углу холста (или клавиша ?) открывает окно.
 * Вкладки: General и по режимам; при открытии выбрана вкладка текущего режима редактора.
 * Внутри вкладки — секции; строка = клавиши (kbd) + что делает. Esc / клик вне окна / крестик — закрыть.
 */
export function HotkeysHelp({ open, onToggle, onClose, mode }) {
  return (
    <div className="hk">
      <Tooltip text="Keyboard shortcuts" keys={['?']}>
        <button type="button" className={`hk-btn ${open ? 'is-on' : ''}`} aria-haspopup="dialog" aria-label="Keyboard shortcuts" onClick={onToggle}>
          <Icon name="keyboard" size={16} />
        </button>
      </Tooltip>
      {open && <HotkeysModal mode={mode} onClose={onClose} />}
    </div>
  );
}

function HotkeysModal({ mode, onClose }) {
  const [tab, setTab] = useState(() => HOTKEY_TABS.find((t) => t.modes?.includes(mode))?.id ?? 'general');
  const cur = HOTKEY_TABS.find((t) => t.id === tab) ?? HOTKEY_TABS[0];

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const host = document.fullscreenElement ?? document.body;
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal hk-modal" role="dialog" aria-modal="true" aria-labelledby="hk-title">
        <header className="modal-head">
          <Icon name="keyboard" size={17} />
          <h2 id="hk-title">Keyboard shortcuts</h2>
          <button type="button" className="ed-icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="x" size={16} />
          </button>
        </header>

        <div className="hk-tabs" role="tablist" aria-label="Sections">
          {HOTKEY_TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`hk-tab ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>
              {t.title}
              {t.modes?.includes(mode) && <span className="hk-tab-dot" title="Current mode" />}
            </button>
          ))}
        </div>

        <div className="modal-body hk-body" role="tabpanel">
          {cur.sections.map((sec) => (
            <section key={sec.title} className="hk-sec">
              <h3>{sec.title}</h3>
              <ul>
                {sec.items.map(([keys, text]) => (
                  <li key={text}>
                    <span className="hk-keys">
                      {keys.map((k, i) => (
                        <span key={k} className="hk-key-wrap">
                          {i > 0 && <span className="hk-plus">+</span>}
                          <kbd>{k}</kbd>
                        </span>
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
    </div>,
    host,
  );
}
