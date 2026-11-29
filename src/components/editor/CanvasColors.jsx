import { useRef } from 'react';
import { Icon } from '../Icon.jsx';

/*
 * Цвет клеточного фона холста: пресеты как в старом редакторе + свой цвет.
 * Свой цвет: клик по чипу выбирает его и открывает системную палитру; выбранный цвет запоминается.
 */
export const CANVAS_PRESETS = [
  ['#ffffff', 'White'],
  ['#ff0000', 'Red'],
  ['#00ff00', 'Green'],
  ['#0000ff', 'Blue'],
];

const STORAGE_KEY = 'moderation-canvas-color';

export function loadCanvasColor() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved?.bg && saved?.custom) return saved;
  } catch {
    /* storage недоступен */
  }
  return { bg: '#ffffff', custom: '#000000' };
}

export function saveCanvasColor(v) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v));
  } catch {
    /* storage недоступен: живёт только в памяти */
  }
}

// линии клетки: на белом — светло-серые; на любом цветном — тёмные полупрозрачные (~16% чёрного, читаются
// и на насыщенных red/green/blue); светлые — только на почти чёрном фоне, где тёмные не видны.
export function gridLineFor(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (Math.max(r, g, b) < 70) return 'rgba(255, 255, 255, .22)';
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.85 ? 'rgba(24, 24, 27, .09)' : 'rgba(0, 0, 0, .16)';
}

export function CanvasColors({ value, onChange }) {
  const inputRef = useRef(null);
  const { bg, custom } = value;
  const customOn = bg === custom && !CANVAS_PRESETS.some(([c]) => c === custom);
  const iconOnCustom = (() => {
    const n = parseInt(custom.slice(1), 16);
    const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
    return lum < 0.5 ? '#fff' : '#18181b';
  })();

  return (
    <div className="cc" role="group" aria-label="Canvas background">
      {CANVAS_PRESETS.map(([c, name]) => (
        <button
          key={c}
          type="button"
          className={`cc-chip ${bg === c ? 'on' : ''}`}
          style={{ background: c }}
          aria-label={`${name} background`}
          aria-pressed={bg === c}
          title={name}
          onClick={() => onChange({ bg: c, custom })}
        />
      ))}
      <button
        type="button"
        className={`cc-chip cc-chip--custom ${customOn ? 'on' : ''}`}
        style={{ background: custom, color: iconOnCustom }}
        aria-label={`Custom background ${custom}`}
        aria-pressed={customOn}
        title={`Custom: ${custom}`}
        onClick={() => {
          onChange({ bg: custom, custom });
          inputRef.current?.click();
        }}
      >
        <Icon name="pipette" size={11} strokeWidth={2.2} />
      </button>
      <input
        ref={inputRef}
        type="color"
        className="cc-input"
        value={custom}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => onChange({ bg: e.target.value, custom: e.target.value })}
      />
    </div>
  );
}
