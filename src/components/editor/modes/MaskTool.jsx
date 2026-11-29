import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '../../Icon.jsx';
import { MeasuresView } from './MeasureTool.jsx';

/*
 * Режим Mask: кисть поверх продукта.
 *   ЛКМ — рисовать / стирать текущим инструментом; ПКМ — переключить Draw ↔ Erase.
 *   Маска — зелёная, полупрозрачная целиком (пересечения мазков не темнеют), продукт под ней виден.
 *   Размер кисти: пресеты S / M / L / XL; зажать Ctrl и вести мышь (без кнопок) вправо/влево — плавно; [ и ] — шаг.
 *   Пределы размера — как у пресетов (от S до XL).
 *   Размер кисти задаётся в экранных px; мазок сохраняется в px картинки (не меняется при зуме).
 *   Show / Hide Measures — стрелки и кривые из Measure только для просмотра.
 * Маска хранится в edit.mask: [{ mode: 'draw'|'erase', size, points: [{x,y}] }] в координатах frame.
 * Контракт ctx — см. CropTool.jsx.
 */
const BRUSHES = [
  ['S', 10],
  ['M', 24],
  ['L', 48],
  ['XL', 96],
];
const MIN_BRUSH = BRUSHES[0][1];
const MAX_BRUSH = BRUSHES[BRUSHES.length - 1][1];
const clampBrush = (v) => Math.round(Math.min(MAX_BRUSH, Math.max(MIN_BRUSH, v)));
const MASK_COLOR = '#00e640';

// нарисовать мазки на canvas (в px картинки)
function paint(ctx2d, strokes) {
  for (const s of strokes) {
    ctx2d.globalCompositeOperation = s.mode === 'erase' ? 'destination-out' : 'source-over';
    ctx2d.strokeStyle = MASK_COLOR;
    ctx2d.fillStyle = MASK_COLOR;
    ctx2d.lineWidth = s.size;
    ctx2d.lineCap = 'round';
    ctx2d.lineJoin = 'round';
    const pts = s.points;
    if (pts.length === 1) {
      ctx2d.beginPath();
      ctx2d.arc(pts[0].x, pts[0].y, s.size / 2, 0, Math.PI * 2);
      ctx2d.fill();
    } else {
      ctx2d.beginPath();
      ctx2d.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx2d.lineTo(pts[i].x, pts[i].y);
      ctx2d.stroke();
    }
  }
  ctx2d.globalCompositeOperation = 'source-over';
}

