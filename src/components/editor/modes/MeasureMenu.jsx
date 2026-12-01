import { useEffect, useRef, useState } from 'react';
import { Tooltip } from '../../Tooltip.jsx';
import { Icon } from '../../Icon.jsx';
import { fmtUnit } from './measureUnits.js';
import { useFloatingMenu } from './useFloatingMenu.js';

/*
 * Меню настроек стрелки (ПКМ по стрелке в режиме Measure).
 *   Тип стрелки (можно вытянуть W и сделать её Height), Scaling measure (красная, одна на сцене),
 *   значение (для размерных типов), Duplicate / Scale line (длина по красной стрелке) / Remove.
 */
export function MeasureMenu({ m, types, order, pos, dimValue, unit = 'cm', scale, onChange, onValue, onScaling, onDuplicate, onScaleLine, onRemove, onClose }) {
  const ref = useRef(null);
  const t = types[m.type];

  const style = useFloatingMenu(ref, pos, onClose, [m.type]);
  const isDim = t.kind === 'dim';

  // значение в выбранных единицах; ввод хранится строкой, в данные уходит в cm
  const shown = fmtUnit(dimValue ?? '', unit) ?? '';
  const [text, setText] = useState(shown);
  // обновлять поле при смене стрелки/единиц/типа и когда размер поменяли в таблице (если поле не в фокусе)
  const inputRef = useRef(null);
  useEffect(() => {
    if (document.activeElement !== inputRef.current) setText(shown);
  }, [m.id, unit, m.type, shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const commit = (v) => {
    setText(v);
    if (v.trim() === '') return onValue?.('0');
    const n = Number(v.replace(',', '.'));
    if (!(n >= 0)) return;
    // в размеры товара всегда уходит значение в cm
    onValue?.(unit === 'in' ? String(Math.round(n * 2.54 * 100) / 100) : v);
  };


  return (
    <div
      ref={ref}
      className="ms-menu"
      role="dialog"
      aria-label="Arrow settings"
      style={style}
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="ms-menu-head">
        <span className={`ms-chip-type ${m.scaling ? 'is-scaling' : ''}`}>{t.code}</span>
        <span className="ms-menu-title">{t.label}</span>
        {/* значение — прямо в шапке, напротив названия типа */}
        {(isDim || t.kind === 'size0') && (
          <span className="ms-value">
            <input
              ref={inputRef}
              className="control"
              inputMode="decimal"
              aria-label={`${t.label} value, ${unit}`}
              value={t.kind === 'size0' ? '0' : text}
              placeholder="—"
              disabled={t.kind === 'size0'}
              onChange={(e) => commit(e.target.value)}
            />
            <span>{unit}</span>
          </span>
        )}
        <button type="button" className="ed-icon-btn" aria-label="Close" onClick={onClose}>
          <Icon name="x" size={14} />
        </button>
      </div>

      <div className="ms-menu-sec">
        <span className="ms-menu-label">Type</span>
        <div className="ms-types" role="radiogroup" aria-label="Arrow type">
          {order.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={m.type === id}
              className={m.type === id ? 'on' : ''}
              onClick={() => onChange({ type: id, manual: true, ...(types[id].kind !== 'dim' ? { scaling: false } : null) })}
            >
              {types[id].label}
            </button>
          ))}
        </div>
      </div>

      <div className="ms-menu-sec">
        <label className={`ms-switch ${!isDim ? 'is-disabled' : ''}`}>
          <input type="checkbox" checked={!!m.scaling} disabled={!isDim} onChange={(e) => onScaling(e.target.checked)} />
          <span className="ms-switch-ui" aria-hidden="true" />
          <span>Scaling measure</span>
        </label>
      </div>

      <div className="ms-menu-actions">
        <button type="button" className="btn btn--xs" onClick={onDuplicate}>
          <Icon name="copy" size={13} />
          Duplicate
        </button>
        <Tooltip text="Scale line" hint={scale.ok ? 'Пересчитать длину по Scaling measure' : scale.reason}>
          <button type="button" className="btn btn--xs" onClick={onScaleLine} disabled={!scale.ok}>
            <Icon name="ruler" size={13} />
            Scale line
          </button>
        </Tooltip>
        <button type="button" className="btn btn--xs ms-remove" onClick={onRemove}>
          <Icon name="trash" size={13} />
          Remove
        </button>
      </div>
    </div>
  );
}
