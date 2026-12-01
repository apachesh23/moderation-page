// Геометрия кропа и поворота.
// Рабочая область (frame) = габаритный прямоугольник повёрнутой картинки; картинка в её центре.
// Рамка кропа хранится в координатах frame (px картинки) и никогда не выходит за его пределы.
// ratio — пропорция ширина/высота при включённом Crop Lock (иначе null).

// данные проекции: кроп/поворот/отражения (Crop), стрелки размеров (Measure); дальше — маска, позиция
export const EMPTY_EDIT = { crop: null, rot: 0, fx: false, fy: false, measures: [], simple: null, curves: [], mask: [], pos: null, room: [] };
export const EMPTY_TRANSFORM = { crop: null, rot: 0, fx: false, fy: false };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const clampPoint = (p, W, H) => ({ x: clamp(p.x, 0, W), y: clamp(p.y, 0, H) });

// габарит картинки w×h, повёрнутой на deg
export function rotatedFrame(w, h, deg) {
  const a = (deg * Math.PI) / 180;
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  return { w: w * c + h * s, h: w * s + h * c };
}

// вписать рамку в область без сохранения пропорции
export function clampRect(r, W, H) {
  const w = Math.min(r.w, W);
  const h = Math.min(r.h, H);
  return { x: clamp(r.x, 0, W - w), y: clamp(r.y, 0, H - h), w, h };
}

// новая рамка от точки p0 до p (p0, p уже внутри области)
export function drawRect(p0, p, ratio, W, H) {
  const dx = p.x - p0.x;
  const dy = p.y - p0.y;
  let w = Math.abs(dx);
  let h = Math.abs(dy);
  if (ratio) {
    if (h * ratio > w) w = h * ratio;
    // не дальше края области в направлении протяжки
    const maxW = dx < 0 ? p0.x : W - p0.x;
    const maxH = dy < 0 ? p0.y : H - p0.y;
    w = Math.min(w, maxW, maxH * ratio);
    h = w / ratio;
  }
  return { x: dx < 0 ? p0.x - w : p0.x, y: dy < 0 ? p0.y - h : p0.y, w, h };
}

// перемещение рамки целиком, не выходя за область
export function moveRect(r0, dx, dy, W, H) {
  return { ...r0, x: clamp(r0.x + dx, 0, Math.max(0, W - r0.w)), y: clamp(r0.y + dy, 0, Math.max(0, H - r0.h)) };
}

// тянем за хэндл: n, s, e, w или угол (nw, ne, sw, se)
export function resizeRect(r0, handle, dx, dy, ratio, W, H) {
  const right = r0.x + r0.w;
  const bottom = r0.y + r0.h;
  let L = r0.x, T = r0.y, R = right, B = bottom;
  if (handle.includes('w')) L = clamp(r0.x + dx, 0, W);
  if (handle.includes('e')) R = clamp(right + dx, 0, W);
  if (handle.includes('n')) T = clamp(r0.y + dy, 0, H);
  if (handle.includes('s')) B = clamp(bottom + dy, 0, H);

  if (!ratio) return { x: Math.min(L, R), y: Math.min(T, B), w: Math.abs(R - L), h: Math.abs(B - T) };

  let w = Math.abs(R - L);
  let h = Math.abs(B - T);
  let maxW, maxH;
  if (handle.length === 2) {
    // угол: противоположный угол стоит на месте
    if (w / ratio > h) h = w / ratio;
    else w = h * ratio;
    maxW = handle.includes('w') ? right : W - r0.x;
    maxH = handle.includes('n') ? bottom : H - r0.y;
  } else if (handle === 'e' || handle === 'w') {
    h = w / ratio;
    const cy = r0.y + r0.h / 2;
    maxW = handle === 'w' ? right : W - r0.x;
    maxH = 2 * Math.min(cy, H - cy);
  } else {
    w = h * ratio;
    const cx = r0.x + r0.w / 2;
    maxH = handle === 'n' ? bottom : H - r0.y;
    maxW = 2 * Math.min(cx, W - cx);
  }
  // пропорция сохраняется: уменьшаем целиком, пока не влезет
  const k = Math.min(1, maxW / w || 1, maxH / h || 1);
  w *= k;
  h *= k;

  let x, y;
  if (handle.length === 2) {
    x = handle.includes('w') ? right - w : r0.x;
    y = handle.includes('n') ? bottom - h : r0.y;
  } else if (handle === 'e' || handle === 'w') {
    x = handle === 'w' ? right - w : r0.x;
    y = r0.y + r0.h / 2 - h / 2;
  } else {
    y = handle === 'n' ? bottom - h : r0.y;
    x = r0.x + r0.w / 2 - w / 2;
  }
  return { x, y, w, h };
}

