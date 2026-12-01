import { clampRect, rotatedFrame } from './cropMath.js';

/*
 * Разметка при повороте и отражении картинки: маска, Room, точка Position, кроп.
 * Картинка в кадре: p = C + R(rot) · S(fx, fy) · (q − центр картинки).
 * При смене rot / fx / fy точка разметки p переходит в p' = C' + A · (p − C), где
 *   A = R(rot') · S' · S · R(−rot)   (S обратна сама себе), C и C' — центры старого и нового кадра.
 * Так разметка остаётся на тех же пикселях продукта.
 *
 * Стрелки и кривые Measure сюда не входят — как раньше: при повороте только сдвигаются с кадром, при отражении не меняются.
 *   (Красная задаёт масштаб и может стоять как угодно, чёрные всё равно выравнивают руками — честный поворот им не помогает.)
 * Рамка кропа при повороте только сдвигается (повёрнутый прямоугольник — не прямоугольник), при отражении — отражается.
 *
 * Настройки (Lab):
 *   rotate: 'rotate' — при повороте разметка поворачивается вместе с продуктом; 'shift' — как раньше, только сдвиг с кадром;
 *   flip:   'mirror' — при отражении разметка отражается вместе с продуктом; 'off' — как раньше, не меняется.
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
  return { frame: fb, pt: (p) => ({ x: p.x + dx, y: p.y + dy }), vec: (v) => v, canvas: [1, 0, 0, 1, dx, dy] };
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

// пересчитать поля разметки (кроме тех, что уже есть в patch) при переходе from → to
function applyTransform(cur, patch, T, { crop, shift }) {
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
  // стрелки и кривые Measure — только сдвиг с кадром (shift передаётся лишь при повороте)
  if (shift && !('measures' in patch) && cur.measures?.length) {
    out.measures = cur.measures.map((m) => {
      const a = shift.pt({ x: m.x1, y: m.y1 });
      const b = shift.pt({ x: m.x2, y: m.y2 });
      return { ...m, x1: a.x, y1: a.y, x2: b.x, y2: b.y };
    });
  }
  if (shift && !('curves' in patch) && cur.curves?.length) out.curves = cur.curves.map((c) => ({ ...c, points: c.points.map(shift.pt) }));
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
 * opts: { rotate: 'rotate'|'shift', flip: 'mirror'|'off' }.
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
    const sh = shiftTransform(nat, from, to);
    const T = opts.rotate === 'shift' ? sh : frameTransform(nat, from, to);
    // кроп при повороте — только сдвиг (повёрнутый прямоугольник не прямоугольник); стрелки и кривые — тоже сдвиг
    const s = applyTransform(state, patch, T, { crop: false, shift: sh });
    Object.assign(out, s._out);
    if (!('crop' in patch) && cur.crop) {
      const c = cur.crop;
      const p = sh.pt({ x: c.x, y: c.y });
      out.crop = clampRect({ ...c, x: p.x, y: p.y }, sh.frame.w, sh.frame.h);
    }
    state = { ...s, crop: out.crop ?? s.crop, rot };
  }
  // 2) отражение (уже с новым углом)
  if (flipChanged && opts.flip === 'mirror') {
    const T = frameTransform(nat, { rot, fx: cur.fx, fy: cur.fy }, { rot, fx, fy });
    const s = applyTransform(state, patch, T, { crop: true, shift: null });
    Object.assign(out, s._out);
  }
  return { ...out, ...patch };
}
