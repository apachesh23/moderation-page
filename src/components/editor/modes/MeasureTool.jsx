import { useCallback, useEffect, useState } from 'react';
import { Tooltip } from '../../Tooltip.jsx';
import { Icon } from '../../Icon.jsx';
import { MeasureMenu } from './MeasureMenu.jsx';
import { CurveMenu } from './CurveMenu.jsx';
import { buildDefaultArrows, newMeasureId } from './measureDefaults.js';
import { fmtUnit, loadUnit } from './measureUnits.js';

/*
 * Режим Measure: стрелки размеров.
 *   ЛКМ по пустому месту и тянуть — нарисовать стрелку. Рисуется свободно, под любым углом;
 *     тип определяется по направлению: почти вертикально → H (Height), почти горизонтально → W (Width),
 *     по диагонали → D (Depth).
 *   Если чёрная стрелка этого типа уже есть, новая в том же направлении создаётся как Custom Size (Size: 0).
 *   Shift — направление строго по ближайшей оси с шагом 45° (горизонталь / вертикаль / диагональ), независимо от типа.
 *   Без Shift — мягкий магнит: если конец отходит от ровной оси не больше 4 экранных px (и угол < 3°), стрелка выравнивается.
 *   Активная стрелка — под курсором (наведение, без клика): у неё видны хэндлы концов.
 *     Тянуть активную — двигать (с Shift — только по горизонтали или вертикали); тянуть её конец — менять длину/угол (с Shift — по оси её типа).
 *     Delete / Backspace — удалить активную.
 *   Пока тянешь стрелку / её конец / рисуешь новую — от засечек на концах идут выносные линии через весь холст.
 *   Рисовать можно и вокруг продукта: зона = картинка (или рамка кропа) + поле ~1/3 большей стороны —
 *   для декоративных стрелок сбоку. Граница зоны видна пунктиром, пока рисуешь или тянешь.
 *   Концы липнут к краям предмета/кропа/картинки: у H — по вертикали, у W — по горизонтали (Alt — без магнита).
 *   ПКМ по пустому месту и вести — нарисовать кривую (красная линия). Отпустили — меню: чему равна длина линии
 *     (Width / Height / Depth / Curve Length, по умолчанию Curve Length = колонка Length) и значение.
 *     Save (как в старом админе): значение стрелки = значение / π (диаметр круга с такой длиной окружности),
 *     форма кривой на значение не влияет. Красная стрелка Height ставится между двумя самыми удалёнными
 *     точками линии, под любым углом (Height даже если не вертикальная); значение — в размер Height товара.
 *     Кривая остаётся на сцене (edit.curves) — удаляется чипом C или Remove all.
 *   ПКМ по стрелке — меню: тип (W/H/D/Fixed/Custom Size/Position/AR Position), Scaling measure
 *     (красная, одна на сцене), значение (это размер товара из блока размеров — правка меняет таблицу),
 *     Duplicate / Scale line / Remove.
 *   Ctrl + тянуть стрелку — тянется её копия (оригинал остаётся на месте); Ctrl можно нажать и во время
 *   перетаскивания — решает Ctrl в момент отпускания. Копия красной — чёрная.
 *     Scale line — пересчитать длину стрелки по красной: px на 1 cm = длина красной / её значение;
 *     длина = значение стрелки × px на 1 cm (направление и центр сохраняются).
 *   Внизу панель: Default Arrows (стрелки по габаритам продукта),
 *     чипы удаления (новые — слева), Remove all.
 *   Внизу (когда есть стрелки): удалить все стрелки одного типа [H] [W] [D] или Remove all.
 * Стрелки хранятся в edit.measures (координаты frame) — у каждой проекции свои.
 * Контракт ctx — см. CropTool.jsx.
 */

// kind: dim — размер из блока размеров товара; size0 — всегда «Size: 0»; text — только подпись
export const MEASURE_TYPES = {
  W: { label: 'Width', code: 'W', kind: 'dim', dim: 'width' },
  H: { label: 'Height', code: 'H', kind: 'dim', dim: 'height' },
  D: { label: 'Depth', code: 'D', kind: 'dim', dim: 'depth' },
  F: { label: 'Fixed Size', code: 'F', kind: 'dim', dim: 'fixed' },
  S: { label: 'Custom Size', code: 'S', kind: 'size0' },
  P: { label: 'Position', code: 'P', kind: 'text' },
  A: { label: 'AR Position', code: 'AR', kind: 'text' },
};
const ORDER = ['W', 'H', 'D', 'F', 'S', 'P', 'A'];
const AUTO_TYPES = ['W', 'H', 'D']; // типы, которые определяются по направлению
const ZONE_MARGIN = 0.35; // поле вокруг картинки/кропа, доля от большей стороны
const HIT_PX = 8; // радиус попадания курсором, экранные px