// подогнать существующую рамку под пропорцию (центр на месте, внутри области)
export function fitRatio(r, ratio, W, H) {
  if (!r || !ratio) return r;
  let { w, h } = r;
  if (w / h > ratio) w = h * ratio;
  else h = w / ratio;
  const k = Math.min(1, W / w, H / h);
  w *= k;
  h *= k;
  return clampRect({ x: r.x + r.w / 2 - w / 2, y: r.y + r.h / 2 - h / 2, w, h }, W, H);
}

/*
 * Auto Crop: рамка по непустым пикселям в координатах frame — картинка рисуется так же, как на холсте
 * (повёрнутой и отражённой), и ищется габарит именно видимого предмета.
 * Пустой пиксель — прозрачный (PNG) или почти белый (фон JPEG).
 * Считается на уменьшенной копии (до 900px по большей стороне frame) и пересчитывается обратно.
 */
export function autoCropRect(src, edit, frame) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 900 / Math.max(frame.w, frame.h));
      const cw = Math.max(1, Math.round(frame.w * k));
      const ch = Math.max(1, Math.round(frame.h * k));
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.translate(cw / 2, ch / 2);
      ctx.rotate((edit.rot * Math.PI) / 180);
      ctx.scale(edit.fx ? -1 : 1, edit.fy ? -1 : 1);
      const iw = img.naturalWidth * k;
      const ih = img.naturalHeight * k;
      ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
      const { data } = ctx.getImageData(0, 0, cw, ch);
      let minX = cw, minY = ch, maxX = -1, maxY = -1;
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          const i = (y * cw + x) * 4;
          const empty = data[i + 3] <= 10 || (data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245);
          if (!empty) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < 0) return resolve(null);
      resolve(clampRect({ x: minX / k, y: minY / k, w: (maxX - minX + 1) / k, h: (maxY - minY + 1) / k }, frame.w, frame.h));
    };
    img.onerror = reject;
    img.src = src;
  });
}

/*
 * Магнит рамки: края рамки притягиваются к целевым линиям (края предмета и края области), если ближе tol.
 * targets: { xs: [...], ys: [...] } в координатах frame. Возвращает рамку и найденные направляющие.
 */
function nearest(v, list, tol) {
  let best = null;
  for (const t of list) if (Math.abs(t - v) <= tol && (best === null || Math.abs(t - v) < Math.abs(best - v))) best = t;
  return best;
}

// двигаются только указанные края: { l, r, t, b }
export function snapEdges(r, edges, targets, tol) {
  let L = r.x, R = r.x + r.w, T = r.y, B = r.y + r.h;
  const guides = [];
  const snap = (v, list, axis) => {
    const s = nearest(v, list, tol);
    if (s === null) return v;
    guides.push({ [axis]: s });
    return s;
  };
  if (edges.l) L = snap(L, targets.xs, 'x');
  if (edges.r) R = snap(R, targets.xs, 'x');
  if (edges.t) T = snap(T, targets.ys, 'y');
  if (edges.b) B = snap(B, targets.ys, 'y');
  return { rect: { x: Math.min(L, R), y: Math.min(T, B), w: Math.abs(R - L), h: Math.abs(B - T) }, guides };
}

