import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '../../Icon.jsx';
import { MeasuresView } from './MeasureTool.jsx';
import { hotkeyAllowed } from '../hotkeys.js';
import { Tooltip } from '../../Tooltip.jsx';
import { useMeasuresToggle } from './useMeasuresToggle.js';
import { WALL, dilate, fillClip, floodRegion, toSpans } from './maskFill.js';

/*
 * Режим Mask: кисть, полигон и заливка поверх продукта.
 *   Режим: Draw / Erase. ПКМ — переключить Draw ↔ Erase.
 *   Инструмент: Brush / Polygon / Fill — клавиши B / P / G.
 *   Ctrl+Z — отменить последнее действие в маске.
 *   Brush:
 *     ЛКМ — мазок.
 *     Двойной клик — заливка, как у Fill (точка от первого клика убирается).
 *     Shift+ЛКМ — прямой мазок от конца предыдущего мазка до точки клика. Если не отпускать кнопку, мазок продолжается от руки.
 *     Пока зажат Shift, показывается превью прямой.
 *   Polygon:
 *     ЛКМ ставит вершину. С Shift угол ребра кратен 45°.
 *     Замкнуть: клик по первой вершине, двойной клик или Enter.
 *     Backspace убирает последнюю вершину, Esc отменяет полигон.
 *     Область внутри полигона заливается или стирается текущим режимом.
 *   Fill (maskFill.js) — только по маске, картинка не анализируется:
 *     Draw: клик заливает незакрашенную область до закрашенного. Обвёл контур — клик внутри заливает внутри,
 *           клик снаружи — всё вокруг.
 *     Erase: клик по закраске стирает её связный кусок.
 *   Маска — зелёная, полупрозрачная целиком (пересечения не темнеют), продукт под ней виден.
 *   Размер кисти:
 *     пресеты S / M / L / XL / XXL;
 *     Ctrl + колесо — плавно (как в IST Editor; зум холста — Alt + колесо);
 *     [ и ] — шаг.
 *   Размер кисти задаётся в экранных px, а мазок сохраняется в px картинки, поэтому при зуме он не меняется.
 *   Show / Hide Measures — стрелки и кривые из Measure, только для просмотра.
 * Маска хранится в edit.mask в координатах frame:
 *   мазок   — { mode: 'draw'|'erase', size, points: [{x,y}] };
 *   полигон — { mode, poly: true, points };
 *   заливка — { mode, fill: true, m, spans: [y, x0, x1, ...] } (см. maskFill.js; m — матрица canvas, меняется при повороте).
 * Контракт ctx — см. CropTool.jsx.
 */
const BRUSHES = [
  ['S', 10],
  ['M', 24],
  ['L', 48],
  ['XL', 96],
  ['XXL', 192],
];
const MIN_BRUSH = BRUSHES[0][1];
const MAX_BRUSH = BRUSHES[BRUSHES.length - 1][1];
const clampBrush = (v) => Math.round(Math.min(MAX_BRUSH, Math.max(MIN_BRUSH, v)));
const MASK_COLOR = '#00e640';
const CLOSE_PX = 10; // радиус «попадания» в первую вершину полигона, экранные px

