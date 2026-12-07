import { useEffect, useState } from 'react';
import { Tooltip } from '../../Tooltip.jsx';
import { Icon } from '../../Icon.jsx';
import { asset } from '../../../data/asset.js';

/*
 * Режим Position: где продукт стоит относительно точки крепления.
 *   Красная точка — неподвижная точка сцены (при Fit — ровно по центру холста).
 *   ЛКМ — тянуть продукт относительно точки; стрелки клавиатуры — сдвиг на 1px (Shift — 10px).
 *   AutoCenter — центр габарита продукта (видимые пиксели в пределах кропа) ставится под точку.
 *   Фон: White — белый фон с точкой; Silhouette — силуэт (пока один: лицо под серьги),
 *   мочка уха силуэта — в точке, масштаб силуэта — по реальному размеру продукта (px на cm).
 * Данные: edit.pos = { x, y } — точка картинки (координаты frame), которая стоит под красной точкой.
 *   null — центр видимой области (кроп или вся картинка).
 * Контракт ctx — см. CropTool.jsx.
 */

// силуэт: размер SVG, точка прокола мочки и масштаб (единиц SVG на 1 cm реального размера)
export const SILHOUETTE = {
  src: asset('/mock/silhouettes/earrings-woman.svg'),
  w: 256,
  h: 312,
  ear: { x: 124, y: 152 },
  perCm: 8.5,
  // зона для Fit (в единицах SVG): ухо, щека и шея — не вся голова, иначе продукт получается крошечным
  focus: { x: 74, y: 104, w: 100, h: 100 },
};
const BG_KEY = 'moderation-position-bg';
export function loadPositionBg() {
  try {
    return localStorage.getItem(BG_KEY) === 'silhouette' ? 'silhouette' : 'white';
  } catch {
    return 'white';
  }
}
function saveBg(v) {
  try {
    localStorage.setItem(BG_KEY, v);
  } catch {
    /* без хранилища — просто не запоминаем */
  }
}

const num = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return n > 0 ? n : null;
};
const DIM_OF = { W: 'width', H: 'height', D: 'depth', F: 'fixed' };

// видимая область продукта: кроп ∩ габарит пикселей (или что из них есть, иначе вся картинка)
export function productRect(edit, bounds, frame) {
  const c = edit.crop;
  if (c && bounds) {
    const x = Math.max(c.x, bounds.x);
    const y = Math.max(c.y, bounds.y);
    const r = Math.min(c.x + c.w, bounds.x + bounds.w);
    const b = Math.min(c.y + c.h, bounds.y + bounds.h);
    if (r > x && b > y) return { x, y, w: r - x, h: b - y };
  }
  return c ?? bounds ?? { x: 0, y: 0, w: frame.w, h: frame.h };
}

// точка под красной точкой
export function positionAnchor(edit, frame) {
  if (edit.pos) return edit.pos;
  const a = edit.crop ?? { x: 0, y: 0, w: frame.w, h: frame.h };
  return { x: a.x + a.w / 2, y: a.y + a.h / 2 };
}

// px картинки на 1 cm: по красной (scaling) стрелке, иначе по размерам товара и габариту продукта
export function pxPerCm(edit, bounds, frame, dims) {
  const red = edit.measures?.find((m) => m.scaling);
  const rv = red && num(dims?.[DIM_OF[red.type]]);
  if (rv) return Math.hypot(red.x2 - red.x1, red.y2 - red.y1) / rv;
  const r = productRect(edit, bounds, frame);
  const h = num(dims?.height);
  if (h) return r.h / h;
  const w = num(dims?.width);
  if (w) return r.w / w;
  return r.h / 5; // размеров нет — считаем продукт ~5 cm
}

// прямоугольник силуэта в координатах frame: мочка уха — в точке
export function silhouetteRect(anchor, ppc) {
  const s = ppc / SILHOUETTE.perCm;
  return { x: anchor.x - SILHOUETTE.ear.x * s, y: anchor.y - SILHOUETTE.ear.y * s, w: SILHOUETTE.w * s, h: SILHOUETTE.h * s };
}

// сцена для Fit: точка — в центре холста, вписываются сам продукт (кроп ∩ габарит пикселей, без пустых полей картинки)
// и (если включён силуэт) зона вокруг уха
export function positionScene({ edit, bounds, frame, dims, bg }) {
  const anchor = positionAnchor(edit, frame);
  const rects = [productRect(edit, bounds, frame)];
  if (bg === 'silhouette') {
    const r = silhouetteRect(anchor, pxPerCm(edit, bounds, frame, dims));
    const k = r.w / SILHOUETTE.w;
    const f = SILHOUETTE.focus;
    rects.push({ x: r.x + f.x * k, y: r.y + f.y * k, w: f.w * k, h: f.h * k });
  }
  return { anchor, rects };
}

// фон под продуктом (рисуется холстом до картинки)
export function PositionBackdrop({ ctx, bg }) {
  const { view, edit, bounds, frame, dims } = ctx;
  if (bg !== 'silhouette') return null;
  const r = silhouetteRect(positionAnchor(edit, frame), pxPerCm(edit, bounds, frame, dims));
  return (
    <div className="pos-backdrop" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }} aria-hidden="true">
      <img src={SILHOUETTE.src} alt="" draggable={false} style={{ left: r.x, top: r.y, width: r.w, height: r.h }} />
    </div>
  );
}

