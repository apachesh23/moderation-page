/*
 * Заливка маски по клику (Mask → Fill и двойной клик кистью). Работает только с маской, картинку не анализирует.
 * Пиксели — пиксели frame (1 px картинки = 1 px маски).
 *
 * Draw:  заливается связная незакрашенная область вокруг точки клика; стены — уже закрашенное.
 *        Нарисовал контур кистью или полигоном, кликнул внутри — залилось внутри; кликнул снаружи — залилось всё вокруг.
 *        Результат расширяется на 1 px, чтобы на сглаженном крае контура не было просвета.
 * Erase: стирается связный кусок закраски, по которому кликнули.
 * Если кроп есть, заливка не выходит за его пределы (за кропом картинку и так не видно).
 *
 * Результат хранится как { mode, fill: true, m, spans: [y, x0, x1, ...] }:
 *   spans — строки пикселей [x0, x1) в координатах кадра на момент заливки;
 *   m — матрица canvas (a, b, c, d, e, f): при повороте / отражении картинки меняется только она (markupTransform.js).
 */

export const WALL = 128; // alpha маски, начиная с которой пиксель считается закрашенным (стеной)

// область, в которой работает заливка: кроп (если есть) или вся картинка; целые границы [x0, x1) × [y0, y1)
export function fillClip(crop, W, H) {
  if (!crop) return { x0: 0, y0: 0, x1: W, y1: H };
  return {
    x0: Math.max(0, Math.floor(crop.x)),
    y0: Math.max(0, Math.floor(crop.y)),
    x1: Math.min(W, Math.ceil(crop.x + crop.w)),
    y1: Math.min(H, Math.ceil(crop.y + crop.h)),
  };
}

// связная (4 соседа) область от seed по пикселям, где passable(i) = true
export function floodRegion(W, H, clip, seed, passable) {
  const region = new Uint8Array(W * H);
  const sx = Math.floor(seed.x);
  const sy = Math.floor(seed.y);
  if (sx < clip.x0 || sx >= clip.x1 || sy < clip.y0 || sy >= clip.y1) return null;
  const s = sy * W + sx;
  if (!passable(s)) return null;
  const stack = new Int32Array(W * H);
  let top = 0;
  stack[top++] = s;
  region[s] = 1;
  let count = 0;
  let touchesEdge = false;
  while (top) {
    const i = stack[--top];
    count++;
    const x = i % W;
    const y = (i - x) / W;
    if (x === clip.x0 || x === clip.x1 - 1 || y === clip.y0 || y === clip.y1 - 1) touchesEdge = true;
    if (x > clip.x0 && !region[i - 1] && passable(i - 1)) (region[i - 1] = 1), (stack[top++] = i - 1);
    if (x < clip.x1 - 1 && !region[i + 1] && passable(i + 1)) (region[i + 1] = 1), (stack[top++] = i + 1);
    if (y > clip.y0 && !region[i - W] && passable(i - W)) (region[i - W] = 1), (stack[top++] = i - W);
    if (y < clip.y1 - 1 && !region[i + W] && passable(i + W)) (region[i + W] = 1), (stack[top++] = i + W);
  }
  return { region, count, touchesEdge };
}

// расширить область на 1 px (8 соседей), не выходя за clip
export function dilate(region, W, H, clip) {
  const out = new Uint8Array(region);
  for (let y = clip.y0; y < clip.y1; y++) {
    for (let x = clip.x0; x < clip.x1; x++) {
      if (!region[y * W + x]) continue;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < clip.y0 || yy >= clip.y1) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx >= clip.x0 && xx < clip.x1) out[yy * W + xx] = 1;
        }
      }
    }
  }
  return out;
}

// область → строки [y, x0, x1, ...]
export function toSpans(region, W, clip) {
  const spans = [];
  for (let y = clip.y0; y < clip.y1; y++) {
    let x = clip.x0;
    while (x < clip.x1) {
      if (!region[y * W + x]) {
        x++;
        continue;
      }
      const x0 = x;
      while (x < clip.x1 && region[y * W + x]) x++;
      spans.push(y, x0, x);
    }
  }
  return spans;
}
