import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../Icon.jsx';
import { EarringThumb } from './Thumb.jsx';
import { DRAG_TYPE } from './dnd.js';
import { canvasInkFor, gridLineFor } from './CanvasColors.jsx';
import { MODE_TOOLS } from './modes/index.js';
import { EMPTY_EDIT, autoCropRect, buildMaskUrl, rotatedFrame } from './cropMath.js';
import { transformMarkup } from './markupTransform.js';
import { PositionBackdrop, loadPositionBg, positionScene } from './modes/PositionTool.jsx';
import { HotkeysHelp } from './HotkeysHelp.jsx';
import { Guides } from './Guides.jsx';
import { hotkeyAllowed } from './hotkeys.js';
import { useLab } from '../../lab/LabContext.jsx';
import { Tooltip } from '../Tooltip.jsx';
import { usePageUi } from '../../data/PageUiContext.jsx';

/*
 * Холст: картинка проекции в натуральном размере, вид = translate + scale.
 *   — при смене картинки и при ресайзе окна вписывается целиком (Fit), без скроллбаров;
 *   — колесо мыши (Lab → wheelMode):
 *       scroll — колесо листает страницу, Alt + колесо — зум к курсору (как в IST Editor);
 *                Ctrl + колесо (пинч тачпада) — тоже зум, если его не забрал инструмент (в Mask это размер кисти);
 *       zoom   — колесо всегда зумит;
 *     в полноэкранном редакторе колесо зумит всегда. Колесо, которое забрал инструмент режима (кисть Mask),
 *     приходит сюда с defaultPrevented и пропускается;
 *   — средняя кнопка мыши или Alt + ЛКМ (зажать и тянуть): pan.
 * На холст можно перетащить изображение из списка — оно станет текущей проекцией.
 *
 * Режимы: инструмент активного режима (modes/index.js) рисуется поверх картинки и получает ctx.
 * edit — данные текущей проекции (кроп, поворот, отражения; дальше — размеры, маска и т.д.).
 * Вне режима Crop картинка показывается уже обрезанной и повёрнутой.
 */

const PAD = 40; // отступ при вписывании
const HIST_MAX = 10; // шагов истории в каждом режиме
const PAD_TOP = 52; // сверху — подпись проекции и панель зума
const PAD_BOTTOM_BAR = 68; // снизу — панель инструментов режима (если есть)
const GRID_PX = 20; // клетка, пока размер картинки неизвестен
const GRID_CELLS = 40; // клеток по длинной стороне картинки
const MIN_Z = 0.02;
const MAX_Z = 16;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function parseSize(size) {
  const m = /(\d+)\s*[×x]\s*(\d+)/.exec(size || '');
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
}