export function PositionTool({ ctx, bg, onBg }) {
  const { view, frame, edit, onEdit, bounds } = ctx;
  const [dragging, setDragging] = useState(false);
  const [hover, setHover] = useState(false);
  const inv = 1 / view.z;
  const anchor = positionAnchor(edit, frame);
  const area = productRect(edit, bounds, frame);

  // новая точка картинки под красной точкой; вид сдвигается так, что красная точка стоит на месте, а едет продукт
  const moveAnchor = (a, from = positionAnchor(ctx.editRef.current, frame)) => {
    ctx.panBy((from.x - a.x) * ctx.viewRef.current.z, (from.y - a.y) * ctx.viewRef.current.z);
    onEdit({ pos: a });
  };

  const onMouseDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const a0 = positionAnchor(ctx.editRef.current, frame);
    const z = ctx.viewRef.current.z;
    const start = { x: e.clientX, y: e.clientY };
    let last = a0;
    setDragging(true);
    ctx.startDrag(
      (ev) => {
        let dx = ev.clientX - start.x;
        let dy = ev.clientY - start.y;
        // Shift — только по одной оси
        if (ev.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0);
        const a = { x: a0.x - dx / z, y: a0.y - dy / z };
        moveAnchor(a, last);
        last = a;
      },
      () => setDragging(false),
    );
  };

  const autoCenter = () => {
    const r = productRect(ctx.editRef.current, bounds, frame);
    moveAnchor({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    ctx.notify?.('Продукт отцентрирован под точкой');
  };
  const reset = () => {
    const cur = ctx.editRef.current;
    const from = positionAnchor(cur, frame);
    const to = positionAnchor({ ...cur, pos: null }, frame);
    ctx.panBy((from.x - to.x) * view.z, (from.y - to.y) * view.z);
    onEdit({ pos: null });
  };

  // стрелки клавиатуры — сдвиг продукта на 1 экранный px (Shift — 10)
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      const k = (e.shiftKey ? 10 : 1) / ctx.viewRef.current.z;
      const a = positionAnchor(ctx.editRef.current, frame);
      moveAnchor({ x: a.x - d[0] * k, y: a.y - d[1] * k }, a);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const off = { x: Math.round(anchor.x - (area.x + area.w / 2)), y: Math.round(anchor.y - (area.y + area.h / 2)) };
  const centered = !off.x && !off.y;

  return (
    <>
      <div
        className={`tool-surface tool-surface--position ${dragging ? 'is-dragging' : ''}`}
        onMouseDown={onMouseDown}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="tool-stage" style={{ width: frame.w, height: frame.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`, '--iz': inv }}>
          {/* габарит продукта — пока тянем или навели на холст */}
          {(dragging || hover) && (
            <svg className="ed-bounds pos-outline" width={frame.w} height={frame.h} viewBox={`0 0 ${frame.w} ${frame.h}`} aria-hidden="true">
              <rect x={area.x} y={area.y} width={area.w} height={area.h} strokeWidth={1.25 * inv} strokeDasharray={`${6 * inv} ${4 * inv}`} />
              {/* центр продукта */}
              <path
                className="pos-center"
                d={`M${area.x + area.w / 2 - 6 * inv} ${area.y + area.h / 2}h${12 * inv}M${area.x + area.w / 2} ${area.y + area.h / 2 - 6 * inv}v${12 * inv}`}
                strokeWidth={1.25 * inv}
              />
            </svg>
          )}
          <span className="pos-dot" style={{ left: anchor.x, top: anchor.y }} />
        </div>
      </div>

      <div className="crop-bar" role="toolbar" aria-label="Position tools">
        <div className="ms-units" role="radiogroup" aria-label="Background">
          {[
            ['white', 'White', 'Белый фон с точкой'],
            ['silhouette', 'Silhouette', 'Силуэт под продуктом в реальном масштабе (пока — лицо под серьги)'],
          ].map(([id, label, hint]) => (
            <Tooltip key={id} text={label} hint={hint}>
              <button
                type="button"
                role="radio"
                aria-checked={bg === id}
                className={bg === id ? 'on' : ''}
                onClick={() => {
                  saveBg(id);
                  onBg(id);
                }}
              >
                {label}
              </button>
            </Tooltip>
          ))}
        </div>
        <span className="crop-sep" />
        <Tooltip text="AutoCenter" hint="Центр габарита продукта — под красную точку">
          <button type="button" className="crop-btn" onClick={autoCenter} disabled={centered}>
            <Icon name="target" size={15} />
            AutoCenter
          </button>
        </Tooltip>
        <Tooltip text="Смещение от точки" hint="Центр продукта относительно красной точки, px картинки. Стрелки клавиатуры — сдвиг на 1px (Shift — 10px)">
          <span className="pos-offset" tabIndex={0}>
            {off.x > 0 ? '−' : off.x < 0 ? '+' : ''}
            {Math.abs(off.x)}, {off.y > 0 ? '−' : off.y < 0 ? '+' : ''}
            {Math.abs(off.y)} px
          </span>
        </Tooltip>
        <span className="crop-sep" />
        <Tooltip text="Reset" hint="Вернуть точку в центр видимой области">
          <button type="button" className="crop-btn crop-btn--danger" onClick={reset} disabled={!edit.pos}>
            Reset
          </button>
        </Tooltip>
      </div>
    </>
  );
}
