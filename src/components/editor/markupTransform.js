import { clampRect, rotatedFrame } from './cropMath.js';

/*
 * Разметка (маска, стрелки, кривые, Room, точка Position, кроп) при повороте и отражении картинки.
 * Картинка в кадре: p = C + R(rot) · S(fx, fy) · (q − центр картинки).
 * При смене rot / fx / fy точка разметки p переходит в p' = C' + A · (p − C), где
 *   A = R(rot') · S' · S · R(−rot)   (S обратна сама себе), C и C' — центры старого и нового кадра.
 * Так разметка остаётся на тех же пикселях продукта.
 *
 * Настройки (Lab):
 *   rotate: 'rotate' — при повороте разметка поворачивается вместе с продуктом; 'shift' — как раньше, только сдвиг с кадром.
 *   arrows (при rotate = 'rotate') — как ведут себя стрелки, которые стояли строго по вертикали / горизонтали:
 *     'axis'   — середина поворачивается с продуктом, а стрелка остаётся по оси (ближайшей), длина та же;
 *     'snap'   — честный поворот, но если наклон от оси ≤ 10°, стрелка выпрямляется;
 *     'rotate' — честный поворот, стрелка наклоняется вместе с продуктом.
 *     Наклонные стрелки, поставленные вручную, всегда поворачиваются честно.
 *   flip: 'mirror' — при отражении разметка (и кроп) отражается вместе с продуктом; 'off' — как раньше, не меняется.
 *
 * Для стрелок храним служебные поля, чтобы плавный поворот (много маленьких шагов) не накапливал ошибку:
 *   _dir — точный угол стрелки после всех поворотов, _axis — стояла ли она по оси, когда её ставили,
 *   _sig — её концы после нашего пересчёта (если концы другие — стрелку правили руками, начинаем заново).
 */

const R = (deg) => {
  const r = (deg * Math.PI) / 180;
  return [Math.cos(r), -Math.sin(r), Math.sin(r), Math.cos(r)];
};
const S = (f) => [f.fx ? -1 : 1, 0, 0, f.fy ? -1 : 1];
const mul = (p, q) => [p[0] * q[0] + p[1] * q[2], p[0] * q[1] + p[1] * q[3], p[2] * q[0] + p[3] * q[2], p[2] * q[1] + p[3] * q[3]];

function frameTransform(nat, from, to) {
  const fa = rotatedFrame(nat.w, nat.h, from.rot);
  const fb = rotatedFrame(nat.w, nat.h, to.rot);
  const A = mul(mul(mul(R(to.rot), S(to)), S(from)), R(-from.rot));
  const cx = fa.w / 2, cy = fa.h / 2, cx2 = fb.w / 2, cy2 = fb.h / 2;
  return {
    A,
    frame: fb,
    pt: (p) => ({ x: cx2 + A[0] * (p.x - cx) + A[1] * (p.y - cy), y: cy2 + A[2] * (p.x - cx) + A[3] * (p.y - cy) }),
    vec: (v) => ({ x: A[0] * v.x + A[1] * v.y, y: A[2] * v.x + A[3] * v.y }),
    // то же в формате canvas transform(a, b, c, d, e, f): x' = a·x + c·y + e, y' = b·x + d·y + f
    canvas: [A[0], A[2], A[1], A[3], cx2 - A[0] * cx - A[1] * cy, cy2 - A[2] * cx - A[3] * cy],
  };
}

// только сдвиг с кадром (старое поведение поворота)
function shiftTransform(nat, from, to) {
  const fa = rotatedFrame(nat.w, nat.h, from.rot);
  const fb = rotatedFrame(nat.w, nat.h, to.rot);
  const dx = (fb.w - fa.w) / 2;
  const dy = (fb.h - fa.h) / 2;
  return { frame: fb, pt: (p) => ({ x: p.x + dx, y: p.y + dy }), vec: (v) => v, canvas: [1, 0, 0, 1, dx, dy], shiftOnly: true };
}

// произведение canvas-матриц: сначала m, потом t
const compose = (t, m) => [
  t[0] * m[0] + t[2] * m[1],
  t[1] * m[0] + t[3] * m[1],
  t[0] * m[2] + t[2] * m[3],
  t[1] * m[2] + t[3] * m[3],
  t[0] * m[4] + t[2] * m[5] + t[4],
  t[1] * m[4] + t[3] * m[5] + t[5],
];

const angOf = (x, y) => (Math.atan2(y, x) * 180) / Math.PI;
const snap90 = (a) => Math.round(a / 90) * 90;
const isAxis = (a) => Math.abs(a - snap90(a)) < 0.5;
const sigOf = (m) => `${m.x1},${m.y1},${m.x2},${m.y2}`;
const SNAP_DEG = 10;