export function CanvasViewport({ side, caption, emptyLabel, onDropImage, preview, bg = '#ffffff', display = 'image', layoutKey, mode, edit = EMPTY_EDIT, onEdit, lock, notify, dims, onDimChange, toast, onModeChange, full = false, onToggleFull, showGuides = true, snap = false }) {
  const ref = useRef(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [loaded, setLoaded] = useState({}); // src -> натуральный размер
  const [view, setView] = useState({ z: 1, x: 0, y: 0 });
  const [fitMode, setFitMode] = useState(true);
  const [panning, setPanning] = useState(false);
  const [dropOver, setDropOver] = useState(false);
  const [posBg, setPosBg] = useState(loadPositionBg); // фон режима Position: white | silhouette
  // направляющие (Guides.jsx): свои у каждой картинки, общие для всех режимов; только интерфейс, не данные товара
  const [guidesBySrc, setGuidesBySrc] = useState({});
  const viewRef = useRef(view);
  viewRef.current = view;
  const editRef = useRef(edit);
  editRef.current = edit;

  const src = side?.src;

  // вид Mask: вместо картинки — её чёрно-белая маска (предмет белый, фон чёрный)
  const [maskUrl, setMaskUrl] = useState(null);
  useEffect(() => {
    setMaskUrl(null);
    if (display !== 'mask' || !src) return;
    let alive = true;
    buildMaskUrl(src)
      .then((u) => alive && setMaskUrl({ src, url: u }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [display, src]);
  const shownSrc = display === 'mask' && maskUrl?.src === src ? maskUrl.url : src;

  // натуральный размер: у реальной картинки — после загрузки, у SVG-заглушки — из size
  const nat = useMemo(
    () => (!side ? null : src ? loaded[src] ?? null : parseSize(side.size) ?? { w: 627, h: 800 }),
    [side, src, loaded],
  );

  // рабочая область = габарит повёрнутой картинки; картинка в её центре
  const rot = edit.rot;
  const frame = useMemo(() => (nat ? rotatedFrame(nat.w, nat.h, rot) : null), [nat, rot]);
  const frameRef = useRef(frame);
  frameRef.current = frame;

  // габарит предмета (непустые пиксели) с текущим поворотом/отражениями — общий для всех режимов:
  // по нему рисуется пунктир вокруг предмета, к нему липнет магнит (рамка кропа, стрелки)
  const [bounds, setBounds] = useState(null);
  useEffect(() => {
    let alive = true;
    setBounds(null);
    // пересчёт после паузы: при повороте мышью угол меняется непрерывно
    const t = setTimeout(() => {
      if (src && frame) {
        autoCropRect(src, { rot: edit.rot, fx: edit.fx, fy: edit.fy }, frame)
          .then((b) => alive && setBounds(b))
          .catch(() => {});
      }
    }, 120);
    return () => {
      alive = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, frame, edit.fx, edit.fy]);

  // при повороте область меняет размер — держим центр картинки на месте экрана
  const prevFrame = useRef(null);
  useEffect(() => {
    const prev = prevFrame.current;
    prevFrame.current = frame && { nat, w: frame.w, h: frame.h };
    if (!frame || !prev || prev.nat !== nat) return;
    const dw = frame.w - prev.w;
    const dh = frame.h - prev.h;
    if (dw || dh) setView((v) => ({ ...v, x: v.x - (dw / 2) * v.z, y: v.y - (dh / 2) * v.z }));
  }, [frame, nat]);

  // новая картинка — снова вписать целиком
  useEffect(() => {
    setFitMode(true);
  }, [side]);

  // Position: Fit ставит красную точку ровно в центр холста и вписывает продукт (и силуэт)
  const scene = useMemo(
    () => (mode === 'position' && frame ? positionScene({ edit, bounds, frame, dims, bg: posBg }) : null),
    [mode, frame, edit, bounds, dims, posBg],
  );
  const sceneKey = scene ? JSON.stringify(scene) : '';
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  // вход в Position и выход из него — снова Fit (точка по центру / обычный вид)
  const prevMode = useRef(mode);
  useEffect(() => {
    if ((prevMode.current === 'position') !== (mode === 'position')) setFitMode(true);
    prevMode.current = mode;
  }, [mode]);

  // размер окна холста
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // окно браузера изменило размер: центр холста остаётся на том же месте сцены (при Fit вид и так пересчитывается)
  const prevBox = useRef(null);
  const fitModeRef = useRef(fitMode);
  fitModeRef.current = fitMode;
  // смена раскладки (full screen, боковые панели): несколько кадров после неё сцена центрируется заново —
  // ширина холста меняется не сразу (ResizeObserver, анимации панелей)
  const recenterUntil = useRef(0);
  useEffect(() => {
    const p = prevBox.current;
    prevBox.current = box;
    if (!p || !p.w || !p.h || fitModeRef.current) return;
    if (performance.now() < recenterUntil.current) {
      recenterRef.current?.();
      return;
    }
    const dw = box.w - p.w;
    const dh = box.h - p.h;
    if (dw || dh) setView((v) => ({ ...v, x: v.x + dw / 2, y: v.y + dh / 2 }));
  }, [box]);

  // свободная для сцены часть холста: без подписи/зума сверху и панели инструментов режима снизу
  const hasBar = !!(side && MODE_TOOLS[mode]);
  const fitArea = useCallback(() => {
    const top = PAD_TOP;
    const bottom = hasBar ? PAD_BOTTOM_BAR : PAD;
    return { w: Math.max(40, box.w - PAD * 2), h: Math.max(40, box.h - top - bottom), cx: box.w / 2, cy: top + (box.h - top - bottom) / 2 };
  }, [box, hasBar]);

  const fit = useCallback(() => {
    const f = frameRef.current;
    if (!nat || !f || !box.w || !box.h) return;
    const A = fitArea();
    const sc = sceneRef.current;
    if (sc) {
      const { anchor: a, rects } = sc;
      let ex = 1;
      let ey = 1;
      for (const r of rects) {
        ex = Math.max(ex, a.x - r.x, r.x + r.w - a.x);
        ey = Math.max(ey, a.y - r.y, r.y + r.h - a.y);
      }
      const z = clamp(Math.min(A.w / 2 / ex, A.h / 2 / ey), MIN_Z, MAX_Z);
      setView({ z, x: A.cx - a.x * z, y: A.cy - a.y * z });
      return;
    }
    const z = clamp(Math.min(A.w / f.w, A.h / f.h), MIN_Z, MAX_Z);
    setView({ z, x: (box.w - f.w * z) / 2, y: (box.h - f.h * z) / 2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nat, box, src, side, sceneKey, fitArea]);

  useEffect(() => {
    if (fitMode) fit();
  }, [fitMode, fit]);

  // клетка сетки привязана к картинке, а не к холсту: длинная сторона картинки = GRID_CELLS клеток.
  // Одна и та же сетка в любом режиме, в полном экране, при любом зуме и повороте — по ней можно считать клетки.
  // При зуме и pan клетка масштабируется и двигается вместе с картинкой (центр сетки — центр картинки).
  const grid = useMemo(() => ({ cell: nat ? Math.max(nat.w, nat.h) / GRID_CELLS : GRID_PX }), [nat]);

  // центрировать сцену: центр продукта (кроп или вся картинка) — в центр холста; зум сохраняется,
  // а если продукт с ним не помещается — уменьшается до вписывания. В Position — как Fit (точка в центре).
  const recenter = () => {
    const f = frameRef.current;
    if (!nat || !f || !box.w || !box.h) return;
    if (sceneRef.current) return fit();
    const e = editRef.current;
    const r = mode !== 'crop' && e.crop ? e.crop : { x: 0, y: 0, w: f.w, h: f.h };
    const A = fitArea();
    const fitZ = clamp(Math.min(A.w / r.w, A.h / r.h), MIN_Z, MAX_Z);
    const v = viewRef.current;
    const z = Math.min(v.z, fitZ);
    setView({ z, x: A.cx - (r.x + r.w / 2) * z, y: A.cy - (r.y + r.h / 2) * z });
  };
  const recenterRef = useRef(recenter);
  recenterRef.current = recenter;
  const firstLayout = useRef(true);
  useEffect(() => {
    if (firstLayout.current) {
      firstLayout.current = false;
      return;
    }
    recenterUntil.current = performance.now() + 600;
    if (!fitModeRef.current) recenterRef.current();
  }, [layoutKey]);

  const zoomAt = useCallback((factor, px, py) => {
    const v = viewRef.current;
    const z = clamp(v.z * factor, MIN_Z, MAX_Z);
    const k = z / v.z;
    setView({ z, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
    setFitMode(false);
  }, []);

  // колесо: зум к курсору или прокрутка страницы (non-passive, чтобы при зуме страница не скроллилась)
  const { lab } = useLab();
  const { editorFull } = usePageUi();
  const wheelRef = useRef({});
  wheelRef.current = { mode: lab.wheelMode, full: editorFull };
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e) => {
      if (e.defaultPrevented) return; // колесо забрал инструмент режима (кисть Mask)
      // над меню и плавающими панелями колесо работает как обычно (прокрутка), а не зумит холст
      if (e.target.closest?.('.ms-menu, .crop-bar, .ed-zoom, .hk')) return;
      const w = wheelRef.current;
      // Alt — зум (как в IST Editor); Ctrl / ⌘ — пинч тачпада, и чтобы браузер не масштабировал страницу
      const zoomKey = e.altKey || e.ctrlKey || e.metaKey;
      if (w.mode === 'scroll' && !w.full && !zoomKey) return; // страница листается (как зумить — в тултипах зума и в ⌨)
      e.preventDefault();
      // пинч тачпада приходит как Ctrl + колесо с маленьким deltaY — для него шаг крупнее
      // Alt + колесо в части браузеров приходит как горизонтальная прокрутка (deltaX)
      const d = e.deltaY || e.deltaX;
      const k = e.ctrlKey && Math.abs(d) < 40 ? 0.01 : 0.0015;
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-d * k), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  // pan: средняя кнопка или Alt + ЛКМ
  const [altHeld, setAltHeld] = useState(false);
  useEffect(() => {
    const down = (e) => e.key === 'Alt' && setAltHeld(true);
    const up = (e) => {
      if (e.key !== 'Alt') return;
      setAltHeld(false);
      e.preventDefault(); // не открывать меню окна по отпусканию Alt
    };
    const blur = () => setAltHeld(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  const onMouseDown = (e) => {
    if (e.button !== 1) return;
    startPan(e);
  };
  // Alt + ЛКМ — pan в любом режиме: перехватываем раньше инструмента режима
  const onMouseDownCapture = (e) => {
    if (e.button !== 0 || !e.altKey) return;
    if (e.target.closest?.('.crop-bar, .ed-zoom, .ms-menu')) return; // панели и меню работают как обычно
    e.stopPropagation();
    startPan(e);
  };
  const startPan = (e) => {
    e.preventDefault(); // без автоскролла браузера
    const start = { mx: e.clientX, my: e.clientY, ...viewRef.current };
    setPanning(true);
    setFitMode(false);
    const move = (ev) => setView((v) => ({ ...v, x: start.x + ev.clientX - start.mx, y: start.y + ev.clientY - start.my }));
    const up = () => {
      setPanning(false);
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  const center = () => [box.w / 2, box.h / 2];

  // горячие клавиши вида: F — Fit, + / − — зум, 0 — 100%, ? — подсказка
  const [helpOpen, setHelpOpen] = useState(false);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  useEffect(() => {
    const onKey = (e) => {
      if (!hotkeyAllowed(e)) return;
      if (e.code === 'Slash' && e.shiftKey) {
        e.preventDefault();
        setHelpOpen((o) => !o);
        return;
      }
      if (!side) return;
      if (e.code === 'KeyF' && !e.shiftKey) {
        e.preventDefault();
        setFitMode(true);
        fit();
      } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        e.preventDefault();
        zoomAt(1.25, box.w / 2, box.h / 2);
      } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        e.preventDefault();
        zoomAt(1 / 1.25, box.w / 2, box.h / 2);
      } else if ((e.code === 'Digit0' || e.code === 'Numpad0') && !e.shiftKey) {
        e.preventDefault();
        zoomAt(1 / viewRef.current.z, box.w / 2, box.h / 2);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [side, fit, zoomAt, box]);

  // общий контекст для инструментов режимов
  // правка проекции; при смене угла рамка кропа сдвигается вслед за центром и остаётся внутри новой области
  // при смене угла рамка кропа и стрелки сдвигаются вслед за центром области
  // поворот / отражение: маска, Room, Position и кроп пересчитываются вместе с продуктом (markupTransform.js)
  const applyEdit = (patch, opts) => {
    if ('rot' in patch || 'fx' in patch || 'fy' in patch) {
      patch = transformMarkup(nat, editRef.current, patch);
    }
    record(patch, opts);
    onEdit(patch);
  };

  /*
   * История правок (Ctrl+Z / Ctrl+Shift+Z и кнопки в левом верхнем углу холста).
   * Своя для каждой проекции (картинки) и каждого режима, до HIST_MAX шагов.
   * Шаг = { before, after } только по тем полям, которые правка поменяла.
   * Склейка в один шаг:
   *   всё, что меняется за одно перетаскивание (ctx.startDrag), — один шаг;
   *   частые правки угла / позиции подряд (стрелки клавиатуры, ввод угла) — один шаг;
   *   opts.merge — дописать в последний шаг (двойной клик кистью: точка + заливка).
   */
  const histRef = useRef(new Map());
  const gestureRef = useRef(null); // null — нет перетаскивания; 'pending' — началось; объект — его шаг
  const lastRef = useRef({ t: 0, entry: null });
  const [, setHistTick] = useState(0);
  const histKey = `${src ?? ''}|${mode ?? ''}`;
  const stackOf = (k) => {
    let h = histRef.current.get(k);
    if (!h) histRef.current.set(k, (h = { undo: [], redo: [] }));
    return h;
  };
  const record = (patch, opts) => {
    if (!src || !mode) return;
    const keys = Object.keys(patch);
    if (!keys.length) return;
    const cur = editRef.current;
    const h = stackOf(histKey);
    const top = h.undo[h.undo.length - 1];
    const now = Date.now();
    let entry = null;
    if (opts?.merge) entry = top ?? null;
    else if (gestureRef.current && gestureRef.current !== 'pending') entry = gestureRef.current;
    else if (!gestureRef.current && lastRef.current.entry === top && now - lastRef.current.t < 500 && keys.some((k) => k === 'pos' || k === 'rot')) entry = top;
    if (entry !== top) entry = null; // склеиваем только с последним шагом
    if (!entry) {
      entry = { before: {}, after: {} };
      h.undo.push(entry);
      if (h.undo.length > HIST_MAX) h.undo.shift();
    }
    h.redo = [];
    for (const k of keys) {
      if (!(k in entry.before)) entry.before[k] = cur[k];
      entry.after[k] = patch[k];
    }
    if (gestureRef.current === 'pending') gestureRef.current = entry;
    lastRef.current = gestureRef.current ? { t: 0, entry: null } : { t: now, entry };
    setHistTick((t) => t + 1);
  };
  const hist = stackOf(histKey);
  const undo = () => {
    const e = hist.undo.pop();
    if (!e) return notify?.('Нечего отменять');
    hist.redo.push(e);
    lastRef.current = { t: 0, entry: null };
    onEdit(e.before);
    setHistTick((t) => t + 1);
  };
  const redo = () => {
    const e = hist.redo.pop();
    if (!e) return notify?.('Нечего повторять');
    hist.undo.push(e);
    lastRef.current = { t: 0, entry: null };
    onEdit(e.after);
    setHistTick((t) => t + 1);
  };
  const undoRef = useRef(null);
  undoRef.current = { undo, redo };
  // Ctrl+Z — отменить, Ctrl+Shift+Z / Ctrl+Y — повторить (в полях ввода — обычная отмена текста)
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.defaultPrevented) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('.modal')) return;
      const z = e.code === 'KeyZ';
      if (!z && e.code !== 'KeyY') return;
      e.preventDefault();
      if (z && !e.shiftKey) undoRef.current.undo();
      else undoRef.current.redo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // направляющие хранятся от центра картинки: при повороте рамка кадра растёт во все стороны, а центр стоит на месте —
  // так линии остаются на своих местах на экране, а не плывут вместе с краем рамки
  const gc = frame ? { x: frame.w / 2, y: frame.h / 2 } : { x: 0, y: 0 };
  const guidesRel = guidesBySrc[src] ?? { h: [], v: [] };
  const guides = { h: guidesRel.h.map((y) => gc.y + y), v: guidesRel.v.map((x) => gc.x + x) };
  const setGuidesAbs = (g) => setGuidesBySrc((m) => ({ ...m, [src]: { h: g.h.map((y) => y - gc.y), v: g.v.map((x) => x - gc.x) } }));

  const toolCtx = {
    view,
    viewRef,
    // сдвиг вида на dx, dy экранных px (Position: продукт едет, точка стоит)
    panBy: (dx, dy) => {
      setFitMode(false);
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    },
    frame,
    img: nat,
    bounds,
    dims,
    onDimChange,
    setMode: onModeChange,
    src,
    edit,
    editRef,
    onEdit: applyEdit,
    lock,
    notify,
    canvasRect: () => ref.current.getBoundingClientRect(),
    toImg: (e) => {
      const r = ref.current.getBoundingClientRect();
      const v = viewRef.current;
      return { x: (e.clientX - r.left - v.x) / v.z, y: (e.clientY - r.top - v.y) / v.z };
    },
    // направляющие (px кадра): инструменты режимов примагничиваются к ним; скрытые — не мешают
    guides: showGuides ? guides : { h: [], v: [] },
    // магнит при перетаскивании: кнопка «Магнит» (snap) XOR зажатый Ctrl / ⌘
    snapActive: (ev) => snap !== !!(ev.ctrlKey || ev.metaKey),
    startDrag: (onMove, onUp) => {
      gestureRef.current = 'pending'; // всё, что поменяется до отпускания, — один шаг истории
      const up = (ev) => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', up);
        onUp?.(ev);
        gestureRef.current = null;
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', up);
    },
  };
  const Tool = side && frame ? MODE_TOOLS[mode] : null;
  // пунктир: границы кропа, если он задан (видно, плотно ли обрезан продукт), иначе — габарит предмета
  const outline = edit.crop ?? bounds;
  // магнит направляющих: края продукта, кропа, картинки и её центр
  const guideSnaps = useMemo(() => {
    if (!frame) return { xs: [], ys: [] };
    const xs = [0, frame.w, frame.w / 2];
    const ys = [0, frame.h, frame.h / 2];
    for (const r of [bounds, edit.crop]) {
      if (!r) continue;
      xs.push(r.x, r.x + r.w, r.x + r.w / 2);
      ys.push(r.y, r.y + r.h, r.y + r.h / 2);
    }
    return { xs, ys };
  }, [frame, bounds, edit.crop]);
  const isPos = mode === 'position';
  const showBounds = !!(outline && frame && mode !== 'crop' && !isPos);
  // вне режима Crop показываем результат кропа
  const c = mode !== 'crop' && frame ? edit.crop : null;
  const clip = c ? `inset(${c.y}px ${frame.w - c.x - c.w}px ${frame.h - c.y - c.h}px ${c.x}px)` : undefined;
  const mediaTransform = `rotate(${edit.rot}deg) scale(${edit.fx ? -1 : 1}, ${edit.fy ? -1 : 1})`;

  // drop изображения из списка
  const isImageDrag = (e) => e.dataTransfer.types.includes(DRAG_TYPE);
  const dropProps = {
    onDragOver: (e) => {
      if (!isImageDrag(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      setDropOver(true);
    },
    onDragLeave: (e) => {
      if (!ref.current?.contains(e.relatedTarget)) setDropOver(false);
    },
    onDrop: (e) => {
      setDropOver(false);
      const id = e.dataTransfer.getData(DRAG_TYPE);
      if (id) {
        e.preventDefault();
        onDropImage(id);
      }
    },
  };

  const ink = canvasInkFor(bg);

  return (
    <main
      ref={ref}
      className={`ed-canvas ${isPos ? 'is-position' : ''} ${panning ? 'is-panning' : ''} ${altHeld && !panning ? 'is-alt-pan' : ''} ${dropOver ? 'is-drop' : ''}`}
      style={{
        '--canvas-bg': bg,
        '--grid-line': gridLineFor(bg),
        '--ms-active': ink.active,
        '--ms-active-text': ink.activeText,
        '--ring': ink.ring,
        '--ring-shadow': ink.ringShadow,
        '--bounds': ink.bounds,
        '--frame-line': ink.frame,
        '--crop-line': ink.crop,
        // клетка привязана к центру картинки: зумится и двигается вместе с ней, не дёргается при повороте
        ...(side && frame
          ? {
              backgroundSize: `${grid.cell * view.z}px ${grid.cell * view.z}px`,
              backgroundPosition: `${view.x + (frame.w * view.z) / 2}px ${view.y + (frame.h * view.z) / 2}px`,
            }
          : null),
      }}
      aria-label="Canvas"
      onMouseDown={onMouseDown}
      onMouseDownCapture={onMouseDownCapture}
      onAuxClick={(e) => e.button === 1 && e.preventDefault()}
      {...dropProps}
    >
      {/* Position: фон под продуктом (силуэт) */}
      {side && frame && isPos && Tool && <PositionBackdrop ctx={toolCtx} bg={posBg} />}

      {side ? (
        <div
          className="ed-stage"
          style={{
            width: frame?.w ?? 0,
            height: frame?.h ?? 0,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`,
            visibility: nat ? 'visible' : 'hidden',
            clipPath: clip,
          }}
        >
          <div
            className="ed-stage-media"
            style={{
              width: nat?.w ?? 0,
              height: nat?.h ?? 0,
              left: frame ? (frame.w - nat.w) / 2 : 0,
              top: frame ? (frame.h - nat.h) / 2 : 0,
              transform: mediaTransform,
            }}
          >
          {src ? (
            <img
              key={src}
              className="ed-stage-img"
              src={shownSrc}
              alt={caption}
              draggable={false}
              onLoad={(e) => {
                const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
                setLoaded((m) => (m[src] ? m : { ...m, [src]: { w, h } }));
              }}
            />
          ) : (
            nat && <EarringThumb dark size={nat.h} />
          )}
          </div>
          {/* пунктир во всех режимах, кроме Crop (там своя рамка): границы кропа, а без кропа — габарит предмета.
              Сразу видно, плотно ли обрезан продукт. SVG — штрих постоянный на экране (6px / 4px) при любом зуме */}
          {/* серая граница области (габарит картинки) — когда нет синего пунктира (кроме Crop: там затемнение вокруг кадра) */}
          {/* Crop / Rotate: всё вокруг кадра картинки затемнено — граница видна без пунктира
              (кадр при повороте — повёрнутая область, в пределах которой рисуется рамка кропа) */}
          {mode === 'crop' && frame && <div className="ed-crop-dim" style={{ width: frame.w, height: frame.h }} aria-hidden="true" />}
          {!showBounds && !isPos && mode !== 'crop' && frame && (
            <svg className="ed-bounds ed-bounds--frame" width={frame.w} height={frame.h} viewBox={`0 0 ${frame.w} ${frame.h}`} aria-hidden="true">
              <rect
                x={ink.boundsW / 2 / view.z}
                y={ink.boundsW / 2 / view.z}
                width={Math.max(0, frame.w - ink.boundsW / view.z)}
                height={Math.max(0, frame.h - ink.boundsW / view.z)}
                strokeWidth={ink.boundsW / view.z}
                strokeDasharray={`${6 / view.z} ${4 / view.z}`}
              />
            </svg>
          )}
          {showBounds && (
            <svg className="ed-bounds" width={frame.w} height={frame.h} viewBox={`0 0 ${frame.w} ${frame.h}`} aria-hidden="true">
              {/* на полтолщины внутрь: картинка обрезана по кропу, иначе половина линии срезалась бы */}
              <rect
                x={outline.x + ink.boundsW / 2 / view.z}
                y={outline.y + ink.boundsW / 2 / view.z}
                width={Math.max(0, outline.w - ink.boundsW / view.z)}
                height={Math.max(0, outline.h - ink.boundsW / view.z)}
                strokeWidth={ink.boundsW / view.z}
                strokeDasharray={`${6 / view.z} ${4 / view.z}`}
              />
            </svg>
          )}
        </div>
      ) : (
        <div className="ed-canvas-empty">
          <Icon name="upload" size={20} />
          <span>{emptyLabel}</span>
        </div>
      )}

      {Tool && (
        <Tool
          key={`${mode}-${src ?? side?.size}`}
          ctx={toolCtx}
          bg={posBg}
          onBg={(v) => {
            setPosBg(v);
            setFitMode(true);
          }}
        />
      )}

      {/* подпись проекции — левый нижний угол; сверху по центру — полный экран */}
      {side && frame && showGuides && (
        <Guides guides={guides} onChange={setGuidesAbs} view={view} canvasRect={() => ref.current.getBoundingClientRect()} snaps={guideSnaps} snap={snap} />
      )}

      {caption && <span className="ed-canvas-cap">{caption}</span>}
      {onToggleFull && (
        <Tooltip text={full ? 'Выйти из полного экрана' : 'Полный экран'} keys={full ? ['Esc'] : ['Shift', 'F']} placement="bottom">
          <button type="button" className={`ed-full-btn ${full ? 'is-on' : ''}`} aria-pressed={full} aria-label={full ? 'Exit full screen' : 'Full screen editor'} onClick={onToggleFull}>
            <Icon name={full ? 'minimize' : 'maximize'} size={14} />
            {full ? 'Exit full screen' : 'Full screen'}
          </button>
        </Tooltip>
      )}

      {/* отменить / повторить — левый верхний угол; история своя у каждого режима */}
      {side && Tool && (
        <div className="ed-history" role="group" aria-label="History">
          <Tooltip text="Отменить" hint={hist.undo.length ? `Шагов: ${hist.undo.length} (до ${HIST_MAX} в каждом режиме)` : 'Нечего отменять'} keys={['Ctrl', 'Z']} placement="bottom">
            <button type="button" className="ed-hist-btn" aria-label={`Undo, ${hist.undo.length} steps`} disabled={!hist.undo.length} onClick={undo}>
              <Icon name="undo" size={15} />
              <span key={hist.undo.length} className="ed-hist-n">{hist.undo.length}</span>
            </button>
          </Tooltip>
          <Tooltip text="Повторить" hint={hist.redo.length ? `Шагов: ${hist.redo.length}` : 'Нечего повторять'} keys={['Ctrl', 'Shift', 'Z']} placement="bottom">
            <button type="button" className="ed-hist-btn ed-hist-btn--redo" aria-label={`Redo, ${hist.redo.length} steps`} disabled={!hist.redo.length} onClick={redo}>
              <span key={hist.redo.length} className="ed-hist-n">{hist.redo.length}</span>
              <Icon name="redoStep" size={15} />
            </button>
          </Tooltip>
        </div>
      )}

      {/* горячие клавиши — свободный правый нижний угол холста */}
      <HotkeysHelp open={helpOpen} onToggle={() => setHelpOpen((o) => !o)} onClose={closeHelp} mode={mode} />

      {side && (
        <div className="ed-zoom ed-zoom--float" role="group" aria-label="Zoom">
          <Tooltip text="Zoom out" hint="Или Alt + колесо" keys={['−']} placement="bottom">
            <button type="button" className="ed-icon-btn" aria-label="Zoom out" onClick={() => zoomAt(1 / 1.25, ...center())}>
              <Icon name="minus" size={14} />
            </button>
          </Tooltip>
          <Tooltip text="Масштаб" hint="0 — 100%" placement="bottom">
            <span className="ed-zoom-val">{Math.round(view.z * 100)}%</span>
          </Tooltip>
          <Tooltip text="Zoom in" hint="Или Alt + колесо" keys={['+']} placement="bottom">
            <button type="button" className="ed-icon-btn" aria-label="Zoom in" onClick={() => zoomAt(1.25, ...center())}>
              <Icon name="plus" size={14} />
            </button>
          </Tooltip>
          <span className="ed-zoom-sep" />
          <Tooltip text="Fit" hint="Вписать картинку в холст" keys={['F']} placement="bottom">
            <button
              type="button"
              className={`ed-icon-btn ${fitMode ? 'is-on' : ''}`}
              aria-label="Fit to screen"
              onClick={() => {
                setFitMode(true);
                fit();
              }}
            >
              <Icon name="fit" size={14} />
            </button>
          </Tooltip>
        </div>
      )}

      {/* просмотр картинки из списка при наведении: поверх холста, сам холст не меняется */}
      {preview && (
        <div className="ed-peek" aria-hidden="true">
          {/* подпись на том же месте и в том же стиле, что «Front · 565 × 906» у редактора */}
          <span className="ed-canvas-cap ed-peek-cap">
            <span className="ed-peek-tag">Preview</span>
            .{preview.ext} · {preview.size}
            {preview.original && <span className="ed-peek-badge">Original</span>}
            {preview.isNew && <span className="ed-peek-badge ed-peek-badge--new">New</span>}
          </span>
          <div className="ed-peek-frame">
            {preview.src ? <img key={preview.src} src={preview.src} alt="" draggable={false} /> : <EarringThumb size={360} />}
          </div>
        </div>
      )}

      {/* уведомления — по центру холста, над панелью инструментов режима (вылетают из-за неё) */}
      {toast && (
        <div key={toast.id} className={`ed-toast ${Tool ? 'ed-toast--over-bar' : ''}`} role="status">
          <Icon name="check" size={14} strokeWidth={2.4} />
          {toast.text}
        </div>
      )}

      {dropOver && <div className="ed-drop-hint">Отпустите, чтобы сделать проекцией</div>}
    </main>
  );
}