export function MaskTool({ ctx }) {
  const { view, frame, edit, onEdit, dims } = ctx;
  const [tool, setTool] = useState('draw');
  const [brush, setBrush] = useState(24); // экранные px
  const [showMeasures, setShowMeasures] = useState(true);
  const [cursor, setCursor] = useState(null); // { x, y } экранные координаты в холсте
  const [sizing, setSizing] = useState(null); // точка, где меняем размер с Ctrl (экранные координаты)
  const sizingRef = useRef(null); // { x, y, clientX, b0 } — начало изменения размера
  const canvasRef = useRef(null);
  const inv = 1 / view.z;
  const W = Math.round(frame.w);
  const H = Math.round(frame.h);
  const strokes = edit.mask ?? [];

  // перерисовка маски целиком при изменении данных (очистка, смена проекции, поворот)
  useLayoutEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    paint(g, strokes);
  }, [strokes, W, H]);

  const local = (e) => {
    const r = ctx.canvasRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onMouseDown = (e) => {
    if (e.button === 1) return; // средняя — pan холста
    e.preventDefault();
    // ПКМ — переключить Draw ↔ Erase
    if (e.button === 2) {
      setTool((t) => (t === 'draw' ? 'erase' : 'draw'));
      return;
    }
    if (e.button !== 0 || sizingRef.current) return;

    // ЛКМ — рисовать / стирать текущим инструментом
    const mode = tool;
    const stroke = { mode, size: brush * inv, points: [ctx.toImg(e)] };
    const g = canvasRef.current.getContext('2d');
    paint(g, [stroke]);
    ctx.startDrag(
      (ev) => {
        setCursor(local(ev));
        const p = ctx.toImg(ev);
        const last = stroke.points[stroke.points.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) < 1.5 * inv) return;
        stroke.points.push(p);
        // дорисовываем только новый отрезок, без полной перерисовки
        paint(g, [{ ...stroke, points: [last, p] }]);
      },
      () => onEdit({ mask: [...(ctx.editRef.current.mask ?? []), stroke] }),
    );
  };

  // движение мыши: с зажатым Ctrl (без кнопок) — размер кисти, иначе — курсор-кисть за мышью
  const onMouseMove = (e) => {
    if (e.ctrlKey && !e.buttons) {
      if (!sizingRef.current) {
        const at = local(e);
        sizingRef.current = { ...at, clientX: e.clientX, b0: brush };
        setSizing(at);
      }
      setBrush(clampBrush(sizingRef.current.b0 + (e.clientX - sizingRef.current.clientX)));
      return;
    }
    if (sizingRef.current) endSizing();
    setCursor(local(e));
  };
  const endSizing = () => {
    sizingRef.current = null;
    setSizing(null);
  };

  // [ и ] — шаг размера кисти; отпустили Ctrl — закончить изменение размера
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      if (e.key === '[') setBrush((b) => clampBrush(b / 1.25));
      if (e.key === ']') setBrush((b) => clampBrush(b * 1.25));
    };
    const onUp = (e) => e.key === 'Control' && endSizing();
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', endSizing);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', endSizing);
    };
  }, []);

  const clear = useCallback(() => onEdit({ mask: [] }), [onEdit]);
  const ring = sizing ?? cursor;

  return (
    <>
      <div
        className="tool-surface tool-surface--mask"
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseLeave={() => {
          endSizing();
          setCursor(null);
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="tool-stage" style={{ width: frame.w, height: frame.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`, '--iz': inv }}>
          <canvas ref={canvasRef} className="mask-canvas" width={W} height={H} style={{ width: frame.w, height: frame.h }} />
          {showMeasures && <MeasuresView measures={edit.measures} curves={edit.curves} inv={inv} frame={frame} dims={dims} />}
        </div>
        {/* курсор-кисть: круг размера кисти */}
        {ring && (
          <span className={`mask-ring ${tool === 'erase' ? 'is-erase' : ''} ${sizing ? 'is-sizing' : ''}`} style={{ left: ring.x, top: ring.y, width: brush, height: brush }}>
            {sizing && <b>{brush}px</b>}
          </span>
        )}
      </div>

      <div className="crop-bar" role="toolbar" aria-label="Mask tools">
        <div className="ms-units mask-tools" role="radiogroup" aria-label="Brush mode">
          {[
            ['draw', 'Draw', 'brush'],
            ['erase', 'Erase', 'eraser'],
          ].map(([id, label, icon]) => (
            <button key={id} type="button" role="radio" aria-checked={tool === id} className={tool === id ? 'on' : ''} onClick={() => setTool(id)}>
              <Icon name={icon} size={14} />
              {label}
            </button>
          ))}
        </div>
        <span className="crop-sep" />
        <div className="mask-sizes" role="radiogroup" aria-label="Brush size">
          {BRUSHES.map(([label, px]) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={brush === px}
              aria-label={`Brush ${label}, ${px}px`}
              title={`${label} · ${px}px`}
              className={brush === px ? 'on' : ''}
              onClick={() => setBrush(px)}
            >
              <span style={{ width: 4 + BRUSHES.indexOf(BRUSHES.find((b) => b[0] === label)) * 4, height: 4 + BRUSHES.indexOf(BRUSHES.find((b) => b[0] === label)) * 4 }} />
            </button>
          ))}
          <span className="mask-size-val" title="Ctrl + вести мышь — размер кисти; [ ] — шаг">
            {brush}px
          </span>
        </div>
        <span className="crop-sep" />
        <button type="button" className={`crop-btn ${showMeasures ? 'is-on' : ''}`} aria-pressed={showMeasures} onClick={() => setShowMeasures(!showMeasures)}>
          <Icon name={showMeasures ? 'eye' : 'eyeOff'} size={15} />
          Measures
        </button>
        <span className="crop-sep" />
        <button type="button" className="crop-btn crop-btn--danger" onClick={clear} disabled={!strokes.length}>
          Clear mask
        </button>
      </div>
    </>
  );
}
