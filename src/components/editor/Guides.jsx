import { useState } from 'react';
import { Tooltip } from '../Tooltip.jsx';

/*
 * Направляющие, как в Photoshop.
 *   Вдоль верхнего и левого края холста — узкие «линейки» (полосы).
 *     Потянуть из верхней — горизонтальная направляющая, из левой — вертикальная.
 *   Направляющую можно перетащить. Чтобы удалить — утащить обратно на линейку или дважды кликнуть по ней.
 *   Квадрат в углу, где сходятся линейки, — клик удаляет все направляющие.
 *   Магнит (кнопка «Магнит»; зажатый Ctrl — наоборот): при перетаскивании липнет к краям продукта, кропа, картинки и к её центру.
 *   Пока тянешь, рядом с линией видна координата в px картинки.
 * Направляющие — подсказка для глаза, не данные товара: хранятся только в интерфейсе, свои у каждой картинки,
 * общие для всех режимов. Координаты — в px картинки (кадра), поэтому при зуме и pan линии едут вместе с картинкой.
 *   guides = { h: [y...], v: [x...] }; onChange(next).
 *   view — { z, x, y }; canvasRect() — прямоугольник холста; snaps = { xs: [...], ys: [...] } — линии магнита.
 */
const RULER = 14; // толщина линейки, экранные px
const SNAP_PX = 6;

export function Guides({ guides, onChange, view, canvasRect, snaps, snap: snapOn = false }) {
  const [drag, setDrag] = useState(null); // { axis: 'h'|'v', i, value, out }

  const toImg = (axis, e) => {
    const r = canvasRect();
    return axis === 'h' ? (e.clientY - r.top - view.y) / view.z : (e.clientX - r.left - view.x) / view.z;
  };
  const snap = (axis, v, e) => {
    if (snapOn === !!(e.ctrlKey || e.metaKey)) return v; // магнит: кнопка «Магнит» XOR Ctrl
    const list = axis === 'h' ? snaps.ys : snaps.xs;
    let best = v;
    let d = SNAP_PX / view.z;
    for (const t of list) {
      if (Math.abs(t - v) <= d) {
        d = Math.abs(t - v);
        best = t;
      }
    }
    return best;
  };
  // курсор над своей линейкой — направляющая будет удалена
  const overRuler = (axis, e) => {
    const r = canvasRect();
    return axis === 'h' ? e.clientY - r.top < RULER : e.clientX - r.left < RULER;
  };

  // i = -1 — новая направляющая (из линейки)
  const start = (axis, i) => (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    // двойной клик по направляющей — удалить (ловим по второму нажатию: dblclick не доходит, линия перерисовывается)
    if (i >= 0 && e.detail >= 2) {
      remove(axis, i);
      return;
    }
    const list = guides[axis];
    let moved = false;
    let cur = { axis, i, value: i >= 0 ? list[i] : toImg(axis, e), out: i < 0 };
    setDrag(cur);
    const move = (ev) => {
      moved = true;
      cur = { ...cur, value: snap(axis, toImg(axis, ev), ev), out: overRuler(axis, ev) };
      setDrag(cur);
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      setDrag(null);
      if (i >= 0 && !moved) return; // просто клик — ничего не меняем
      const next = { ...guides, [axis]: [...list] };
      if (cur.i >= 0) next[axis].splice(cur.i, 1);
      if (!cur.out) next[axis].push(Math.round(cur.value * 10) / 10);
      onChange(next);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };
  const remove = (axis, i) => onChange({ ...guides, [axis]: guides[axis].filter((_, k) => k !== i) });

  // линии к показу: во время перетаскивания — её текущее положение вместо сохранённого
  const lines = (axis) => {
    const list = guides[axis].map((value, i) => ({ value, i }));
    if (!drag || drag.axis !== axis) return list;
    const rest = list.filter((g) => g.i !== drag.i);
    return [...rest, { value: drag.value, i: drag.i, active: true, out: drag.out }];
  };
  const pos = (axis, v) => (axis === 'h' ? view.y + v * view.z : view.x + v * view.z);

  return (
    <>
      {/* линейки: тянуть отсюда */}
      <div className="gd-ruler gd-ruler--h" onMouseDown={start('h', -1)} aria-hidden="true" />
      <div className="gd-ruler gd-ruler--v" onMouseDown={start('v', -1)} aria-hidden="true" />
      {/* угол, где сходятся линейки: очистить все направляющие */}
      <Tooltip text="Очистить направляющие" hint={guides.h.length + guides.v.length ? `Удалить все (${guides.h.length + guides.v.length})` : 'Направляющих нет'} placement="bottom">
        <button
          type="button"
          className="gd-corner"
          aria-label="Clear all guides"
          disabled={!guides.h.length && !guides.v.length}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => onChange({ h: [], v: [] })}
        />
      </Tooltip>

      {['h', 'v'].map((axis) =>
        lines(axis).map((g) => (
          <div
            key={`${axis}${g.i}${g.active ? 'a' : ''}`}
            className={`gd-line gd-line--${axis} ${g.active ? 'is-active' : ''} ${g.out ? 'is-out' : ''}`}
            style={axis === 'h' ? { top: pos('h', g.value) } : { left: pos('v', g.value) }}
            onMouseDown={g.active ? undefined : start(axis, g.i)}
          >
            {g.active && <span className="gd-val">{g.out ? 'Удалить' : `${axis === 'h' ? 'Y' : 'X'} ${Math.round(g.value)}`}</span>}
          </div>
        )),
      )}
    </>
  );
}