// тип по направлению
function classify(dx, dy) {
  const a = (Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI;
  return a < 22.5 ? 'W' : a > 67.5 ? 'H' : 'D';
}

// расстояние от точки до отрезка
function distToSegment(p, m) {
  const dx = m.x2 - m.x1;
  const dy = m.y2 - m.y1;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - m.x1) * dx + (p.y - m.y1) * dy) / len2));
  return Math.hypot(p.x - (m.x1 + t * dx), p.y - (m.y1 + t * dy));
}

const newId = newMeasureId;

// две самые удалённые друг от друга точки (на длинной линии — по прореженной выборке, до ~400 точек)
function farthestPair(pts) {
  const step = Math.max(1, Math.ceil(pts.length / 400));
  const sample = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
  let best = [sample[0], sample[sample.length - 1]];
  let bestD = -1;
  for (let i = 0; i < sample.length; i++) {
    for (let j = i + 1; j < sample.length; j++) {
      const d = (sample[i].x - sample[j].x) ** 2 + (sample[i].y - sample[j].y) ** 2;
      if (d > bestD) {
        bestD = d;
        best = [sample[i], sample[j]];
      }
    }
  }
  return best;
}

// длина ломаной (px картинки)
function pathLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return len;
}

function Arrow({ m, inv, active, preview, handles = active, ext = false }) {
  const dx = m.x2 - m.x1;
  const dy = m.y2 - m.y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len; // вдоль
  const nx = -uy, ny = ux; // поперёк
  const L = 10 * inv, hw = 4 * inv, tick = 7 * inv;
  const head = (px, py, sx) =>
    `${px},${py} ${px - sx * ux * L + nx * hw},${py - sx * uy * L + ny * hw} ${px - sx * ux * L - nx * hw},${py - sx * uy * L - ny * hw}`;
  return (
    <g className={`ms-arrow ${active ? 'is-active' : ''} ${preview ? 'is-preview' : ''} ${m.scaling ? 'is-scaling' : ''}`}>
      {/* выносные линии от засечек на концах (поперёк стрелки) — видно уровень концов относительно продукта */}
      {ext &&
        [1, 2].map((end) => {
          const px = m[`x${end}`];
          const py = m[`y${end}`];
          const far = 100000 * inv;
          return (
            <line
              key={`ext${end}`}
              className="ms-ext"
              x1={px - nx * far}
              y1={py - ny * far}
              x2={px + nx * far}
              y2={py + ny * far}
              strokeWidth={inv}
              strokeDasharray={`${4 * inv} ${4 * inv}`}
            />
          );
        })}
      <line className="ms-line" x1={m.x1} y1={m.y1} x2={m.x2} y2={m.y2} strokeWidth={(active ? 2 : 1.5) * inv} strokeDasharray={preview ? `${5 * inv} ${4 * inv}` : undefined} />
      <line className="ms-line" x1={m.x1 - nx * tick} y1={m.y1 - ny * tick} x2={m.x1 + nx * tick} y2={m.y1 + ny * tick} strokeWidth={1.5 * inv} />
      <line className="ms-line" x1={m.x2 - nx * tick} y1={m.y2 - ny * tick} x2={m.x2 + nx * tick} y2={m.y2 + ny * tick} strokeWidth={1.5 * inv} />
      <polygon className="ms-head" points={head(m.x2, m.y2, 1)} />
      <polygon className="ms-head" points={head(m.x1, m.y1, -1)} />
      {handles &&
        [1, 2].map((end) => (
          <rect
            key={end}
            className="ms-handle"
            x={m[`x${end}`] - 5 * inv}
            y={m[`y${end}`] - 5 * inv}
            width={10 * inv}
            height={10 * inv}
            rx={2 * inv}
            strokeWidth={1.5 * inv}
          />
        ))}
    </g>
  );
}

/*
 * Стрелки и кривые только для просмотра (без хэндлов и событий) — для других режимов (Mask: Show Measures).
 * Рисуется внутри tool-stage (координаты frame, --iz задан).
 */
export function MeasuresView({ measures = [], curves = [], inv, frame, dims }) {
  const unit = loadUnit();
  const label = (m) => {
    const t = MEASURE_TYPES[m.type];
    if (t.kind === 'size0') return <>Size: 0</>;
    if (t.kind === 'text') return <>{t.label}</>;
    const v = fmtUnit(dims?.[t.dim] ?? '', unit);
    return (
      <>
        <b>{t.code}</b> {v ? `${v} ${unit}` : '—'}
      </>
    );
  };
  return (
    <>
      <svg className="ms-svg" width={frame.w} height={frame.h} viewBox={`0 0 ${frame.w} ${frame.h}`} aria-hidden="true">
        {curves.map((c) => (
          <polyline key={c.id} className="ms-curve" points={c.points.map((p) => `${p.x},${p.y}`).join(' ')} strokeWidth={2.5 * inv} />
        ))}
        {measures.map((m) => (
          <Arrow key={m.id} m={m} inv={inv} active={false} />
        ))}
      </svg>
      {measures.map((m) => (
        <span key={m.id} className={`ms-label ${m.scaling ? 'is-scaling' : ''}`} style={{ left: (m.x1 + m.x2) / 2, top: (m.y1 + m.y2) / 2 }}>
          {label(m)}
        </span>
      ))}
    </>
  );
}

