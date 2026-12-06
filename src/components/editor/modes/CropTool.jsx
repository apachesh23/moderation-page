import { useState } from 'react';
import { CropToolbar, normDeg } from '../CropToolbar.jsx';
import { EMPTY_TRANSFORM, autoCropRect, clampPoint, clampRect, drawRect, fitRatio, moveRect, resizeRect, snapEdges, snapMove } from '../cropMath.js';

/*
 * Режим Crop / Rotate.
 *   ЛКМ по пустому месту — нарисовать рамку; внутри рамки — двигать; хэндлы — менять размер.
 *   ПКМ (зажать и вести) — вращать картинку; с Shift — шагом 15°.
 *   Внизу — панель: Auto Crop, Crop Lock, отражения, повороты 90/180, угол, сброс.
 *   Рамка всегда внутри рабочей области (габарит повёрнутой картинки), в т.ч. с Crop Lock.
 *   Магнит: с Shift края рамки притягиваются к краям предмета (непустые пиксели), области и направляющим; без Shift — свободно.
 *   С Crop Lock магнит не работает (притяжение ломало бы пропорцию).
 *
 * Контракт инструмента режима (одинаковый для всех режимов, см. modes/index.js):
 *   ctx.view {z,x,y}; ctx.frame {w,h} — рабочая область (габарит повёрнутой картинки), координаты инструмента;
 *   ctx.img {w,h} — натуральный размер картинки; ctx.toImg(e) → точка в координатах frame;
 *   ctx.startDrag(onMove, onUp); ctx.edit / ctx.editRef / ctx.onEdit(patch) — данные текущей проекции;
 *   ctx.src, ctx.lock, ctx.notify, ctx.canvasRect().
 *   Инструмент рисует перехватчик мыши (tool-surface), слой в координатах frame (tool-stage) и свою панель.
 */
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export function CropTool({ ctx }) {
  const { view, frame, edit, onEdit, lock } = ctx;
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rotating, setRotating] = useState(false);
  const ratio = locked && lock ? lock.ratio : null;
  const W = frame.w;
  const H = frame.h;

  // линии магнита: края области + края предмета (габарит считает холст, ctx.bounds)
  const bounds = ctx.bounds;
  const [guides, setGuides] = useState([]);
  // + направляющие (ctx.guides): рамка липнет и к ним
  const targets = {
    xs: [0, W, ...(bounds ? [bounds.x, bounds.x + bounds.w] : []), ...(ctx.guides?.v ?? [])],
    ys: [0, H, ...(bounds ? [bounds.y, bounds.y + bounds.h] : []), ...(ctx.guides?.h ?? [])],
  };
  const snapOn = (ev) => !ratio && ev.shiftKey; // магнит — осознанно, с Shift (Alt — только вид)
  const tol = 8 / view.z; // 8 экранных px
  const endDrag = () => setGuides([]);

  const onMouseDown = (e) => {
    if (e.button === 2) return startRotate(e);
    if (e.button !== 0) return; // средняя кнопка — общий pan холста
    e.preventDefault();
    const p0 = clampPoint(ctx.toImg(e), W, H);
    const handle = e.target.dataset?.handle;
    const r0 = edit.crop;

    // применить магнит к рамке (edges — какие края двигаются; null — перемещение целиком)
    const withSnap = (ev, rect, edges) => {
      if (!snapOn(ev)) {
        setGuides([]);
        return rect;
      }
      const res = edges ? snapEdges(rect, edges, targets, tol) : snapMove(rect, targets, tol);
      setGuides(res.guides);
      return clampRect(res.rect, W, H);
    };

    if (handle && r0) {
      const edges = { l: handle.includes('w'), r: handle.includes('e'), t: handle.includes('n'), b: handle.includes('s') };
      ctx.startDrag((ev) => {
        const p = ctx.toImg(ev);
        onEdit({ crop: withSnap(ev, resizeRect(r0, handle, p.x - p0.x, p.y - p0.y, ratio, W, H), edges) });
      }, endDrag);
    } else if (r0 && e.target.closest('[data-crop-box]')) {
      ctx.startDrag((ev) => {
        const p = ctx.toImg(ev);
        onEdit({ crop: withSnap(ev, moveRect(r0, p.x - p0.x, p.y - p0.y, W, H), null) });
      }, endDrag);
    } else {
      ctx.startDrag(
        (ev) => {
          const p = clampPoint(ctx.toImg(ev), W, H);
          // двигается край со стороны курсора, начальная точка стоит на месте
          const edges = { l: p.x < p0.x, r: p.x >= p0.x, t: p.y < p0.y, b: p.y >= p0.y };
          onEdit({ crop: withSnap(ev, drawRect(p0, p, ratio, W, H), edges) });
        },
        () => {
          endDrag();
          // клик без протяжки не оставляет пустую рамку
          const c = ctx.editRef.current.crop;
          if (c && (c.w < 2 || c.h < 2)) onEdit({ crop: null });
        },
      );
    }
  };

  // вращение ПКМ вокруг центра картинки (центр области не двигается при повороте)
  const startRotate = (e) => {
    e.preventDefault();
    const r = ctx.canvasRect();
    const c = { x: r.left + view.x + (W * view.z) / 2, y: r.top + view.y + (H * view.z) / 2 };
    const a0 = Math.atan2(e.clientY - c.y, e.clientX - c.x);
    const rot0 = edit.rot;
    setRotating(true);
    ctx.startDrag(
      (ev) => {
        const a = Math.atan2(ev.clientY - c.y, ev.clientX - c.x);
        let rot = rot0 + ((a - a0) * 180) / Math.PI;
        if (ev.shiftKey) rot = Math.round(rot / 15) * 15;
        onEdit({ rot: normDeg(rot) });
      },
      () => setRotating(false),
    );
  };

  const autoCrop = async () => {
    if (!ctx.src) return;
    setBusy(true);
    try {
      const r = await autoCropRect(ctx.src, edit, frame);
      if (r) onEdit({ crop: ratio ? fitRatio(r, ratio, W, H) : r });
      ctx.notify?.(r ? 'Auto Crop: пустые края обрезаны' : 'Auto Crop: изображение пустое');
    } catch {
      ctx.notify?.('Auto Crop: не удалось прочитать изображение');
    } finally {
      setBusy(false);
    }
  };

  const toggleLock = () => {
    const next = !locked;
    setLocked(next);
    if (next && edit.crop) onEdit({ crop: fitRatio(edit.crop, lock.ratio, W, H) });
  };

  const c = edit.crop;
  const inv = 1 / view.z; // для элементов постоянного экранного размера

  return (
    <>
      <div
        className={`tool-surface tool-surface--crop ${rotating ? 'is-rotating' : ''}`}
        onMouseDown={onMouseDown}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="tool-stage" style={{ width: W, height: H, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`, '--iz': inv }}>
          {guides.map((g, i) =>
            'x' in g ? <span key={i} className="snap-guide snap-guide--v" style={{ left: g.x }} /> : <span key={i} className="snap-guide snap-guide--h" style={{ top: g.y }} />,
          )}
          {c && c.w > 0 && (
            <div className="crop-shade">
              <span style={{ left: c.x, top: c.y, width: c.w, height: c.h }} />
            </div>
          )}
          {c && c.w > 0 && (
            <div className="crop-box" data-crop-box style={{ left: c.x, top: c.y, width: c.w, height: c.h }}>
              <span className="crop-thirds" />
              {HANDLES.map((h) => (
                <span key={h} className={`crop-h crop-h--${h}`} data-handle={h} />
              ))}
              <span className="crop-size">
                {Math.round(c.w)} × {Math.round(c.h)}
              </span>
            </div>
          )}
        </div>
      </div>

      <CropToolbar
        edit={edit}
        onEdit={onEdit}
        onAutoCrop={autoCrop}
        autoBusy={busy}
        canAuto={!!ctx.src}
        lock={lock}
        locked={locked}
        onToggleLock={toggleLock}
        onReset={() => onEdit({ ...EMPTY_TRANSFORM })}
      />
    </>
  );
}
