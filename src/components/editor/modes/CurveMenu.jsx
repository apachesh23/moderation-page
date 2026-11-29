import { useRef, useState } from 'react';
import { Icon } from '../../Icon.jsx';
import { fmtUnit } from './measureUnits.js';
import { useFloatingMenu } from './useFloatingMenu.js';

/*
 * Меню после рисования кривой (ПКМ + вести по пустому месту в режиме Measure).
 *   Чему равна длина нарисованной линии: Width / Height / Depth / Curve Length (по умолчанию).
 *   Значение подставляется из размеров товара (Curve Length — колонка Length), можно ввести своё.
 *   Save — по длине линии считается масштаб и ставится стрелка по крайним точкам.
 */
export const CURVE_SOURCES = [
  ['width', 'Width'],
  ['height', 'Height'],
  ['depth', 'Depth'],
  ['length', 'Curve Length'],
];

export function CurveMenu({ pos, dims, unit = 'cm', onSave, onCancel }) {
  const ref = useRef(null);
  const style = useFloatingMenu(ref, pos, onCancel);
  const [source, setSource] = useState('length');
  const fromDims = (key) => fmtUnit(dims?.[key] ?? '', unit) ?? '';
  const [text, setText] = useState(() => fromDims('length'));

  const pick = (key) => {
    setSource(key);
    setText(fromDims(key));
  };
  const n = Number(String(text).replace(',', '.'));
  const valid = n > 0;
  const cm = valid ? (unit === 'in' ? Math.round(n * 2.54 * 100) / 100 : n) : null;

  return (
    <div
      ref={ref}
      className="ms-menu curve-menu"
      role="dialog"
      aria-label="Curve measure"
      style={style}
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="ms-menu-head">
        <span className="ms-chip-type is-scaling">
          <Icon name="pencil" size={11} strokeWidth={2.4} />
        </span>
        <span className="ms-menu-title">Curve measure</span>
      </div>

      <div className="ms-menu-sec">
        <span className="ms-menu-label">Line length is</span>
        <div className="ms-types" role="radiogroup" aria-label="Line length is">
          {CURVE_SOURCES.map(([key, label]) => (
            <button key={key} type="button" role="radio" aria-checked={source === key} className={source === key ? 'on' : ''} onClick={() => pick(key)}>
              {label}
            </button>
          ))}
        </div>
        <span className="ms-value curve-value">
          <input
            className="control"
            inputMode="decimal"
            aria-label={`Line length, ${unit}`}
            value={text}
            placeholder="—"
            autoFocus
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && valid && onSave(cm, source)}
          />
          <span>{unit}</span>
        </span>
      </div>

      <div className="curve-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="btn btn--primary" disabled={!valid} onClick={() => onSave(cm, source)}>
          Save
        </button>
      </div>
    </div>
  );
}
