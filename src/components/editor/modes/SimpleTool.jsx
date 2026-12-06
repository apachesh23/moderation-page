import { useState } from 'react';
import { Tooltip } from '../../Tooltip.jsx';
import { Icon } from '../../Icon.jsx';
import { clampPoint, clampRect, drawRect, fitRatio, moveRect, resizeRect, snapEdges, snapMove } from '../cropMath.js';
import { buildDefaultArrows } from './measureDefaults.js';

/*
 * Режим Simple: быстрая разметка по рамке.
 *   ЛКМ — нарисовать рамку вокруг продукта; внутри рамки — двигать; хэндлы — менять размер.
 *   Рамка не выходит за реальный продукт: область = рамка кропа, иначе габарит предмета, иначе вся картинка.
 *   По умолчанию рамка рисуется в пропорции из размеров товара (W : H); замок в панели снимает пропорцию.
 *   Без пропорции, с Shift, края рамки липнут к краям предмета и направляющим (магнит).
 *   «Set arrows» — расставить стрелки по рамке (как Default Arrows) и перейти в режим Measure.
 * Рамка хранится в edit.simple (координаты frame) — у каждой проекции своя.
 * Контракт ctx — см. CropTool.jsx; дополнительно ctx.setMode(id).
 */
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export function SimpleTool({ ctx }) {
  const { view, frame, edit, onEdit, lock, dims, bounds } = ctx;
  const [locked, setLocked] = useState(true); // по умолчанию — пропорционально размерам
  const [guides, setGuides] = useState([]);
  const ratio = locked && lock ? lock.ratio : null;
  const inv = 1 / view.z;
  const tol = 8 * inv;

  // область, в которой живёт рамка: реальный продукт (кроп → габарит предмета → вся картинка).
  // Вся геометрия считается в локальных координатах области (0..W, 0..H), хранится — в координатах frame.
  const area = edit.crop ?? bounds ?? { x: 0, y: 0, w: frame.w, h: frame.h };
  const W = area.w;
  const H = area.h;
  const toLocal = (rect) => rect && { ...rect, x: rect.x - area.x, y: rect.y - area.y };
  const toFrame = (rect) => rect && { ...rect, x: rect.x + area.x, y: rect.y + area.y };
  const localPoint = (e) => {
    const p = ctx.toImg(e);
    return { x: p.x - area.x, y: p.y - area.y };
  };
  // сохранённая рамка — всегда внутри текущей области (кроп мог измениться после рисования)
  const r = edit.simple ? clampRect(toLocal(edit.simple), W, H) : null;
  const setRect = (rect) => onEdit({ simple: rect && toFrame(rect) });

  // магнит — к краям области и предмета (в локальных координатах)
  const targets = {
    xs: [0, W, ...(bounds ? [bounds.x - area.x, bounds.x + bounds.w - area.x] : []), ...(ctx.guides?.v ?? []).map((x) => x - area.x)],
    ys: [0, H, ...(bounds ? [bounds.y - area.y, bounds.y + bounds.h - area.y] : []), ...(ctx.guides?.h ?? []).map((y) => y - area.y)],
  };
  const withSnap = (ev, rect, edges) => {
    if (ratio || !ctx.snapActive(ev)) { // магнит: кнопка «Магнит» XOR Shift
      setGuides([]);
      return rect;
    }
    const res = edges ? snapEdges(rect, edges, targets, tol) : snapMove(rect, targets, tol);
    setGuides(res.guides);
    return clampRect(res.rect, W, H);
  };
  const endDrag = () => setGuides([]);

  const onMouseDown = (e) => {
    if (e.button !== 0) return; // средняя — pan холста
    e.preventDefault();
    const p0 = clampPoint(localPoint(e), W, H);
    const handle = e.target.dataset?.handle;

    if (handle && r) {
      const edges = { l: handle.includes('w'), r: handle.includes('e'), t: handle.includes('n'), b: handle.includes('s') };
      ctx.startDrag((ev) => {
        const p = localPoint(ev);
        setRect(withSnap(ev, resizeRect(r, handle, p.x - p0.x, p.y - p0.y, ratio, W, H), edges));
      }, endDrag);
    } else if (r && e.target.closest('[data-simple-box]')) {
      ctx.startDrag((ev) => {
        const p = localPoint(ev);
        setRect(withSnap(ev, moveRect(r, p.x - p0.x, p.y - p0.y, W, H), null));
      }, endDrag);
    } else {
      ctx.startDrag(
        (ev) => {
          const p = clampPoint(localPoint(ev), W, H);
          const edges = { l: p.x < p0.x, r: p.x >= p0.x, t: p.y < p0.y, b: p.y >= p0.y };
          setRect(withSnap(ev, drawRect(p0, p, ratio, W, H), edges));
        },
        () => {
          endDrag();
          const c = ctx.editRef.current.simple;
          if (c && (c.w < 2 || c.h < 2)) setRect(null);
        },
      );
    }
  };

  const toggleLock = () => {
    const next = !locked;
    setLocked(next);
    if (next && r && lock) setRect(fitRatio(r, lock.ratio, W, H));
  };

  // расставить стрелки по рамке и перейти в Measure
  const apply = () => {
    if (!r) return;
    const { list, scaleH } = buildDefaultArrows(toFrame(r), dims, inv, area);
    onEdit({ measures: list });
    ctx.notify?.(`Стрелки по рамке: ${list.length} · scaling по ${scaleH ? 'Height' : 'Width'}`);
    ctx.setMode?.('measure');
  };

  return (
    <>
      <div className="tool-surface tool-surface--crop" onMouseDown={onMouseDown}>
        <div className="tool-stage" style={{ width: frame.w, height: frame.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`, '--iz': inv }}>
          {guides.map((g, i) =>
            'x' in g ? (
              <span key={i} className="snap-guide snap-guide--v" style={{ left: g.x + area.x }} />
            ) : (
              <span key={i} className="snap-guide snap-guide--h" style={{ top: g.y + area.y }} />
            ),
          )}
          {/* затемнение вокруг рамки — только внутри области продукта (кроп / габарит), не по всей картинке */}
          {r && r.w > 0 && (
            <div className="crop-shade" style={{ inset: 'auto', left: area.x, top: area.y, width: area.w, height: area.h }}>
              <span style={{ left: r.x, top: r.y, width: r.w, height: r.h }} />
            </div>
          )}
          {r && r.w > 0 && (
            <div className="crop-box simple-box" data-simple-box style={{ left: r.x + area.x, top: r.y + area.y, width: r.w, height: r.h }}>
              {HANDLES.map((h) => (
                <span key={h} className={`crop-h crop-h--${h}`} data-handle={h} />
              ))}
              <span className="crop-size">
                {Math.round(r.w)} × {Math.round(r.h)}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="crop-bar" role="toolbar" aria-label="Simple tools">
        <Tooltip text="Пропорция рамки" hint={lock ? `Рамка в пропорции из размеров товара (W:H ${lock.label}). Нажмите, чтобы рисовать свободно` : 'Нужны Width и Height в размерах товара'}>
          <button
            type="button"
            className={`crop-btn ${locked && lock ? 'is-on' : ''}`}
            aria-pressed={locked && !!lock}
            aria-label="Proportional frame"
            onClick={toggleLock}
            disabled={!lock}
          >
            <Icon name={locked && lock ? 'lock' : 'unlock'} size={15} />
            {lock ? <span className="crop-ratio">{lock.label}</span> : 'Free'}
          </button>
        </Tooltip>
        <span className="crop-sep" />
        <Tooltip text="Set arrows" hint={r ? 'Расставить стрелки по рамке и перейти в Measure' : 'Сначала нарисуйте рамку'}>
          <button type="button" className="crop-btn simple-apply" onClick={apply} disabled={!r}>
            <Icon name="frameDims" size={15} />
            Set arrows
          </button>
        </Tooltip>
        <span className="crop-sep" />
        <Tooltip text="Clear frame" hint="Удалить рамку">
          <button type="button" className="crop-btn crop-btn--icon crop-btn--danger" aria-label="Clear frame" disabled={!r} onClick={() => setRect(null)}>
            <Icon name="reset" size={15} />
          </button>
        </Tooltip>
      </div>
    </>
  );
}