// нарисовать мазки и полигоны на canvas (в px картинки)
function paint(ctx2d, strokes) {
  for (const s of strokes) {
    ctx2d.globalCompositeOperation = s.mode === 'erase' ? 'destination-out' : 'source-over';
    ctx2d.strokeStyle = MASK_COLOR;
    ctx2d.fillStyle = MASK_COLOR;
    if (s.fill) {
      // заливка: растр строк (кэш) + её матрица m — при повороте / отражении меняется только матрица, без потерь
      const r = fillRaster(s.spans);
      if (!r) continue;
      ctx2d.save();
      ctx2d.transform(...(s.m ?? [1, 0, 0, 1, s.ox ?? 0, s.oy ?? 0]));
      ctx2d.drawImage(r.canvas, r.x, r.y);
      ctx2d.restore();
      continue;
    }
    const pts = s.points;
    if (s.poly) {
      if (pts.length < 3) continue;
      ctx2d.beginPath();
      ctx2d.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx2d.lineTo(pts[i].x, pts[i].y);
      ctx2d.closePath();
      ctx2d.fill();
      continue;
    }
    ctx2d.lineWidth = s.size;
    ctx2d.lineCap = 'round';
    ctx2d.lineJoin = 'round';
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

// растр заливки по её строкам — один раз на заливку (spans не меняются, меняется только матрица)
const rasterCache = new WeakMap();
function fillRaster(sp) {
  if (rasterCache.has(sp)) return rasterCache.get(sp);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < sp.length; i += 3) {
    y0 = Math.min(y0, sp[i]);
    y1 = Math.max(y1, sp[i] + 1);
    x0 = Math.min(x0, sp[i + 1]);
    x1 = Math.max(x1, sp[i + 2]);
  }
  let r = null;
  if (sp.length) {
    const c = document.createElement('canvas');
    c.width = x1 - x0;
    c.height = y1 - y0;
    const g = c.getContext('2d');
    g.fillStyle = MASK_COLOR;
    for (let i = 0; i < sp.length; i += 3) g.fillRect(sp[i + 1] - x0, sp[i] - y0, sp[i + 2] - sp[i + 1], 1);
    r = { canvas: c, x: x0, y: y0 };
  }
  rasterCache.set(sp, r);
  return r;
}

// конец последнего мазка кистью — отсюда идёт Shift-линия
function lastBrushPoint(strokes) {
  for (let i = strokes.length - 1; i >= 0; i--) {
    const s = strokes[i];
    if (!s.poly && s.points?.length) return s.points[s.points.length - 1];
  }
  return null;
}

// угол от точки a к p — кратный 45° (Shift в полигоне)
function snap45(a, p) {
  const dx = p.x - a.x;
  const dy = p.y - a.y;
  const len = Math.hypot(dx, dy);
  const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  return { x: a.x + Math.cos(ang) * len, y: a.y + Math.sin(ang) * len };
}

export function MaskTool({ ctx }) {
  const { view, frame, edit, onEdit, dims } = ctx;
  const [tool, setTool] = useState('draw');
  const [shape, setShape] = useState('brush'); // brush | poly | fill
  const [brush, setBrush] = useState(24); // экранные px
  const [showMeasures, setShowMeasures] = useMeasuresToggle(true); // H — переключить
  const [cursor, setCursor] = useState(null); // { x, y } экранные координаты в холсте
  const [cursorImg, setCursorImg] = useState(null); // то же в координатах картинки
  const [shift, setShift] = useState(false);
  const [verts, setVerts] = useState([]); // вершины незамкнутого полигона (координаты картинки)
  const vertsRef = useRef(verts);
  vertsRef.current = verts;
  const canvasRef = useRef(null);
  const surfaceRef = useRef(null);
  const inv = 1 / view.z;
  const W = Math.round(frame.w);
  const H = Math.round(frame.h);
  const strokes = edit.mask ?? [];
  const lastPt = lastBrushPoint(strokes);

  // перерисовка маски целиком при изменении данных (очистка, смена проекции, поворот)
  useLayoutEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    paint(g, strokes);
  }, [strokes, W, H]);

  // история для Ctrl+Z: прошлые состояния маски (только действия этого режима)
  const history = useRef([]);
  const commit = useCallback(
    (next) => {
      history.current.push(ctx.editRef.current.mask ?? []);
      if (history.current.length > 50) history.current.shift();
      onEdit({ mask: next });
    },
    [onEdit, ctx.editRef],
  );
  const undo = () => {
    const prev = history.current.pop();
    if (prev) onEdit({ mask: prev });
    else ctx.notify?.('Нечего отменять');
  };

  // новая картинка или проекция — незамкнутый полигон и история сбрасываются
  useEffect(() => {
    setVerts([]);
    history.current = [];
  }, [ctx.src]);

  // ---------- заливка ----------
  const fillAt = (p, mode, base = ctx.editRef.current.mask ?? []) => {
    // текущая маска в пикселях: стены для Draw / что стирать для Erase
    {
      const off = document.createElement('canvas');
      off.width = W;
      off.height = H;
      const og = off.getContext('2d', { willReadFrequently: true });
      paint(og, base);
      const md = og.getImageData(0, 0, W, H).data;
      const clip = fillClip(ctx.editRef.current.crop, W, H);
      const passable = mode === 'erase' ? (i) => md[i * 4 + 3] > 0 : (i) => md[i * 4 + 3] < WALL;
      const res = floodRegion(W, H, clip, p, passable);
      if (!res) {
        ctx.notify?.(mode === 'erase' ? 'Здесь нет закраски' : 'Здесь уже закрашено');
        return;
      }
      const spans = toSpans(dilate(res.region, W, H, clip), W, clip);
      commit([...base, { mode, fill: true, m: [1, 0, 0, 1, 0, 0], spans }]);
    }
  };

  const local = (e) => {
    const r = ctx.canvasRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  // ---------- полигон ----------
  const closePoly = useCallback(
    (mode) => {
      const v = vertsRef.current;
      if (v.length >= 3) commit([...(ctx.editRef.current.mask ?? []), { mode, poly: true, points: v }]);
      setVerts([]);
    },
    [commit, ctx.editRef],
  );
  // точка следующей вершины: с Shift — ребро под углом, кратным 45°
  const polyPoint = (p, withShift) => {
    const v = vertsRef.current;
    return withShift && v.length ? snap45(v[v.length - 1], p) : p;
  };
  const nearFirst = (p) => {
    const v = vertsRef.current;
    return v.length >= 3 && Math.hypot(p.x - v[0].x, p.y - v[0].y) * ctx.viewRef.current.z <= CLOSE_PX;
  };

  const onMouseDown = (e) => {
    if (e.button === 1) return; // средняя — pan холста
    e.preventDefault();
    // ПКМ — переключить Draw ↔ Erase
    if (e.button === 2) {
      setTool((t) => (t === 'draw' ? 'erase' : 'draw'));
      return;
    }
    if (e.button !== 0) return;

    if (shape === 'fill') {
      fillAt(ctx.toImg(e), tool);
      return;
    }

    // кисть, двойной клик — заливка; точка, которую поставил первый клик, убирается
    if (shape === 'brush' && e.detail === 2) {
      const cur = ctx.editRef.current.mask ?? [];
      const last = cur[cur.length - 1];
      const dot = last && !last.poly && !last.fill && last.points.length === 1;
      if (dot) history.current.pop();
      fillAt(ctx.toImg(e), tool, dot ? cur.slice(0, -1) : cur);
      return;
    }

    if (shape === 'poly') {
      // двойной клик — замкнуть (первый клик пары уже поставил вершину)
      if (e.detail >= 2) return closePoly(tool);
      const raw = ctx.toImg(e);
      if (nearFirst(raw)) return closePoly(tool);
      setVerts((v) => [...v, polyPoint(raw, e.shiftKey)]);
      return;
    }

    // кисть: обычный мазок или, с Shift, прямая от конца предыдущего мазка
    const mode = tool;
    const p0 = ctx.toImg(e);
    const from = e.shiftKey ? lastBrushPoint(ctx.editRef.current.mask ?? []) : null;
    const stroke = { mode, size: brush * inv, points: from ? [from, p0] : [p0] };
    const g = canvasRef.current.getContext('2d');
    paint(g, [stroke]);
    ctx.startDrag(
      (ev) => {
        setCursor(local(ev));
        setCursorImg(ctx.toImg(ev));
        const p = ctx.toImg(ev);
        const last = stroke.points[stroke.points.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) < 1.5 * inv) return;
        stroke.points.push(p);
        // дорисовываем только новый отрезок, без полной перерисовки
        paint(g, [{ ...stroke, points: [last, p] }]);
      },
      () => commit([...(ctx.editRef.current.mask ?? []), stroke]),
    );
  };

  // движение мыши — курсор-кисть за мышью
  const onMouseMove = (e) => {
    setShift(e.shiftKey);
    setCursor(local(e));
    setCursorImg(ctx.toImg(e));
  };

  // клавиши: [ ] размер кисти · P — кисть / полигон · Enter / Esc / Backspace — полигон · Shift — превью прямой
  const keyRef = useRef(null);
  keyRef.current = (e) => {
    if (e.key === 'Shift') setShift(true);
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    // по физической клавише (e.code): в русской раскладке на [ ] стоят «х» и «ъ»
    if ((e.code === 'BracketLeft' || e.code === 'BracketRight') && hotkeyAllowed(e)) {
      e.preventDefault();
      const k = e.code === 'BracketLeft' ? 1 / 1.25 : 1.25;
      setBrush((b) => clampBrush(b * k));
      flashSize();
      return;
    }
    // B / P / G — кисть / полигон / заливка
    const shapeKey = { KeyB: 'brush', KeyP: 'poly', KeyG: 'fill' }[e.code];
    if (shapeKey && hotkeyAllowed(e) && !e.shiftKey) {
      e.preventDefault();
      setVerts([]);
      setShape(shapeKey);
      return;
    }
    // Ctrl+Z — отменить (незамкнутый полигон — сначала его вершину)
    if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      if (vertsRef.current.length) setVerts((v) => v.slice(0, -1));
      else undo();
      return;
    }
    if (!vertsRef.current.length) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      closePoly(tool);
    } else if (e.key === 'Escape') {
      // не выходить из полного экрана — сначала отменяется полигон
      e.preventDefault();
      e.stopImmediatePropagation();
      setVerts([]);
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      setVerts((v) => v.slice(0, -1));
    }
  };
  useEffect(() => {
    const onKey = (e) => keyRef.current(e);
    const onUp = (e) => e.key === 'Shift' && setShift(false);
    const onBlur = () => setShift(false);
    // страница прокрутилась — холст уехал из-под мыши: прячем кисть до следующего движения мыши (иначе «залипает»)
    const onScroll = () => {
      setCursor(null);
      setCursorImg(null);
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, []);

  // Ctrl + колесо — размер кисти (как в IST Editor). Зум холста — Alt + колесо (CanvasViewport)
  const [wheelTip, setWheelTip] = useState(false);
  const wheelTipTimer = useRef(null);
  // показать размер кисти у курсора на мгновение (колесо, [ ])
  const flashSize = () => {
    setWheelTip(true);
    clearTimeout(wheelTipTimer.current);
    wheelTipTimer.current = setTimeout(() => setWheelTip(false), 700);
  };
  const wheelCfg = useRef({});
  wheelCfg.current = { shape };
  useEffect(() => {
    const el = surfaceRef.current;
    if (!el) return;
    const onWheel = (e) => {
      const c = wheelCfg.current;
      if (c.shape !== 'brush' || !(e.ctrlKey || e.metaKey) || e.altKey) return;
      e.preventDefault(); // и браузер не зумит страницу, и холст увидит defaultPrevented
      const d = e.deltaY || e.deltaX;
      setBrush((b) => clampBrush(b * Math.exp(-d * 0.0015)));
      flashSize();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      clearTimeout(wheelTipTimer.current);
    };
  }, []);

  // ---------- от стрелки Size 0 ----------
  // горизонтальная стрелка Size 0 (Measure) задаёт границы: прямоугольник от неё вверх или вниз до края картинки / кропа.
  // Работает текущим режимом (Draw — закрасить, Erase — стереть). Если таких стрелок несколько — от каждой.
  const size0 = (edit.measures ?? []).filter((m) => m.type === 'S' && Math.abs(m.x2 - m.x1) >= Math.abs(m.y2 - m.y1));
  const fillFromSize0 = (dir) => {
    const list = (ctx.editRef.current.measures ?? []).filter((m) => m.type === 'S' && Math.abs(m.x2 - m.x1) >= Math.abs(m.y2 - m.y1));
    if (!list.length) {
      ctx.notify?.('Нужна горизонтальная стрелка Size 0 (режим Measure)');
      return;
    }
    const c = ctx.editRef.current.crop;
    const edge = dir === 'up' ? (c ? c.y : 0) : c ? c.y + c.h : frame.h;
    const polys = list.map((m) => ({
      mode: tool,
      poly: true,
      points: [
        { x: m.x1, y: m.y1 },
        { x: m.x2, y: m.y2 },
        { x: m.x2, y: edge },
        { x: m.x1, y: edge },
      ],
    }));
    setVerts([]);
    commit([...(ctx.editRef.current.mask ?? []), ...polys]);
  };

  const clear = useCallback(() => {
    setVerts([]);
    if ((ctx.editRef.current.mask ?? []).length) commit([]);
  }, [commit, ctx.editRef]);
  const pickShape = (s) => {
    setVerts([]);
    setShape(s);
  };

  const ring = shape === 'brush' ? cursor : null;
  const erase = tool === 'erase';

  // превью Shift-линии кисти
  const shiftLine = shape === 'brush' && shift && lastPt && cursorImg ? { a: lastPt, b: cursorImg } : null;
  // превью полигона: вершины + «резинка» до курсора
  const next = shape === 'poly' && verts.length && cursorImg ? polyPoint(cursorImg, shift) : null;
  const closing = next && nearFirst(cursorImg);
  const polyPts = next && !closing ? [...verts, next] : verts;

  return (
    <>
      <div
        ref={surfaceRef}
        className={`tool-surface tool-surface--mask ${shape === 'poly' ? 'is-poly' : ''} ${shape === 'fill' ? 'is-fill' : ''}`}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseLeave={() => {
          setCursor(null);
          setCursorImg(null);
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="tool-stage" style={{ width: frame.w, height: frame.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`, '--iz': inv }}>
          <canvas ref={canvasRef} className="mask-canvas" width={W} height={H} style={{ width: frame.w, height: frame.h }} />
          {showMeasures && <MeasuresView measures={edit.measures} curves={edit.curves} inv={inv} frame={frame} dims={dims} />}

          {(shiftLine || verts.length > 0) && (
            <svg className={`mask-preview ${erase ? 'is-erase' : ''}`} width={frame.w} height={frame.h} viewBox={`0 0 ${frame.w} ${frame.h}`} aria-hidden="true">
              {shiftLine && (
                <>
                  <line className="mask-pv-stroke" x1={shiftLine.a.x} y1={shiftLine.a.y} x2={shiftLine.b.x} y2={shiftLine.b.y} strokeWidth={brush * inv} />
                  <line className="mask-pv-edge" x1={shiftLine.a.x} y1={shiftLine.a.y} x2={shiftLine.b.x} y2={shiftLine.b.y} strokeWidth={1.25 * inv} strokeDasharray={`${5 * inv} ${4 * inv}`} />
                </>
              )}
              {verts.length > 0 && (
                <>
                  {polyPts.length >= 3 && <polygon className="mask-pv-fill" points={polyPts.map((p) => `${p.x},${p.y}`).join(' ')} />}
                  <polyline
                    className="mask-pv-edge"
                    points={[...polyPts, ...(closing ? [verts[0]] : [])].map((p) => `${p.x},${p.y}`).join(' ')}
                    strokeWidth={1.5 * inv}
                  />
                  {verts.map((p, i) => (
                    <circle
                      key={i}
                      className={`mask-pv-vert ${i === 0 ? 'is-first' : ''} ${i === 0 && closing ? 'is-hot' : ''}`}
                      cx={p.x}
                      cy={p.y}
                      r={(i === 0 ? (closing ? 7 : 5) : 3.5) * inv}
                      strokeWidth={1.5 * inv}
                    />
                  ))}
                </>
              )}
            </svg>
          )}
        </div>
        {/* курсор-кисть: круг размера кисти */}
        {ring && (
          <span className={`mask-ring ${erase ? 'is-erase' : ''} ${wheelTip ? 'is-sizing' : ''}`} style={{ left: ring.x, top: ring.y, width: brush, height: brush }}>
            {wheelTip && <b>{brush}px</b>}
          </span>
        )}
        {shape === 'poly' && verts.length > 0 && <span className="mask-hint">{verts.length < 3 ? 'Ставьте вершины · Esc — отмена' : 'Клик в первую точку / двойной клик / Enter — замкнуть · Backspace — назад · Esc — отмена'}</span>}
      </div>

      <div className="crop-bar" role="toolbar" aria-label="Mask tools">
        <div className="ms-units mask-tools" role="radiogroup" aria-label="Fill mode">
          {[
            ['draw', 'Draw', 'brush'],
            ['erase', 'Erase', 'eraser'],
          ].map(([id, label, icon]) => (
            <Tooltip key={id} text={id === 'draw' ? 'Закрашивать' : 'Стирать'} keys={['ПКМ']} hint="ПКМ на холсте — переключить Draw ↔ Erase">
              <button type="button" role="radio" aria-checked={tool === id} className={tool === id ? 'on' : ''} onClick={() => setTool(id)}>
                <Icon name={icon} size={14} />
                {label}
              </button>
            </Tooltip>
          ))}
        </div>
        <span className="crop-sep" />
        <div className="ms-units mask-tools" role="radiogroup" aria-label="Tool">
          {[
            ['brush', 'Brush', 'brush', 'Кисть', 'Shift+клик — прямая от конца предыдущего мазка. Двойной клик — заливка', 'B'],
            ['poly', 'Polygon', 'polygon', 'Полигон', 'Клики — вершины. Замкнуть: клик в первую точку, двойной клик или Enter', 'P'],
            ['fill', 'Fill', 'bucket', 'Заливка', 'Клик внутри нарисованного контура — залить внутри, снаружи — залить вокруг. Erase: клик по закраске — стереть её', 'G'],
          ].map(([id, label, icon, text, hint, key]) => (
            <Tooltip key={id} text={text} hint={hint} keys={[key]}>
              <button type="button" role="radio" aria-checked={shape === id} aria-label={label} className={`mask-shape ${shape === id ? 'on' : ''}`} onClick={() => pickShape(id)}>
                <Icon name={icon} size={15} />
              </button>
            </Tooltip>
          ))}
        </div>
        <span className="crop-sep" />
        {/* размер кисти — одна кнопка с меню; в полигоне и заливке неактивна, но остаётся на месте (панель не прыгает) */}
        <BrushSize value={brush} onChange={setBrush} disabled={shape !== 'brush'} />
        <span className="crop-sep" />
        {/* от стрелки Size 0 — вверх / вниз до края */}
        {[
          ['up', 'arrowUp', 'вверх'],
          ['down', 'arrowDown', 'вниз'],
        ].map(([dir, icon, word]) => (
          <Tooltip
            key={dir}
            text={`${erase ? 'Стереть' : 'Закрасить'} от Size 0 ${word}`}
            hint={size0.length ? `Прямоугольник по ширине стрелки Size 0 — ${word} до края картинки (кропа)` : 'Поставьте горизонтальную стрелку Size 0 в режиме Measure'}
          >
            <button type="button" className="crop-btn crop-btn--icon mask-s0" aria-label={`Fill from Size 0 ${dir}`} disabled={!size0.length} onClick={() => fillFromSize0(dir)}>
              <Icon name={icon} size={15} />
              <span className="mask-s0-tag">S0</span>
            </button>
          </Tooltip>
        ))}
        <span className="crop-sep" />
        <Tooltip text={showMeasures ? 'Hide measures' : 'Show measures'} hint="Стрелки и кривые из Measure — только для просмотра" keys={['H']}>
          <button
            type="button"
            className={`crop-btn crop-btn--icon ${showMeasures ? 'is-on' : ''}`}
            aria-pressed={showMeasures}
            aria-label="Show measures"
            onClick={() => setShowMeasures(!showMeasures)}
          >
            <Icon name={showMeasures ? 'eye' : 'eyeOff'} size={16} />
          </button>
        </Tooltip>
        <Tooltip text="Clear mask" hint="Удалить всю закраску на этой проекции">
          <button type="button" className="crop-btn crop-btn--icon crop-btn--danger" aria-label="Clear mask" onClick={clear} disabled={!strokes.length && !verts.length}>
            <Icon name="trash" size={16} />
          </button>
        </Tooltip>
      </div>
    </>
  );
}

// кнопка размера кисти: кружок + значение; по клику — меню вверх: пресеты и плавный ползунок
function BrushSize({ value, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);
  const dot = (px) => Math.max(4, Math.min(16, Math.round(4 + (px - MIN_BRUSH) * (12 / (MAX_BRUSH - MIN_BRUSH)))));

  const btn = (
    <button
      type="button"
      className={`crop-btn mask-size-btn ${open ? 'is-on' : ''}`}
      aria-haspopup="true"
      aria-expanded={open}
      aria-label={`Brush size ${value}px`}
      disabled={disabled}
      onClick={() => setOpen(!open)}
    >
      <span className="mask-size-dot">
        <span style={{ width: dot(value), height: dot(value) }} />
      </span>
      <span className="mask-size-val">{value}px</span>
      <Icon name="chevronDown" size={12} />
    </button>
  );

  return (
    <div className="mask-size" ref={ref}>
      {open ? btn : <Tooltip text="Размер кисти" hint={disabled ? 'Только для Brush' : 'Ctrl + колесо или [ ]'} keys={['[', ']']}>{btn}</Tooltip>}
      {open && (
        <div className="mask-size-pop" role="dialog" aria-label="Brush size">
          <div className="mask-size-presets" role="radiogroup" aria-label="Presets">
            {BRUSHES.map(([label, px]) => (
              <button key={label} type="button" role="radio" aria-checked={value === px} className={value === px ? 'on' : ''} onClick={() => onChange(px)}>
                <span className="mask-size-dot">
                  <span style={{ width: dot(px), height: dot(px) }} />
                </span>
                <b>{label}</b>
                <small>{px}px</small>
              </button>
            ))}
          </div>
          <input type="range" min={MIN_BRUSH} max={MAX_BRUSH} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label="Brush size, px" />
        </div>
      )}
    </div>
  );
}
