import { useRef } from 'react';
import { Icon } from '../Icon.jsx';
import { Tooltip } from '../Tooltip.jsx';

/*
 * Цвет клеточного фона холста: White, Blue (почти всегда работают на них) + свой цвет.
 * Свой цвет: клик по чипу выбирает его и открывает системную палитру; выбранный цвет запоминается.
 * Запоминаются два последних цвета (как основной / фоновый в Photoshop): bg — текущий, prev — предыдущий.
 *   X — поменять их местами (как в Photoshop). Предыдущий цвет отмечен пунктирной рамкой.
 * Всё хранится в браузере (localStorage): у каждого модератора своё.
 */
export const CANVAS_PRESETS = [
  ['#ffffff', 'White'],
  ['#0000ff', 'Blue'],
];
const WHITE = '#ffffff';
const BLUE = '#0000ff';

const STORAGE_KEY = 'moderation-canvas-color';
const DEFAULT = { bg: WHITE, prev: BLUE, custom: '#000000' };

export function loadCanvasColor() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved?.bg && saved?.custom) {
      const v = { ...saved };
      // старый формат / убранные пресеты (Red, Green): такой цвет становится «своим»
      const known = (c) => c === v.custom || CANVAS_PRESETS.some(([p]) => p === c);
      if (!known(v.bg)) v.custom = v.bg;
      if (!v.prev || !known(v.prev) || v.prev === v.bg) v.prev = v.bg === WHITE ? BLUE : WHITE;
      return v;
    }
  } catch {
    /* storage недоступен */
  }
  return DEFAULT;
}

export function saveCanvasColor(v) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v));
  } catch {
    /* storage недоступен: живёт только в памяти */
  }
}

// выбрать цвет: текущий уходит в «предыдущий» (если выбран тот же — ничего не меняется)
export function pickCanvasColor(v, c) {
  if (c === v.bg) return v;
  return { ...v, bg: c, prev: v.bg };
}

// B: поменять текущий и предыдущий местами
export function swapCanvasColor(v) {
  return { ...v, bg: v.prev, prev: v.bg };
}

const nameOf = (c, custom) => CANVAS_PRESETS.find(([p]) => p === c)?.[1] ?? (c === custom ? 'Custom' : c);

// линии клетки: на белом — светло-серые; на любом цветном — тёмные полупрозрачные (~16% чёрного, читаются
// и на насыщенных red/green/blue); светлые — только на почти чёрном фоне, где тёмные не видны.
export function gridLineFor(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (Math.max(r, g, b) < 70) return 'rgba(255, 255, 255, .22)';
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.85 ? 'rgba(24, 24, 27, .09)' : 'rgba(0, 0, 0, .16)';
}

// фон белый (или почти белый, серый-светлый) — иначе считаем «цветным»
export function isWhiteBg(hex) {
  const n = parseInt(hex.slice(1), 16);
  return Math.min((n >> 16) & 255, (n >> 8) & 255, n & 255) >= 225;
}

// цвета холста под фон:
//   выделенная стрелка — на белом синяя (accent), на любом цветном — белая (подпись белая, текст тёмный);
//   курсор кисти Mask — на белом тёмный контур, на цветном — белый;
//   рамка габарита / кропа — на белом синяя, на цветном — белая; граница картинки — серая / полупрозрачная белая;
//   boundsW — толщина пунктира в экранных px (на цветном чуть толще: тонкий пунктир на насыщенном фоне рябит).
export function canvasInkFor(hex) {
  if (isWhiteBg(hex)) {
    return {
      active: 'var(--accent)',
      activeText: '#ffffff',
      ring: '#18181b',
      ringShadow: 'rgba(255, 255, 255, .9)',
      bounds: 'color-mix(in srgb, var(--accent) 75%, transparent)',
      frame: 'rgba(113, 113, 122, .6)',
      crop: 'var(--accent)',
      boundsW: 1.25,
    };
  }
  return {
    active: '#ffffff',
    activeText: '#18181b',
    ring: '#ffffff',
    ringShadow: 'rgba(0, 0, 0, .45)',
    bounds: '#ffffff',
    frame: 'rgba(255, 255, 255, .5)',
    crop: '#ffffff',
    boundsW: 1.5,
  };
}

export function CanvasColors({ value, onChange }) {
  const inputRef = useRef(null);
  const { bg, prev, custom } = value;
  const isPreset = (c) => CANVAS_PRESETS.some(([p]) => p === c);
  const customOn = bg === custom && !isPreset(custom);
  const customPrev = prev === custom && !isPreset(custom);
  const iconOnCustom = (() => {
    const n = parseInt(custom.slice(1), 16);
    const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
    return lum < 0.5 ? '#fff' : '#18181b';
  })();
  const swapHint = (c) => (c === bg ? `X — переключить на ${nameOf(prev, custom)}` : c === prev ? 'Предыдущий цвет — переключиться на него' : null);

  return (
    <div className="cc" role="group" aria-label="Canvas background">
      {CANVAS_PRESETS.map(([c, name]) => (
        <Tooltip key={c} text={name} hint={swapHint(c)} placement="bottom" keys={c === prev ? ['X'] : undefined}>
          <button
            type="button"
            className={`cc-chip ${bg === c ? 'on' : ''} ${prev === c ? 'is-prev' : ''}`}
            style={{ background: c }}
            aria-label={`${name} background`}
            aria-pressed={bg === c}
            onClick={() => onChange(pickCanvasColor(value, c))}
          />
        </Tooltip>
      ))}
      <Tooltip text={`Custom: ${custom}`} hint={swapHint(custom) ?? 'Клик — выбрать и открыть палитру'} placement="bottom" keys={customPrev ? ['X'] : undefined}>
        <button
          type="button"
          className={`cc-chip cc-chip--custom ${customOn ? 'on' : ''} ${customPrev ? 'is-prev' : ''}`}
          style={{ background: custom, color: iconOnCustom }}
          aria-label={`Custom background ${custom}`}
          aria-pressed={customOn}
          onClick={() => {
            onChange(pickCanvasColor(value, custom));
            inputRef.current?.click();
          }}
        >
          <Icon name="pipette" size={11} strokeWidth={2.2} />
        </button>
      </Tooltip>
      <input
        ref={inputRef}
        type="color"
        className="cc-input"
        value={custom}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const c = e.target.value;
          // палитра шлёт цвет на каждое движение: пока выбран свой цвет, меняем его на месте, «предыдущий» не трогаем
          if (value.bg === value.custom) onChange({ ...value, bg: c, custom: c, prev: value.prev === value.custom ? c : value.prev });
          else onChange({ ...pickCanvasColor(value, c), custom: c });
        }}
      />
    </div>
  );
}
