import { useEffect, useState } from 'react';
import { Icon } from '../../Icon.jsx';
import { MeasuresView } from './MeasureTool.jsx';
import { newMeasureId } from './measureDefaults.js';
import { useMeasuresToggle } from './useMeasuresToggle.js';
import { Tooltip } from '../../Tooltip.jsx';
import { frameAlpha, outerOpaqueBelow } from '../cropMath.js';

/*
 * Режим Room: зелёный четырёхугольник (область продукта для примерки в комнате) — на проекции только один.
 *   Предустановки формы:
 *     Rectangle — если есть горизонтальная стрелка Size 0 (Measure): верхние углы в её концах, нижние — ровно вниз
 *       до внешнего края продукта под ними (самый нижний непрозрачный пиксель — у браслета внешний край цепочки); без Size 0 — горизонтальный (~2.5 : 1) по центру продукта;
 *     Rhombus — по габариту продукта (вершины — середины его сторон).
 *   Выбор другой формы пересоздаёт область в этой форме
 *   (повторный клик по текущей форме ничего не делает — правки углов не теряются).
 *   Хэндлы (красные круги) — тянуть каждый угол произвольно;
 *     Shift — выравнивание угла по другим углам: x и/или y встаёт ровно как у ближайшего угла (если рядом), с направляющей;
 *   грань — тянуть перпендикулярно ей (оба её угла сдвигаются вместе, Shift — свободно);
 *     у края картинки углы упираются по отдельности и скользят вдоль края — грань продолжает двигаться;
 *   ЛКМ внутри области — двигать её целиком.
 *   Delete / Backspace — удалить область под курсором; Clear — удалить.
 * Данные: edit.room = [{ id, pts: [{x,y} × 4] }] в координатах frame (по часовой: tl, tr, br, bl).
 * Контракт ctx — см. CropTool.jsx.
 */
const HANDLE_PX = 11; // радиус хэндла на экране

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const EDGE_PX = 6; // допуск попадания в грань на экране
const GUIDE_SNAP_PX = 8; // магнит угла к направляющим, экранные px
const ALIGN_PX = 24; // Shift: на каком расстоянии (экранные px) угол выравнивается по другому углу

function distToSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len2, 0, 1);
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

// курсор-стрелка поперёк грани a→b
function edgeCursor(a, b) {
  const ang = ((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 90 + 180) % 180; // направление нормали 0..180
  if (ang < 22.5 || ang >= 157.5) return 'ew-resize';
  if (ang < 67.5) return 'nwse-resize';
  if (ang < 112.5) return 'ns-resize';
  return 'nesw-resize';
}

// точка внутри многоугольника (ray casting)
function inside(p, pts) {
  let r = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) r = !r;
  }
  return r;
}

