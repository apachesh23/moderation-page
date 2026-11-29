import { useState } from 'react';
import { LAB_SCHEMA } from './schema.js';
import { useLab } from './LabContext.jsx';
import { Icon } from '../components/Icon.jsx';
import './lab.css';

function Control({ item, value, onChange }) {
  if (item.type === 'toggle') {
    return (
      <button
        type="button"
        className={`lab-toggle ${value ? 'on' : ''}`}
        aria-pressed={value}
        aria-label={item.label}
        onClick={() => onChange(!value)}
      />
    );
  }
  if (item.type === 'color') {
    return (
      <div className="lab-swatches">
        {item.options.map((c) => (
          <button
            key={c}
            type="button"
            className={`lab-swatch ${value === c ? 'on' : ''}`}
            style={{ background: c }}
            aria-label={c}
            onClick={() => onChange(c)}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="lab-segment" role="radiogroup" aria-label={item.label}>
      {item.options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function LabPanel() {
  const { lab, set, reset } = useLab();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={`lab-tab ${open ? 'hidden' : ''}`}
        onClick={() => setOpen(true)}
        aria-label="Open Laboratory"
      >
        <Icon name="flask" size={16} />
        <span>Lab</span>
      </button>

      <aside className={`lab-panel ${open ? 'open' : ''}`} aria-hidden={!open} aria-label="Laboratory">
        <header className="lab-head">
          <Icon name="flask" size={16} />
          <strong>Laboratory</strong>
          <button type="button" className="lab-link" onClick={reset}>Reset</button>
          <button type="button" className="lab-close" onClick={() => setOpen(false)} aria-label="Close Laboratory">
            <Icon name="x" size={16} />
          </button>
        </header>
        <p className="lab-note">Вспомогательный инструмент, к редизайну не относится. Здесь переключаются спорные решения.</p>

        <div className="lab-body">
          {LAB_SCHEMA.map((g) => (
            <section key={g.group} className="lab-group">
              <h3>{g.group}</h3>
              {g.items.map((item) => (
                <div key={item.key} className={`lab-item ${item.type === 'toggle' ? 'inline' : ''}`}>
                  <span className="lab-label">{item.label}</span>
                  <Control item={item} value={lab[item.key]} onChange={(v) => set(item.key, v)} />
                  {item.hint && <span className="lab-hint">{item.hint}</span>}
                </div>
              ))}
            </section>
          ))}
        </div>
      </aside>
    </>
  );
}