// перемещение: рамка сдвигается целиком к ближайшей линии по каждой оси (левым/правым, верхним/нижним краем)
export function snapMove(r, targets, tol) {
  const guides = [];
  const axis = (a, size, list, key) => {
    const s1 = nearest(a, list, tol);
    const s2 = nearest(a + size, list, tol);
    const d1 = s1 === null ? Infinity : Math.abs(s1 - a);
    const d2 = s2 === null ? Infinity : Math.abs(s2 - (a + size));
    if (d1 === Infinity && d2 === Infinity) return a;
    if (d1 <= d2) {
      guides.push({ [key]: s1 });
      return s1;
    }
    guides.push({ [key]: s2 });
    return s2 - size;
  };
  return { rect: { ...r, x: axis(r.x, r.w, targets.xs, 'x'), y: axis(r.y, r.h, targets.ys, 'y') }, guides };
}

/*
 * Маска прозрачности (вид «Mask» на холсте) — альфа-канал картинки как есть:
 * непрозрачное — белое, прозрачное — чёрное, полупрозрачное — серое.
 * Цвет пикселей не учитывается: видно ровно то, что вырезано, — дыры, ореолы, полупрозрачный фон.
 * Результат — object URL того же размера, что и картинка (поворот/отражение/кроп применяет холст).
 */
const maskCache = new Map();
export function buildMaskUrl(src) {
  if (maskCache.has(src)) return maskCache.get(src);
  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const im = ctx.getImageData(0, 0, w, h);
      const d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = d[i + 3];
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
        d[i + 3] = 255;
      }
      ctx.putImageData(im, 0, 0);
      canvas.toBlob((b) => (b ? resolve(URL.createObjectURL(b)) : reject(new Error('mask'))), 'image/png');
    };
    img.onerror = reject;
    img.src = src;
  });
  maskCache.set(src, p);
  p.catch(() => maskCache.delete(src));
  return p;
}

/*
 * Прозрачность картинки в координатах кадра (с поворотом и отражением), 1 px картинки = 1 элемент массива.
 * Кэш по картинке и трансформации. Нужна Room (поиск первого непрозрачного пикселя под стрелкой Size 0).
 */
const frameAlphaCache = new Map();
export function frameAlpha(src, edit, frame) {
  const W = Math.round(frame.w);
  const H = Math.round(frame.h);
  const key = `${src}|${edit.rot}|${edit.fx ? 1 : 0}|${edit.fy ? 1 : 0}`;
  if (frameAlphaCache.has(key)) return frameAlphaCache.get(key);
  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.translate(W / 2, H / 2);
      g.rotate((edit.rot * Math.PI) / 180);
      g.scale(edit.fx ? -1 : 1, edit.fy ? -1 : 1);
      g.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      const { data } = g.getImageData(0, 0, W, H);
      const a = new Uint8Array(W * H);
      for (let i = 0; i < a.length; i++) a[i] = data[i * 4 + 3];
      resolve({ a, W, H });
    };
    img.onerror = reject;
    img.src = src;
  });
  frameAlphaCache.set(key, p);
  p.catch(() => frameAlphaCache.delete(key));
  if (frameAlphaCache.size > 6) frameAlphaCache.delete(frameAlphaCache.keys().next().value);
  return p;
}

/*
 * От точки (x, y0) вниз до первого непрозрачного пикселя продукта (alpha ≥ 128) в полосе x ± band
 * (полоса — чтобы не проскочить в щель между звеньями цепочки). Если стартовая точка уже на продукте —
 * сначала выходим из него. Не нашли до yMax — возвращаем yMax.
 */
export function firstOpaqueBelow({ a, W, H }, x, y0, yMax, band = 2) {
  const cx = Math.round(x);
  const x0 = Math.max(0, cx - band);
  const x1 = Math.min(W - 1, cx + band);
  const end = Math.min(H - 1, Math.round(yMax));
  const hit = (y) => {
    for (let xx = x0; xx <= x1; xx++) if (a[y * W + xx] >= 128) return true;
    return false;
  };
  let y = Math.max(0, Math.round(y0) + 1);
  while (y <= end && hit(y)) y++; // стартовали на продукте — выходим из него
  for (; y <= end; y++) if (hit(y)) return y;
  return yMax;
}
