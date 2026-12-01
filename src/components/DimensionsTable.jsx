import { useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { Tooltip } from './Tooltip.jsx';

export const DIM_KEYS = [
  ['depth', 'Depth'],
  ['width', 'Width'],
  ['height', 'Height'],
  ['length', 'Length'],
  ['fixed', 'FixedSize'],
];

const CM_PER_IN = 2.54;
const round = (n) => Math.round(n * 100) / 100;
const num = (v) => Number(String(v ?? '').replace(',', '.'));
const conv = (v, k) => {
  const n = num(v);
  return Number.isFinite(n) ? String(round(n * k)) : '0';
};

/*
 * Ячейка размера. Ушёл фокус и значение изменилось — onCommit (автоконвертация в парную ячейку).
 * Без изменений — ничего не пересчитывается (иначе клик по ячейке затирал бы ручную правку соседней строки).
 */
function DimInput({ value, onChange, onCommit, onDirty, label }) {
  const active = num(value) !== 0;
  const atFocus = useRef(value);
  return (
    <div className={`dim-cell ${active ? 'is-set' : ''}`}>
      <input
        className="control dim-input"
        inputMode="decimal"
        value={value}
        aria-label={label}
        onFocus={() => {
          atFocus.current = value;
        }}
        onChange={(e) => {
          onChange(e.target.value);
          onDirty(e.target.value !== atFocus.current);
        }}
        onBlur={(e) => {
          onDirty(false);
          if (e.target.value !== atFocus.current) onCommit(e.target.value);
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <Icon name="chevronDown" size={13} className="select-chevron" />
    </div>
  );
}

/*
 * Таблица размеров. Ввод в cm → при уходе с ячейки (или Enter) пересчитывается in той же колонки, и наоборот.
 * Кнопки ⇓ ⇑ пересчитывают всю строку целиком.
 */
export function DimensionsTable({ cm, inch, setCm, setInch, parsed = {}, showParsed = true, compact = false }) {
  // строка, в которой сейчас есть неподтверждённое изменение: её кнопка конвертации подсвечивается
  const [dirty, setDirty] = useState(null); // 'cm' | 'in' | null
  const markDirty = (row) => (on) => setDirty((d) => (on ? row : d === row ? null : d));
  const cmToIn = () => setInch(Object.fromEntries(DIM_KEYS.map(([k]) => [k, conv(cm[k], 1 / CM_PER_IN)])));
  const inToCm = () => setCm(Object.fromEntries(DIM_KEYS.map(([k]) => [k, conv(inch[k], CM_PER_IN)])));

  return (
    <div className={`dims ${compact ? 'dims--compact' : ''}`}>
      <div className="dims-grid">
        <span />
        {DIM_KEYS.map(([k, l]) => (
          <span key={k} className="dims-head">{l}</span>
        ))}

        <div className="dims-unit">
          <span>cm</span>
          <button type="button" className={`icon-btn ${dirty === 'cm' ? 'is-pending' : ''}`} onClick={cmToIn} title="Convert cm → in" aria-label="Convert cm to inches">
            <Icon name="arrowDown" size={13} />
          </button>
        </div>
        {DIM_KEYS.map(([k, l]) => (
          <DimInput
            key={k}
            label={`${l}, cm`}
            value={cm[k]}
            onChange={(v) => setCm((p) => ({ ...p, [k]: v }))}
            onCommit={(v) => setInch((p) => ({ ...p, [k]: conv(v, 1 / CM_PER_IN) }))}
            onDirty={markDirty('cm')}
          />
        ))}

        <div className="dims-unit">
          <span>in</span>
          <button type="button" className={`icon-btn ${dirty === 'in' ? 'is-pending' : ''}`} onClick={inToCm} title="Convert in → cm" aria-label="Convert inches to cm">
            <Icon name="arrowUp" size={13} />
          </button>
        </div>
        {DIM_KEYS.map(([k, l]) => (
          <DimInput
            key={k}
            label={`${l}, in`}
            value={inch[k]}
            onChange={(v) => setInch((p) => ({ ...p, [k]: v }))}
            onCommit={(v) => setCm((p) => ({ ...p, [k]: conv(v, CM_PER_IN) }))}
            onDirty={markDirty('in')}
          />
        ))}

        {/* значения, которые определил парсер при поступлении продукта (только для чтения) */}
        {/* подпись parsed убрана — пояснение в тултипе у значения */}
        {showParsed && <span />}
        {showParsed &&
          DIM_KEYS.map(([k, l]) => (
            <Tooltip key={k} text={parsed[k] ? `${l}: ${parsed[k]}` : `${l}: —`} hint="От парсера — определено при поступлении продукта" placement="bottom">
              <span className={`dims-total ${parsed[k] ? 'has-value' : ''}`}>{parsed[k] || '—'}</span>
            </Tooltip>
          ))}
      </div>
    </div>
  );
}