function moveArrow(m, T, arrows) {
  const dx = m.x2 - m.x1;
  const dy = m.y2 - m.y1;
  const len = Math.hypot(dx, dy);
  const fresh = m._sig !== sigOf(m) || m._dir == null;
  const dir0 = fresh ? angOf(dx, dy) : m._dir;
  const axis = fresh ? isAxis(dir0) : m._axis;
  const mid = T.pt({ x: (m.x1 + m.x2) / 2, y: (m.y1 + m.y2) / 2 });
  const r0 = (dir0 * Math.PI) / 180;
  const v = T.vec({ x: Math.cos(r0), y: Math.sin(r0) });
  const dir1 = angOf(v.x, v.y);
  let shown = dir1;
  if (axis && !T.shiftOnly) {
    if (arrows === 'axis') shown = snap90(dir1);
    else if (arrows === 'snap' && Math.abs(dir1 - snap90(dir1)) <= SNAP_DEG) shown = snap90(dir1);
  }
  const r = (shown * Math.PI) / 180;
  const hx = (Math.cos(r) * len) / 2;
  const hy = (Math.sin(r) * len) / 2;
  const out = { ...m, x1: mid.x - hx, y1: mid.y - hy, x2: mid.x + hx, y2: mid.y + hy, _dir: dir1, _axis: axis };
  out._sig = sigOf(out);
  return out;
}

// пересчитать поля разметки (кроме тех, что уже есть в patch) при переходе from → to
function applyTransform(cur, patch, T, opts, { crop }) {
  const out = {};
  const pts = (list) => list.map(T.pt);
  if (crop && !('crop' in patch) && cur.crop) {
    const c = cur.crop;
    const corners = pts([
      { x: c.x, y: c.y },
      { x: c.x + c.w, y: c.y },
      { x: c.x, y: c.y + c.h },
      { x: c.x + c.w, y: c.y + c.h },
    ]);
    const xs = corners.map((p) => p.x);
    const ys = corners.map((p) => p.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    out.crop = clampRect({ x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }, T.frame.w, T.frame.h);
  }
  if (!('measures' in patch) && cur.measures?.length) out.measures = cur.measures.map((m) => moveArrow(m, T, opts.arrows));
  if (!('curves' in patch) && cur.curves?.length) out.curves = cur.curves.map((c) => ({ ...c, points: pts(c.points) }));
  if (!('room' in patch) && cur.room?.length) out.room = cur.room.map((r) => ({ ...r, pts: pts(r.pts) }));
  if (!('pos' in patch) && cur.pos) out.pos = T.pt(cur.pos);
  if (!('mask' in patch) && cur.mask?.length) {
    out.mask = cur.mask.map((s) => {
      if (!s.fill) return { ...s, points: pts(s.points) };
      const m = s.m ?? [1, 0, 0, 1, s.ox ?? 0, s.oy ?? 0];
      return { ...s, m: compose(T.canvas, m) };
    });
  }
  return { ...cur, ...out, _out: out };
}

/*
 * patch с rot / fx / fy → patch, дополненный пересчитанной разметкой.
 * opts: { rotate: 'rotate'|'shift', arrows: 'axis'|'snap'|'rotate', flip: 'mirror'|'off' }.
 */
export function transformMarkup(nat, cur, patch, opts) {
  if (!nat) return patch;
  const rot = 'rot' in patch ? patch.rot : cur.rot;
  const fx = 'fx' in patch ? patch.fx : cur.fx;
  const fy = 'fy' in patch ? patch.fy : cur.fy;
  const rotChanged = rot !== cur.rot;
  const flipChanged = !!fx !== !!cur.fx || !!fy !== !!cur.fy;
  if (!rotChanged && !flipChanged) return patch;

  let state = cur;
  const out = {};
  // 1) поворот (флаги отражения — прежние)
  if (rotChanged) {
    const from = { rot: cur.rot, fx: cur.fx, fy: cur.fy };
    const to = { rot, fx: cur.fx, fy: cur.fy };
    const T = opts.rotate === 'shift' ? shiftTransform(nat, from, to) : frameTransform(nat, from, to);
    // кроп при повороте — только сдвиг (повёрнутый прямоугольник не прямоугольник)
    const s = applyTransform(state, patch, T, opts, { crop: false });
    Object.assign(out, s._out);
    if (!('crop' in patch) && cur.crop) {
      const sh = shiftTransform(nat, from, to);
      const c = cur.crop;
      const p = sh.pt({ x: c.x, y: c.y });
      out.crop = clampRect({ ...c, x: p.x, y: p.y }, sh.frame.w, sh.frame.h);
    }
    state = { ...s, crop: out.crop ?? s.crop, rot };
  }
  // 2) отражение (уже с новым углом)
  if (flipChanged && opts.flip === 'mirror') {
    const T = frameTransform(nat, { rot, fx: cur.fx, fy: cur.fy }, { rot, fx, fy });
    const s = applyTransform(state, patch, T, opts, { crop: true });
    Object.assign(out, s._out);
  }
  return { ...out, ...patch };
}