export function MeasureTool({ ctx }) {
  const { view, frame, edit, onEdit, dims, bounds, onDimChange } = ctx;
  const [hover, setHover] = useState(null); // { id, end: 1|2|null } — активная стрелка под курсором
  const [draft, setDraft] = useState(null);
  const [guides, setGuides] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [axes, setAxes] = useState(null); // оси через исходный центр стрелки при Shift-перемещении
  const measures = edit.measures ?? [];
  const W = frame.w;
  const H = frame.h;
  const inv = 1 / view.z;
  const tol = 8 * inv;

  // зона рисования: картинка (или рамка кропа) + поле вокруг для декоративных стрелок
  const base = edit.crop ?? { x: 0, y: 0, w: W, h: H };
  const M = Math.max(base.w, base.h) * ZONE_MARGIN;
  const zone = { x: base.x - M, y: base.y - M, w: base.w + 2 * M, h: base.h + 2 * M };
  const inZone = (p) => ({ x: Math.min(zone.x + zone.w, Math.max(zone.x, p.x)), y: Math.min(zone.y + zone.h, Math.max(zone.y, p.y)) });

  const setMeasures = (list) => onEdit({ measures: list });
  const [menu, setMenu] = useState(null); // { id, x, y } — меню настроек стрелки (ПКМ)
  const [curve, setCurve] = useState(null); // { points: [{x,y}], menu: {x,y,cw,ch} | null } — кривая на ПКМ
  const cancelCurve = useCallback(() => setCurve(null), []);
  const unit = loadUnit(); // подписи — в cm (переключатель CM / IN убран)
  const closeMenu = useCallback(() => setMenu(null), []);
  const dimValue = (type) => {
    const t = MEASURE_TYPES[type];
    const v = t.dim && Number(String(dims?.[t.dim] ?? '').replace(',', '.'));
    return v > 0 ? dims[t.dim] : null;
  };
  // подпись на стрелке
  const labelOf = (m) => {
    const t = MEASURE_TYPES[m.type];
    if (t.kind === 'size0') return <>Size: 0</>;
    if (t.kind === 'text') return <>{t.label}</>;
    const v = fmtUnit(dimValue(m.type) ?? '', unit);
    return (
      <>
        <b>{t.code}</b> {v ? `${v} ${unit}` : '—'}
      </>
    );
  };
  const updateArrow = (id, patch) => setMeasures(ctx.editRef.current.measures.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  // Scaling measure — только одна на сцене: включение снимает флаг с остальных
  const setScaling = (id, on) =>
    setMeasures(ctx.editRef.current.measures.map((m) => (m.id === id ? { ...m, scaling: on } : on ? { ...m, scaling: false } : m)));
  const numVal = (m) => {
    const v = Number(String(dimValue(m.type) ?? '').replace(',', '.'));
    return v > 0 ? v : null;
  };
  // можно ли пересчитать стрелку по красной (и почему нет)
  const scaleState = (m) => {
    const red = measures.find((x) => x.scaling);
    if (!red) return { ok: false, reason: 'Нет Scaling measure на сцене' };
    if (red.id === m.id) return { ok: false, reason: 'Это и есть Scaling measure' };
    if (MEASURE_TYPES[m.type].kind !== 'dim') return { ok: false, reason: 'У этого типа нет размера' };
    if (!numVal(m)) return { ok: false, reason: 'У стрелки нет значения' };
    if (!numVal(red)) return { ok: false, reason: 'У Scaling measure нет значения' };
    return { ok: true, red };
  };
  const scaleLine = (id) => {
    const m0 = ctx.editRef.current.measures.find((m) => m.id === id);
    const st = scaleState(m0);
    if (!st.ok) return;
    const red = st.red;
    const pxPerCm = Math.hypot(red.x2 - red.x1, red.y2 - red.y1) / numVal(red);
    const len = numVal(m0) * pxPerCm;
    const dx = m0.x2 - m0.x1;
    const dy = m0.y2 - m0.y1;
    const cur = Math.hypot(dx, dy) || 1;
    const ux = dx / cur;
    const uy = dy / cur;
    const cx = (m0.x1 + m0.x2) / 2;
    const cy = (m0.y1 + m0.y2) / 2;
    updateArrow(id, { x1: cx - (ux * len) / 2, y1: cy - (uy * len) / 2, x2: cx + (ux * len) / 2, y2: cy + (uy * len) / 2 });
    ctx.notify?.(`${MEASURE_TYPES[m0.type].label}: длина пересчитана по Scaling measure`);
    setMenu(null);
  };

  // Default Arrows: H и W по габаритам продукта (рамка кропа или габарит предмета).
  // Чёрные — снаружи продукта с отступом (H слева, W снизу), красная — по центру вдоль большего размера.
  const defaultArrows = () => {
    const r = edit.crop ?? bounds ?? { x: 0, y: 0, w: W, h: H };
    const { list, scaleH } = buildDefaultArrows(r, dims, inv);
    setMeasures(list);
    setMenu(null);
    setHover(null);
    ctx.notify?.(`Default arrows: ${list.length} · scaling по ${scaleH ? 'Height' : 'Width'}`);
  };

  // поменять красную Scaling: по ширине ↔ по высоте. Старая удаляется, новая — по центру продукта вдоль другой стороны
  // (рамка кропа или габарит предмета, как у Default Arrows)
  const scaling = measures.find((m) => m.scaling);
  const scalingIsW = scaling ? Math.abs(scaling.x2 - scaling.x1) >= Math.abs(scaling.y2 - scaling.y1) : false;
  const swapScaling = () => {
    const cur = (ctx.editRef.current.measures ?? []).find((m) => m.scaling);
    if (!cur) return;
    const toH = Math.abs(cur.x2 - cur.x1) >= Math.abs(cur.y2 - cur.y1);
    const r = ctx.editRef.current.crop ?? bounds ?? { x: 0, y: 0, w: W, h: H };
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const next = toH
      ? { id: newMeasureId(), type: 'H', scaling: true, x1: cx, y1: r.y, x2: cx, y2: r.y + r.h }
      : { id: newMeasureId(), type: 'W', scaling: true, x1: r.x, y1: cy, x2: r.x + r.w, y2: cy };
    setMeasures([...(ctx.editRef.current.measures ?? []).filter((m) => !m.scaling), next]);
    setMenu(null);
    setHover(null);
    const dim = toH ? 'height' : 'width';
    const has = Number(String(dims?.[dim] ?? '').replace(',', '.')) > 0;
    ctx.notify?.(`Scaling: по ${toH ? 'Height' : 'Width'}${has ? '' : ` · в размерах товара нет ${toH ? 'Height' : 'Width'}`}`);
  };

  const duplicate = (id, asScaling = false) => {
    const m0 = ctx.editRef.current.measures.find((m) => m.id === id);
    // копия — параллельно оригиналу, сбоку: у вертикальной — слева, у горизонтальной — снизу,
    // у диагональной — по перпендикуляру в сторону низа/лева
    const dx = m0.x2 - m0.x1;
    const dy = m0.y2 - m0.y1;
    const len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len;
    let ny = dx / len;
    if (Math.abs(dy) > Math.abs(dx)) {
      if (nx > 0) (nx = -nx), (ny = -ny); // вертикальная → влево
    } else if (ny < 0) (nx = -nx), (ny = -ny); // горизонтальная и диагональная → вниз
    const off = 32 * inv;
    const ox = nx * off;
    const oy = ny * off;
    const copy = { ...m0, id: newId(), x1: m0.x1 + ox, y1: m0.y1 + oy, x2: m0.x2 + ox, y2: m0.y2 + oy, scaling: asScaling };
    const list = ctx.editRef.current.measures.map((m) => (asScaling ? { ...m, scaling: false } : m));
    setMeasures([...list, copy]);
    // меню остаётся открытым на оригинале (он и остаётся выделенным) — можно дублировать дальше или менять настройки
  };

  // какая стрелка (и какой её конец) под курсором
  const hitTest = (p) => {
    const r = HIT_PX * inv;
    let best = null;
    for (const m of measures) {
      for (const end of [1, 2]) {
        const d = Math.hypot(p.x - m[`x${end}`], p.y - m[`y${end}`]);
        if (d <= r && (!best || d < best.d)) best = { id: m.id, end, d };
      }
    }
    if (best) return best;
    for (const m of measures) {
      const d = distToSegment(p, m);
      if (d <= r && (!best || d < best.d)) best = { id: m.id, end: null, d };
    }
    return best;
  };

  // магнит концов: у H — по вертикали, у W — по горизонтали (по краям предмета, кропа, картинки)
  const snapPoint = (type, p, ev) => {
    if (ev.altKey || type === 'D') return { p, g: [] };
    const xs = [0, W, base.x, base.x + base.w, ...(bounds ? [bounds.x, bounds.x + bounds.w] : []), ...(ctx.guides?.v ?? [])];
    const ys = [0, H, base.y, base.y + base.h, ...(bounds ? [bounds.y, bounds.y + bounds.h] : []), ...(ctx.guides?.h ?? [])];
    const near = (v, list) => list.reduce((best, t) => (Math.abs(t - v) <= tol && (best === null || Math.abs(t - v) < Math.abs(best - v)) ? t : best), null);
    if (type === 'H') {
      const s = near(p.y, ys);
      return s === null ? { p, g: [] } : { p: { ...p, y: s }, g: [{ y: s }] };
    }
    const s = near(p.x, xs);
    return s === null ? { p, g: [] } : { p: { ...p, x: s }, g: [{ x: s }] };
  };

  // направление стрелки от неподвижной точки o к p:
  //   Shift — строго по ближайшей оси с шагом 45° (горизонталь / вертикаль / диагональ), независимо от типа;
  //   без Shift — мягкий магнит к горизонтали/вертикали (Alt — без магнита).
  const alignDirection = (o, p, ev) => {
    const dx = p.x - o.x;
    const dy = p.y - o.y;
    const len = Math.hypot(dx, dy);
    if (!len) return { p, g: [] };
    const ang = Math.atan2(dy, dx);
    if (ev.shiftKey) {
      const q = Math.round(ang / (Math.PI / 4)) * (Math.PI / 4);
      const snapped = { x: o.x + len * Math.cos(q), y: o.y + len * Math.sin(q) };
      const axisG = Math.abs(Math.sin(q)) < 1e-6 ? [{ y: o.y }] : Math.abs(Math.cos(q)) < 1e-6 ? [{ x: o.x }] : [];
      return { p: snapped, g: axisG };
    }
    if (ev.altKey) return { p, g: [] };
    // магнит срабатывает, только если конец отходит от ровной оси не больше SOFT_PX экранных px и угол < SOFT_DEG
    const SOFT_PX = 4;
    const SOFT_DEG = 3;
    const deg = (Math.abs(ang) * 180) / Math.PI; // 0..180
    const off = SOFT_PX * inv; // в px картинки
    if ((deg < SOFT_DEG || deg > 180 - SOFT_DEG) && Math.abs(dy) <= off) return { p: { x: p.x, y: o.y }, g: [{ y: o.y }] }; // горизонталь
    if (Math.abs(deg - 90) < SOFT_DEG && Math.abs(dx) <= off) return { p: { x: o.x, y: p.y }, g: [{ x: o.x }] }; // вертикаль
    return { p, g: [] };
  };

  const endDrag = () => {
    setGuides([]);
    setDragging(false);
  };

  const onMouseMove = (e) => {
    if (dragging || menu) return; // во время перетаскивания и при открытом меню активная стрелка не меняется
    const h = hitTest(ctx.toImg(e));
    setHover((cur) => (cur?.id === h?.id && cur?.end === h?.end ? cur : h && { id: h.id, end: h.end }));
  };

  const onMouseDown = (e) => {
    if (e.button === 2) return startCurve(e);
    if (e.button !== 0) return; // средняя — pan холста
    e.preventDefault();
    if (menu) return setMenu(null); // клик мимо открытого меню — только закрыть его
    if (curve) return setCurve(null);
    const p0 = inZone(ctx.toImg(e));
    const hit = hitTest(p0);
    setDragging(true);

    // тянуть конец активной стрелки: свободно, мягкий магнит к осям; Shift — направление шагом 45°
    if (hit?.end) {
      const { id, end } = hit;
      const m0 = measures.find((m) => m.id === id);
      const other = end === 1 ? { x: m0.x2, y: m0.y2 } : { x: m0.x1, y: m0.y1 };
      ctx.startDrag((ev) => {
        const a = alignDirection(other, inZone(ctx.toImg(ev)), ev);
        // тип по направлению — только у W/H/D, которым тип не задали вручную в меню
        const auto = AUTO_TYPES.includes(m0.type) && !m0.manual;
        const type = auto ? classify(a.p.x - other.x, a.p.y - other.y) : m0.type;
        const s = snapPoint(type, a.p, ev);
        setGuides([...a.g, ...s.g]);
        setMeasures(ctx.editRef.current.measures.map((m) => (m.id === id ? { ...m, type, [`x${end}`]: s.p.x, [`y${end}`]: s.p.y } : m)));
      }, endDrag);
      return;
    }

    // двигать активную стрелку целиком; с Ctrl — тянется копия, а оригинал остаётся на месте.
    // Ctrl можно нажать и отпустить прямо во время перетаскивания: что будет — решается по Ctrl в момент отпускания
    // (как Alt в Photoshop). Копия красной — чёрная. Всё перетаскивание — один шаг истории (Ctrl+Z).
    if (hit) {
      const base = measures; // стрелки на момент начала перетаскивания
      const m0 = base.find((m) => m.id === hit.id);
      const copyId = newId();
      const cx = (m0.x1 + m0.x2) / 2;
      const cy = (m0.y1 + m0.y2) / 2;
      let lockAxis = null; // 'x' | 'y' — текущая ось при Shift
      let last = { x: p0.x, y: p0.y, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, moved: false };
      let menuClosed = false;

      const render = () => {
        let mx = last.x - p0.x;
        let my = last.y - p0.y;
        // Shift — двигать только по одной оси. Ось выбирается с «гистерезисом»:
        // до ~6px стрелка стоит на месте, дальше ось меняется, только если другая ось заметно (×1.5) перевешивает
        if (last.shift) {
          const ax = Math.abs(mx);
          const ay = Math.abs(my);
          if (Math.max(ax, ay) < 6 * inv) lockAxis = null;
          else if (!lockAxis) lockAxis = ax >= ay ? 'x' : 'y';
          else if (lockAxis === 'x' && ay > ax * 1.5) lockAxis = 'y';
          else if (lockAxis === 'y' && ax > ay * 1.5) lockAxis = 'x';
          if (lockAxis === 'x') my = 0;
          else if (lockAxis === 'y') mx = 0;
          else mx = my = 0;
          setAxes({ cx, cy, axis: lockAxis });
        } else {
          lockAxis = null;
          setAxes(null);
        }
        const dx = Math.max(zone.x - Math.min(m0.x1, m0.x2), Math.min(zone.x + zone.w - Math.max(m0.x1, m0.x2), mx));
        const dy = Math.max(zone.y - Math.min(m0.y1, m0.y2), Math.min(zone.y + zone.h - Math.max(m0.y1, m0.y2), my));
        const moved = { x1: m0.x1 + dx, y1: m0.y1 + dy, x2: m0.x2 + dx, y2: m0.y2 + dy };
        if (last.ctrl && last.moved) {
          // копия: оригинал на исходном месте, копия едет
          if (!menuClosed) (menuClosed = true), setMenu(null);
          setMeasures([...base, { ...m0, ...moved, id: copyId, scaling: false }]);
        } else {
          setMeasures(base.map((m) => (m.id === hit.id ? { ...m, ...moved } : m)));
        }
      };
      // Ctrl нажали / отпустили, не двигая мышь, — пересчитать сразу
      const onKey = (ev) => {
        if (ev.key !== 'Control' && ev.key !== 'Meta' && ev.key !== 'Shift') return;
        last = { ...last, ctrl: ev.ctrlKey || ev.metaKey, shift: ev.shiftKey };
        if (last.moved) render();
      };
      window.addEventListener('keydown', onKey);
      window.addEventListener('keyup', onKey);
      ctx.startDrag(
        (ev) => {
          const p = ctx.toImg(ev);
          last = { x: p.x, y: p.y, shift: ev.shiftKey, ctrl: ev.ctrlKey || ev.metaKey, moved: true };
          render();
        },
        () => {
          window.removeEventListener('keydown', onKey);
          window.removeEventListener('keyup', onKey);
          setAxes(null);
          endDrag();
        },
      );
      return;
    }

    // нарисовать новую стрелку: свободно, тип по направлению; Shift — по оси
    let current = null;
    ctx.startDrag(
      (ev) => {
        const a = alignDirection(p0, inZone(ctx.toImg(ev)), ev);
        const dirType = classify(a.p.x - p0.x, a.p.y - p0.y);
        const s = snapPoint(dirType, a.p, ev);
        setGuides([...a.g, ...s.g]);
        // такая чёрная стрелка уже есть — новая в том же направлении становится Custom Size (Size: 0)
        const taken = ctx.editRef.current.measures.some((m) => m.type === dirType && !m.scaling);
        const type = taken ? 'S' : dirType;
        current = { id: 'draft', type, x1: p0.x, y1: p0.y, x2: s.p.x, y2: s.p.y };
        setDraft(current);
      },
      () => {
        endDrag();
        setDraft(null);
        // слишком короткая — это просто клик
        if (current && Math.hypot(current.x2 - current.x1, current.y2 - current.y1) > 8 * inv) {
          const m = { ...current, id: newId() };
          setMeasures([...ctx.editRef.current.measures, m]);
          setHover({ id: m.id, end: null });
        }
      },
    );
  };

  // ПКМ по пустому месту: свободная красная линия; по стрелке — её меню (onContextMenu)
  const startCurve = (e) => {
    const p0 = inZone(ctx.toImg(e));
    if (hitTest(p0)) return; // по стрелке — меню стрелки
    e.preventDefault();
    setMenu(null);
    const pts = [p0];
    setCurve({ points: pts, menu: null });
    setDragging(true);
    ctx.startDrag(
      (ev) => {
        const p = inZone(ctx.toImg(ev));
        const last = pts[pts.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) < 2 * inv) return;
        pts.push(p);
        setCurve({ points: [...pts], menu: null });
      },
      (ev) => {
        setDragging(false);
        const len = pathLength(pts);
        if (pts.length < 3 || len < 12 * inv) return setCurve(null); // слишком короткая — не считаем
        const r = ctx.canvasRect();
        setCurve({ points: [...pts], menu: { x: ev.clientX - r.left, y: ev.clientY - r.top, cw: r.width, ch: r.height } });
      },
    );
  };

  // Save в меню кривой: значение / π → красная Height по крайним точкам, значение — в размер Height, кривая остаётся
  const saveCurve = (valueCm) => {
    const pts = curve.points;
    const spanCm = Math.round((valueCm / Math.PI) * 100) / 100; // как в старом админе: длина окружности → диаметр
    // стрелка — между двумя самыми удалёнными друг от друга точками линии (под любым углом)
    const [pa, pb] = farthestPair(pts);
    const arrow = { id: newId(), type: 'H', manual: true, scaling: true, x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y };
    onEdit({
      measures: [...ctx.editRef.current.measures.map((m) => ({ ...m, scaling: false })), arrow],
      curves: [...(ctx.editRef.current.curves ?? []), { id: newId(), points: pts }],
    });
    onDimChange?.('height', String(spanCm));
    setCurve(null);
    ctx.notify?.(`Кривая ${valueCm} cm → Height ${spanCm} cm`);
  };

  // Delete / Backspace — удалить активную (под курсором)
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && hover) {
        e.preventDefault();
        onEdit({ measures: ctx.editRef.current.measures.filter((m) => m.id !== hover.id) });
        setHover(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hover, onEdit, ctx.editRef]);

  // чипы удаления: по типам — только чёрные стрелки; красная (Scaling measure) — отдельный чип M.
  // Порядок — по последней добавленной стрелке группы: новые слева
  const groups = {};
  measures.forEach((m, i) => {
    const key = m.scaling ? 'M' : m.type;
    groups[key] = { key, n: (groups[key]?.n ?? 0) + 1, last: i };
  });
  (edit.curves ?? []).forEach(() => {
    groups.C = { key: 'C', n: (groups.C?.n ?? 0) + 1, last: measures.length + 1 }; // кривая добавлена последней
  });
  const chips = Object.values(groups).sort((a, b) => b.last - a.last);
  const hasMarks = measures.length > 0 || (edit.curves ?? []).length > 0;
  const all = draft ? [...measures, draft] : measures;
  const activeId = menu?.id ?? hover?.id;
  const menuArrow = menu && measures.find((m) => m.id === menu.id);

  // ПКМ по стрелке — меню её настроек
  const onContextMenu = (e) => {
    e.preventDefault();
    const hit = hitTest(ctx.toImg(e));
    if (!hit) return; // пустое место — там рисуется кривая
    const r = ctx.canvasRect();
    // точка клика и размер холста; итоговое положение меню считает само меню по своему реальному размеру
    setMenu({ id: hit.id, x: e.clientX - r.left, y: e.clientY - r.top, cw: r.width, ch: r.height });
    setHover({ id: hit.id, end: null });
  };
  // курсор: над концом — потянуть, над стрелкой — двигать, иначе — рисовать
  const cursor = hover?.end ? 'grab' : hover ? 'move' : 'crosshair';

  return (
    <>
      <div
        className="tool-surface tool-surface--measure"
        // пока тянем стрелку или её конец — курсор скрыт (не закрывает стрелку); при рисовании новой — крестик
        style={{ cursor: dragging && hover ? 'none' : cursor }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseLeave={() => !dragging && !menu && setHover(null)}
        onContextMenu={onContextMenu}
      >
        <div className="tool-stage" style={{ width: W, height: H, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`, '--iz': inv }}>
          {axes && (
            <>
              <span className={`ms-axis ms-axis--h ${axes.axis === 'x' ? 'is-on' : ''}`} style={{ top: axes.cy }} />
              <span className={`ms-axis ms-axis--v ${axes.axis === 'y' ? 'is-on' : ''}`} style={{ left: axes.cx }} />
              <span className="ms-axis-dot" style={{ left: axes.cx, top: axes.cy }} />
            </>
          )}
          {guides.map((g, i) =>
            'x' in g ? <span key={i} className="snap-guide snap-guide--v" style={{ left: g.x }} /> : <span key={i} className="snap-guide snap-guide--h" style={{ top: g.y }} />,
          )}
          <svg className="ms-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
            {dragging && (
              <rect className="ms-zone" x={zone.x} y={zone.y} width={zone.w} height={zone.h} strokeWidth={inv} strokeDasharray={`${4 * inv} ${4 * inv}`} />
            )}
            {(edit.curves ?? []).map((c) => (
              <polyline key={c.id} className="ms-curve" points={c.points.map((p) => `${p.x},${p.y}`).join(' ')} strokeWidth={2.5 * inv} />
            ))}
            {curve && (
              <polyline
                className="ms-curve"
                points={curve.points.map((p) => `${p.x},${p.y}`).join(' ')}
                strokeWidth={2.5 * inv}
              />
            )}
            {all.map((m) => (
              // хэндлы прячутся, пока стрелку или её конец тянут
              <Arrow
                key={m.id}
                m={m}
                inv={inv}
                active={m.id === activeId}
                handles={m.id === activeId && !dragging}
                ext={dragging && (m.id === activeId || m.id === 'draft')}
                preview={m.id === 'draft'}
              />
            ))}
          </svg>
          {all.map((m) => (
            <span
              key={m.id}
              className={`ms-label ${m.id === activeId || m.id === 'draft' ? 'is-active' : ''} ${m.scaling ? 'is-scaling' : ''}`}
              style={{ left: (m.x1 + m.x2) / 2, top: (m.y1 + m.y2) / 2 }}
            >
              {labelOf(m)}
            </span>
          ))}
        </div>
      </div>

      {curve?.menu && <CurveMenu pos={curve.menu} dims={dims} unit={unit} onSave={saveCurve} onCancel={cancelCurve} />}

      {menuArrow && (
        <MeasureMenu
          m={menuArrow}
          types={MEASURE_TYPES}
          order={ORDER}
          pos={menu}
          dimValue={dimValue(menuArrow.type)}
          unit={unit}
          onChange={(patch) => updateArrow(menuArrow.id, patch)}
          onValue={(cm) => onDimChange?.(MEASURE_TYPES[menuArrow.type].dim, cm ?? '0')}
          onScaling={(on) => setScaling(menuArrow.id, on)}
          onDuplicate={() => duplicate(menuArrow.id)}
          scale={scaleState(menuArrow)}
          onScaleLine={() => scaleLine(menuArrow.id)}
          onRemove={() => {
            setMeasures(ctx.editRef.current.measures.filter((m) => m.id !== menuArrow.id));
            setMenu(null);
            setHover(null);
          }}
          onClose={closeMenu}
        />
      )}

      <div className="crop-bar ms-bar" role="toolbar" aria-label="Measures">
        <Tooltip text="Default Arrows" hint="Стрелки H и W по габаритам продукта, красная Scaling — по большему размеру">
          <button type="button" className="crop-btn" onClick={defaultArrows}>
            <Icon name="ruler" size={15} />
            Default Arrows
          </button>
        </Tooltip>
        <Tooltip
          text="Поменять Scaling"
          hint={scaling ? `Красная стрелка: ${scalingIsW ? 'Width → Height' : 'Height → Width'} (по центру продукта)` : 'Нет красной стрелки Scaling'}
        >
          <button type="button" className="crop-btn ms-swap" onClick={swapScaling} disabled={!scaling}>
            <Icon name="swap" size={15} />
            <span className="ms-swap-t">{scaling ? (scalingIsW ? 'W → H' : 'H → W') : 'Scaling'}</span>
          </button>
        </Tooltip>

        {hasMarks && (
          <>
            <span className="crop-sep" />
            {chips.map(({ key, n }) => {
              const isM = key === 'M';
              const isC = key === 'C';
              const label = isC ? 'curves' : isM ? 'scaling measure' : `${MEASURE_TYPES[key].label} arrows`;
              const what = isC ? 'кривые' : isM ? 'красную стрелку Scaling' : `стрелки ${MEASURE_TYPES[key].label}`;
              return (
                <Tooltip key={key} text={`Remove ${label}`} hint={`Удалить ${what}${n > 1 ? ` (${n} шт.)` : ''}`}>
                <button
                  type="button"
                  className="crop-btn ms-chip"
                  aria-label={`Remove ${label} (${n})`}
                  onClick={() => {
                    if (isC) onEdit({ curves: [] });
                    else setMeasures(measures.filter((m) => (isM ? !m.scaling : m.type !== key || m.scaling)));
                    setHover(null);
                  }}
                >
                  <span className={`ms-chip-type ${isM ? 'is-scaling' : ''} ${isC ? 'is-curve' : ''}`}>
                    {isC ? <Icon name="pencil" size={11} strokeWidth={2.4} /> : isM ? 'M' : MEASURE_TYPES[key].code}
                  </span>
                  {n > 1 && <span className="ms-chip-n">×{n}</span>}
                  <Icon name="x" size={13} strokeWidth={2.2} />
                </button>
                </Tooltip>
              );
            })}
            <span className="crop-sep" />
            <Tooltip text="Remove all" hint="Удалить все стрелки и кривые на этой проекции">
              <button
                type="button"
                className="crop-btn crop-btn--icon crop-btn--danger"
                aria-label="Remove all arrows and curves"
                onClick={() => {
                  onEdit({ measures: [], curves: [] });
                  setHover(null);
                }}
              >
                <Icon name="trash" size={16} />
              </button>
            </Tooltip>
          </>
        )}
      </div>
    </>
  );
}
