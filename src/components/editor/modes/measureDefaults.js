// Общая логика расстановки стрелок по прямоугольнику продукта (Default Arrows в Measure и «Set arrows» в Simple).

let seq = 0;
export const newMeasureId = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`;

const num = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return n > 0 ? n : 0;
};

/*
 * r — прямоугольник разметки в координатах frame (длины стрелок); dims — размеры товара в cm; inv = 1 / zoom;
 * outer — реальный продукт (кроп / габарит), по умолчанию = r. Рамка Simple может быть меньше продукта.
 *   Чёрные H (слева) и W (снизу) — длиной по r, но снаружи продукта (outer ∪ r) с отступом 14 экранных px.
 *   Не налезают на продукт.
 *   Красная Scaling — по центру продукта вдоль большего размера (по значениям из товара; без значений — по пикселям).
 *   Если в товаре задан только один из размеров — ставится только он (+ красная по нему).
 * Возвращает { list, scaleH }.
 */
export function buildDefaultArrows(r, dims, inv, outer = r) {
  const gap = 14 * inv;
  const hv = num(dims?.height);
  const wv = num(dims?.width);
  const hasH = hv > 0 || !wv; // без размеров в товаре — ставим обе
  const hasW = wv > 0 || !hv;
  const list = [];
  const left = Math.min(r.x, outer.x) - gap; // левее и продукта, и рамки
  const below = Math.max(r.y + r.h, outer.y + outer.h) + gap; // ниже и продукта, и рамки
  if (hasH) list.push({ id: newMeasureId(), type: 'H', x1: left, y1: r.y, x2: left, y2: r.y + r.h });
  if (hasW) list.push({ id: newMeasureId(), type: 'W', x1: r.x, y1: below, x2: r.x + r.w, y2: below });
  const scaleH = hasH && hasW ? (hv && wv ? hv >= wv : r.h >= r.w) : hasH;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  list.push(
    scaleH
      ? { id: newMeasureId(), type: 'H', scaling: true, x1: cx, y1: r.y, x2: cx, y2: r.y + r.h }
      : { id: newMeasureId(), type: 'W', scaling: true, x1: r.x, y1: cy, x2: r.x + r.w, y2: cy },
  );
  return { list, scaleH };
}