export function RoomTool({ ctx }) {
  const { view, frame, edit, onEdit, bounds, dims } = ctx;
  const [hover, setHover] = useState(null); // { id, i? , e? } — угол i, грань e (pts[e] → pts[e+1]) или вся область
  const [drag, setDrag] = useState(null);
  const [guides, setGuides] = useState([]); // направляющие выравнивания: { x } | { y }
  const [showMeasures, setShowMeasures] = useMeasuresToggle(false); // H — переключить
  const inv = 1 / view.z;
  const rooms = edit.room ?? [];
  const setRooms = (list) => onEdit({ room: list });

  const hitTest = (p) => {
    const tol = (HANDLE_PX + 3) * inv;
    for (let k = rooms.length - 1; k >= 0; k--) {
      const i = rooms[k].pts.findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) <= tol);
      if (i >= 0) return { id: rooms[k].id, i };
    }
    for (let k = rooms.length - 1; k >= 0; k--) {
      const pts = rooms[k].pts;
      const e = pts.findIndex((q, i) => distToSegment(p, q, pts[(i + 1) % pts.length]) <= EDGE_PX * inv);
      if (e >= 0) return { id: rooms[k].id, e };
    }
    for (let k = rooms.length - 1; k >= 0; k--) if (inside(p, rooms[k].pts)) return { id: rooms[k].id };
    return null;
  };

  // горизонтальная стрелка Size 0 (Measure), если есть — от неё строится прямоугольник
  const size0 = (edit.measures ?? []).find((m) => m.type === 'S' && Math.abs(m.x2 - m.x1) >= Math.abs(m.y2 - m.y1));

  const add = async (shape) => {
    if (rooms[0]?.shape === shape) return;
    // габарит продукта: кроп, иначе непустые пиксели, иначе вся картинка
    const a = edit.crop ?? bounds ?? { x: 0, y: 0, w: frame.w, h: frame.h };
    let pts;
    if (shape === 'rhombus') {
      // ромб по габариту продукта: вершины — середины сторон габарита
      pts = [
        { x: a.x + a.w / 2, y: a.y },
        { x: a.x + a.w, y: a.y + a.h / 2 },
        { x: a.x + a.w / 2, y: a.y + a.h },
        { x: a.x, y: a.y + a.h / 2 },
      ];
    } else if (size0) {
      // от Size 0: верхние углы — концы стрелки, нижние — ровно вниз до нижнего края габарита продукта
      const [l, r] = size0.x1 <= size0.x2 ? [{ x: size0.x1, y: size0.y1 }, { x: size0.x2, y: size0.y2 }] : [{ x: size0.x2, y: size0.y2 }, { x: size0.x1, y: size0.y1 }];
      // от каждого конца стрелки — ровно вниз до внешнего края продукта: самый нижний непрозрачный пиксель под ним
      // (у браслета — внешний край нижней цепочки); не нашли / картинку не прочитать — до края габарита
      const lowest = Math.max(l.y, r.y);
      const fallback = lowest < a.y + a.h - 1 ? a.y + a.h : frame.h;
      let yl = fallback;
      let yr = fallback;
      try {
        const al = await frameAlpha(ctx.src, edit, frame);
        yl = outerOpaqueBelow(al, l.x, l.y, fallback);
        yr = outerOpaqueBelow(al, r.x, r.y, fallback);
      } catch {
        /* картинку не прочитать — до края габарита */
      }
      pts = [l, r, { x: r.x, y: yr }, { x: l.x, y: yl }];
    } else {
      // без Size 0 — горизонтальный прямоугольник (~2.5 : 1) по центру продукта
      const w = a.w * 0.6;
      const h = Math.min(a.h * 0.5, w / 2.5);
      const x = a.x + (a.w - w) / 2;
      const y = a.y + (a.h - h) / 2;
      pts = [
        { x, y },
        { x: x + w, y },
        { x: x + w, y: y + h },
        { x, y: y + h },
      ];
    }
    setRooms([{ id: newMeasureId(), shape, pts }]);
    if (shape === 'rect') ctx.notify?.(size0 ? 'Rectangle: от стрелки Size 0 вниз до продукта' : 'Rectangle: по центру продукта (стрелки Size 0 нет)');
  };

  const onMouseDown = (e) => {
    if (e.button !== 0) return;
    const p0 = ctx.toImg(e);
    const hit = hitTest(p0);
    if (!hit) return;
    e.preventDefault();
    const r0 = ctx.editRef.current.room.find((r) => r.id === hit.id);
    setDrag(hit);
    ctx.startDrag(
      (ev) => {
        const p = ctx.toImg(ev);
        let pts;
        if (hit.i !== undefined) {
          // угол — свободно, в пределах картинки
          let q = { x: clamp(p.x, 0, frame.w), y: clamp(p.y, 0, frame.h) };
          const g = [];
          // магнит к направляющим: кнопка «Магнит» XOR Shift; Shift ещё и выравнивает по другим углам (ниже)
          if (ctx.snapActive(ev)) {
            const tolG = GUIDE_SNAP_PX * inv;
            const nearG = (v, list) => list.reduce((best, t) => (Math.abs(t - v) <= tolG && (best === null || Math.abs(t - v) < Math.abs(best - v)) ? t : best), null);
            const gx = nearG(q.x, ctx.guides?.v ?? []);
            const gy = nearG(q.y, ctx.guides?.h ?? []);
            if (gx !== null) q = { ...q, x: gx };
            if (gy !== null) q = { ...q, y: gy };
          }
          if (ev.shiftKey) {
            // выравнивание по остальным углам: по каждой оси — ближайший угол, если он достаточно близко
            const others = r0.pts.filter((_, i) => i !== hit.i);
            const tol = ALIGN_PX * inv;
            const near = (axis) =>
              others.reduce((best, o) => (Math.abs(o[axis] - q[axis]) <= tol && (best === null || Math.abs(o[axis] - q[axis]) < Math.abs(best - q[axis])) ? o[axis] : best), null);
            const sx = near('x');
            const sy = near('y');
            if (sx !== null) g.push({ x: sx });
            if (sy !== null) g.push({ y: sy });
            q = { x: sx ?? q.x, y: sy ?? q.y };
          }
          setGuides(g);
          pts = r0.pts.map((o, i) => (i === hit.i ? q : o));
        } else if (hit.e !== undefined) {
          // грань: сдвиг её двух углов перпендикулярно грани (Shift — свободно), не выходя за картинку
          const i1 = hit.e;
          const i2 = (hit.e + 1) % r0.pts.length;
          const a = r0.pts[i1];
          const b = r0.pts[i2];
          let dx = p.x - p0.x;
          let dy = p.y - p0.y;
          if (!ev.shiftKey) {
            const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
            const nx = -(b.y - a.y) / len;
            const ny = (b.x - a.x) / len;
            const t = dx * nx + dy * ny;
            dx = t * nx;
            dy = t * ny;
          }
          // каждый угол упирается в край картинки сам по себе и скользит вдоль него — грань не застревает,
          // если один её угол уже стоит в стенке
          pts = r0.pts.map((q, i) => (i === i1 || i === i2 ? { x: clamp(q.x + dx, 0, frame.w), y: clamp(q.y + dy, 0, frame.h) } : q));
        } else {
          // вся область — не выходя за картинку
          const xs = r0.pts.map((q) => q.x);
          const ys = r0.pts.map((q) => q.y);
          const dx = clamp(p.x - p0.x, -Math.min(...xs), frame.w - Math.max(...xs));
          const dy = clamp(p.y - p0.y, -Math.min(...ys), frame.h - Math.max(...ys));
          pts = r0.pts.map((q) => ({ x: q.x + dx, y: q.y + dy }));
        }
        onEdit({ room: ctx.editRef.current.room.map((r) => (r.id === hit.id ? { ...r, pts } : r)) });
      },
      () => {
        setDrag(null);
        setGuides([]);
      },
    );
  };

  // Delete / Backspace — удалить область под курсором
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && hover && !drag) {
        e.preventDefault();
        setRooms(rooms.filter((r) => r.id !== hover.id));
        setHover(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const active = drag ?? hover;
  const activeRoom = active && rooms.find((r) => r.id === active.id);
  const edgePts = activeRoom && active.e !== undefined ? [activeRoom.pts[active.e], activeRoom.pts[(active.e + 1) % activeRoom.pts.length]] : null;
  const cursor = !active ? 'default' : active.i !== undefined ? 'grab' : edgePts ? edgeCursor(...edgePts) : 'move';

  return (
    <>
      <div
        className={`tool-surface tool-surface--room ${drag ? 'is-dragging' : ''}`}
        style={{ cursor: drag && !edgePts ? 'grabbing' : cursor }}
        onMouseDown={onMouseDown}
        onMouseMove={(e) => !drag && setHover(hitTest(ctx.toImg(e)))}
        onMouseLeave={() => !drag && setHover(null)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="tool-stage" style={{ width: frame.w, height: frame.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`, '--iz': inv }}>
          {showMeasures && <MeasuresView measures={edit.measures} curves={edit.curves} inv={inv} frame={frame} dims={dims} />}
          <svg className="room-svg" width={frame.w} height={frame.h} viewBox={`0 0 ${frame.w} ${frame.h}`} aria-hidden="true">
            {guides.map((g, i) =>
              'x' in g ? (
                <line key={i} className="room-guide" x1={g.x} y1={0} x2={g.x} y2={frame.h} strokeWidth={inv} strokeDasharray={`${4 * inv} ${3 * inv}`} />
              ) : (
                <line key={i} className="room-guide" x1={0} y1={g.y} x2={frame.w} y2={g.y} strokeWidth={inv} strokeDasharray={`${4 * inv} ${3 * inv}`} />
              ),
            )}
            {rooms.map((r) => {
              const on = active?.id === r.id;
              return (
                <g key={r.id} className={`room-quad ${on ? 'is-active' : ''}`}>
                  <polygon points={r.pts.map((q) => `${q.x},${q.y}`).join(' ')} strokeWidth={1.5 * inv} />
                  {/* грань под курсором — толще */}
                  {on && edgePts && <line className="room-edge" x1={edgePts[0].x} y1={edgePts[0].y} x2={edgePts[1].x} y2={edgePts[1].y} strokeWidth={4 * inv} />}
                  {r.pts.map((q, i) => (
                    <circle
                      key={i}
                      className={`room-handle ${on && active.i === i ? 'is-hot' : ''}`}
                      cx={q.x}
                      cy={q.y}
                      r={HANDLE_PX * inv}
                      strokeWidth={1.5 * inv}
                    />
                  ))}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="crop-bar" role="toolbar" aria-label="Room tools">
        {[
          ['rect', 'Rectangle', 'shapeRect'],
          ['rhombus', 'Rhombus', 'shapeRhombus'],
        ].map(([id, label, icon]) => (
          <Tooltip
            key={id}
            text={label}
            hint={
              rooms.length && rooms[0].shape === id
                ? 'Область уже этой формы'
                : id === 'rhombus'
                  ? 'Ромб по габариту продукта'
                  : size0
                    ? 'От стрелки Size 0 вниз до внешнего края продукта'
                    : 'По центру продукта (стрелки Size 0 нет)'
            }
          >
            <button
              type="button"
              className={`crop-btn ${rooms[0]?.shape === id ? 'is-on' : ''}`}
              onClick={() => add(id)}
              aria-pressed={rooms[0]?.shape === id}
            >
              <Icon name={icon} size={15} />
              {label}
            </button>
          </Tooltip>
        ))}
        <span className="crop-sep" />
        <Tooltip text={showMeasures ? 'Hide measures' : 'Show measures'} hint="Стрелки и кривые из Measure — только для просмотра" keys={['H']}>
          <button type="button" className={`crop-btn ${showMeasures ? 'is-on' : ''}`} aria-pressed={showMeasures} onClick={() => setShowMeasures(!showMeasures)}>
            <Icon name={showMeasures ? 'eye' : 'eyeOff'} size={15} />
            Measures
          </button>
        </Tooltip>
        <span className="crop-sep" />
        <Tooltip text="Clear" hint="Удалить область Room на этой проекции">
          <button type="button" className="crop-btn crop-btn--danger" onClick={() => setRooms([])} disabled={!rooms.length}>
            Clear
          </button>
        </Tooltip>
      </div>
    </>
  );
}
