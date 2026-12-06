import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Tooltip } from '../Tooltip.jsx';
import { Icon } from '../Icon.jsx';
import { EditorSidebar } from './EditorSidebar.jsx';
import { CanvasViewport } from './CanvasViewport.jsx';
import { EMPTY_EDIT } from './cropMath.js';
import { CanvasColors, loadCanvasColor, saveCanvasColor, swapCanvasColor } from './CanvasColors.jsx';
import { hotkeyAllowed } from './hotkeys.js';
import { RedoModal } from './RedoModal.jsx';
import { SimilarPanel } from './SimilarPanel.jsx';
import { Picker } from '../Picker.jsx';
import { SIMILAR_FILTERS, getSimilar } from '../../data/similar.js';
import { useProduct } from '../../data/useProduct.js';
import { useDims } from '../../data/DimsContext.jsx';
import { PROJECTIONS } from '../../data/mock.js';
import { useIssues } from '../../data/IssuesContext.jsx';
import { usePageUi } from '../../data/PageUiContext.jsx';
import './editor.css';

// Режимы работы редактора (как в прошлой версии). Внутри каждого позже будут свои инструменты и UI.
// Sticky Points Editor и IST Editor — в блоке Actions; Width Measure удалён.
const MODES = [
  { id: 'crop', label: 'Crop / Rotate', icon: 'crop' },
  { id: 'simple', label: 'Simple', icon: 'frameDims' },
  { id: 'measure', label: 'Measure', icon: 'ruler' },
  { id: 'mask', label: 'Mask', icon: 'eraser' },
  { id: 'position', label: 'Position', icon: 'move' },
  { id: 'room', label: 'Room', icon: 'sofa' },
];

const labelOf = (id) => PROJECTIONS.find((p) => p.id === id)?.label ?? id;

// мок проверок, как в старом админе: какие стрелки обязательны на проекции (у которой есть картинка)
const REQUIRED_ARROWS = { front: ['S', 'W', 'H'] };
const DEFAULT_REQUIRED = ['H'];
const ARROW_TEXT = { S: '0 size', W: 'Width', H: 'Height', D: 'Depth' };
const ORDERED = PROJECTIONS.map((p) => p.id);

function collectIssues(projections, edits, cm) {
  const list = [];
  for (const [k, label] of [
    ['width', 'Width'],
    ['height', 'Height'],
  ]) {
    if (!String(cm[k] ?? '').trim()) list.push({ id: `dims-${k}`, text: `dimensions: ${label} is empty`, target: 'dims' });
  }
  const ids = Object.keys(projections).sort((a, b) => ORDERED.indexOf(a) - ORDERED.indexOf(b));
  for (const id of ids) {
    const measures = edits[id]?.measures ?? [];
    for (const t of REQUIRED_ARROWS[id] ?? DEFAULT_REQUIRED) {
      if (!measures.some((m) => m.type === t)) {
        list.push({ id: `${id}-${t}`, text: `projection: ${labelOf(id)} you need to add ${ARROW_TEXT[t]} arrow`, projection: id, mode: 'measure' });
      }
    }
  }
  return list;
}

/*
 * Редактор: шапка (режимы), слева проекции/изображения/загрузка, по центру холст (зум и pan),
 * справа Similar products (тот же товар у других локалей).
 * Состояние изображений и проекций живёт здесь: сайдбар и холст его меняют (drag & drop, upload, re-do).
 */
// Кнопки редактора не забирают фокус при клике мышью. Иначе после клика любая горячая клавиша включает
// :focus-visible (Chrome считает, что пошёл ввод с клавиатуры), и на кнопке появляется рамка фокуса.
// С клавиатуры (Tab) кнопки фокусируются как обычно. Перетаскиваемые элементы (картинки в списке) не трогаем.
function keepFocusOnMouse(e) {
  if (e.button !== 0) return;
  const btn = e.target.closest?.('button, [role="radio"], [role="button"]');
  if (!btn || btn.closest('[draggable="true"]') || e.target.closest('input, textarea, select, [contenteditable]')) return;
  e.preventDefault();
  // фокус остался бы в поле ввода (например, в размерах), и горячие клавиши после клика не работали бы — снимаем его
  const a = document.activeElement;
  if (a && a !== document.body && a.matches?.('input, textarea, select, [contenteditable]')) a.blur();
}

export function EditorWorkspace() {
  const product = useProduct();
  const dims = useDims(); // размеры товара из шапки (общие)
  const [mode, setMode] = useState('measure');
  const [canvasColor, setCanvasColor] = useState(loadCanvasColor);
  // вид картинки на холсте: как есть / чёрно-белая маска
  // направляющие: показать / скрыть (кнопка после Image / Alpha mask, клавиша R — Rulers), запоминается в браузере
  const [showGuides, setShowGuides] = useState(() => {
    try {
      return localStorage.getItem('moderation-guides') !== 'off';
    } catch {
      return true;
    }
  });
  const toggleGuides = () =>
    setShowGuides((v) => {
      try {
        localStorage.setItem('moderation-guides', v ? 'off' : 'on');
      } catch {
        /* без хранилища */
      }
      return !v;
    });
  // магнит: включён постоянно или нет (кнопка после направляющих), запоминается в браузере.
  // Зажатый Ctrl (⌘) — магнит наоборот: выключен → работает, пока держишь; включён → выключен, пока держишь.
  // Пока Ctrl зажат, кнопка показывает действующее состояние (загорается / гаснет). Shift — только ограничения (ось, шаг угла).
  const [snap, setSnap] = useState(() => {
    try {
      return localStorage.getItem('moderation-snap') === 'on';
    } catch {
      return false;
    }
  });
  const toggleSnap = () =>
    setSnap((v) => {
      try {
        localStorage.setItem('moderation-snap', v ? 'off' : 'on');
      } catch {
        /* без хранилища */
      }
      return !v;
    });
  const [ctrlHeld, setCtrlHeld] = useState(false);
  useEffect(() => {
    const down = (e) => (e.key === 'Control' || e.key === 'Meta') && setCtrlHeld(true);
    const up = (e) => (e.key === 'Control' || e.key === 'Meta') && setCtrlHeld(false);
    const blur = () => setCtrlHeld(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);
  const [display, setDisplay] = useState(() => {
    try {
      return localStorage.getItem('moderation-canvas-display') === 'mask' ? 'mask' : 'image';
    } catch {
      return 'image';
    }
  });
  const changeDisplay = (v) => {
    setDisplay(v);
    try {
      localStorage.setItem('moderation-canvas-display', v);
    } catch {
      /* без хранилища — не запоминаем */
    }
  };
  const changeCanvasColor = (v) => {
    setCanvasColor(v);
    saveCanvasColor(v);
  };
  const [leftOpen, setLeftOpen] = useState(true);
  const [projection, setProjection] = useState('front');
  const [images, setImages] = useState(product.images);
  const [projections, setProjections] = useState(product.projections);
  // правки по проекциям (кроп, поворот, отражения; дальше сюда же — размеры, маска, позиция)
  const [edits, setEdits] = useState({});
  const editProjection = useCallback(
    (patch) => setEdits((all) => ({ ...all, [projection]: { ...EMPTY_EDIT, ...all[projection], ...patch } })),
    [projection],
  );
  // пропорция для Crop Lock — из размеров товара (Width : Height)
  const lock = (() => {
    const w = Number(String(dims.cm.width).replace(',', '.'));
    const h = Number(String(dims.cm.height).replace(',', '.'));
    return w > 0 && h > 0 ? { ratio: w / h, label: `${w}:${h}` } : null;
  })();
  const [redoImage, setRedoImage] = useState(null);
  const [toast, setToast] = useState(null);
  const [preview, setPreview] = useState(null);
  const previewTimer = useRef(null);
  const toastTimer = useRef(null);
  const [rightOpen, setRightOpen] = useState(true);

  // полноэкранный редактор: блок редактора поверх всей страницы + полноэкранный режим браузера (если разрешён).
  // Выход — кнопкой или Esc (Esc браузера закрывает full screen, следом закрывается и наш режим).
  const { editorFull: full, setEditorFull: setFull } = usePageUi();
  const toggleFull = () => {
    if (!full) {
      setFull(true);
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      setFull(false);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    }
  };
  useEffect(() => {
    if (!full) return;
    const onFs = () => !document.fullscreenElement && setFull(false);
    // без полноэкранного режима браузера (не разрешён) — Esc обрабатываем сами, если его не забрало меню
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.fullscreenElement) return;
      if (document.querySelector('.ms-menu, .picker.is-open, .modal')) return;
      setFull(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('keydown', onKey);
    };
  }, [full]);
  const [similarFilter, setSimilarFilter] = useState('pending');
  const similar = useMemo(() => getSimilar(product), [product]);
  const filterItems = SIMILAR_FILTERS.map((f) => ({ id: f.id, label: `${f.label} · ${similar[f.id].length}`, color: f.color }));

  const notify = useCallback((text) => {
    clearTimeout(toastTimer.current);
    setToast({ text, id: Date.now() }); // id — чтобы анимация появления повторялась на каждое сообщение
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }, []);
  useEffect(() => () => {
    clearTimeout(toastTimer.current);
    clearTimeout(previewTimer.current);
  }, []);

  // превью при наведении: появляется с небольшой задержкой, между картинками переключается сразу
  const previewShown = useRef(false);
  const hoverImage = useCallback((img) => {
    clearTimeout(previewTimer.current);
    if (!img) {
      previewShown.current = false;
      setPreview(null);
      return;
    }
    const show = () => {
      previewShown.current = true;
      setPreview(img);
    };
    if (previewShown.current) show();
    else previewTimer.current = setTimeout(show, 220);
  }, []);

  // изображение → проекция (из drag & drop); выбранная проекция сразу открывается в редакторе
  const assign = (imageId, projId) => {
    const img = images.find((i) => i.id === imageId);
    if (!img) return;
    // та же картинка уже стоит — ничего не сбрасываем (случайный двойной клик не теряет кроп, маску и т.д.)
    if (projections[projId]?.imageId === imageId) {
      setProjection(projId);
      notify(`${labelOf(projId)}: это изображение уже стоит`);
      return;
    }
    setProjections((p) => ({ ...p, [projId]: { src: img.src, size: img.size, imageId } }));
    setEdits(({ [projId]: _old, ...rest }) => rest);
    setProjection(projId);
    notify(`${labelOf(projId)}: image set`);
  };

  const removeProjection = (projId) => {
    setProjections(({ [projId]: _removed, ...rest }) => rest);
    setEdits(({ [projId]: _old, ...rest }) => rest);
    notify(`${labelOf(projId)}: projection removed`);
  };

  const confirmRedo = () => {
    setImages((list) => list.map((i) => (i.id === redoImage.id ? { ...i, redo: true } : i)));
    notify('Sent to Image Background Removal');
    setRedoImage(null);
  };

  // ошибки страницы → плавающая панель Save / блок Actions; клик по ошибке ведёт сюда
  const sectionRef = useRef(null);
  const { report, setFocusHandler } = useIssues();
  useEffect(() => {
    report('editor', collectIssues(projections, edits, dims.cm));
  }, [projections, edits, dims.cm, report]);
  useEffect(() => {
    setFocusHandler((issue) => {
      if (issue.target === 'dims') {
        const el = document.querySelector('.dims');
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el?.querySelector('input')?.focus({ preventScroll: true });
        return;
      }
      if (issue.projection) setProjection(issue.projection);
      if (issue.mode) setMode(issue.mode);
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, [setFocusHandler]);

  // горячие клавиши: 1–6 — режимы, Shift+F — полный экран, I / S — панели, X — цвет фона, M — маска
  const hotRef = useRef(null);
  hotRef.current = (e) => {
    if (!hotkeyAllowed(e)) return;
    const digit = /^(Digit|Numpad)([1-9])$/.exec(e.code);
    if (digit && !e.shiftKey) {
      const m = MODES[Number(digit[2]) - 1];
      if (m && !m.disabled) {
        e.preventDefault();
        setMode(m.id);
      }
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyF' && e.shiftKey) {
      e.preventDefault();
      toggleFull();
    } else if (e.code === 'KeyI' && !e.shiftKey) {
      e.preventDefault();
      setLeftOpen((o) => !o);
    } else if (e.code === 'KeyS' && !e.shiftKey) {
      e.preventDefault();
      setRightOpen((o) => !o);
    } else if (e.code === 'KeyX' && !e.shiftKey) {
      // X, как в Photoshop: два последних цвета фона меняются местами
      e.preventDefault();
      changeCanvasColor(swapCanvasColor(canvasColor));
    } else if (e.code === 'KeyR' && !e.shiftKey) {
      e.preventDefault();
      toggleGuides();
    } else if (e.code === 'KeyM' && !e.shiftKey) {
      e.preventDefault();
      changeDisplay(display === 'mask' ? 'image' : 'mask');
    }
  };
  useEffect(() => {
    const onKey = (e) => hotRef.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const side = projections[projection];
  const sideLabel = labelOf(projection);

  return (
    <>
    {/* полноэкранный режим: подложка под редактором и панелью Save */}
    {full && <div className="ed-full-backdrop" aria-hidden="true" />}
    <section ref={sectionRef} className={`card editor ${full ? 'is-full' : ''}`} aria-label="Editor" onMouseDownCapture={keepFocusOnMouse}>
      <header className="ed-head">
        <div className="ed-head-left">
        <Tooltip text={leftOpen ? 'Скрыть панель Images' : 'Показать панель Images'} hint="Проекции и изображения" keys={['I']} placement="bottom">
          <button
            type="button"
            className={`ed-icon-btn ${leftOpen ? 'is-on' : ''}`}
            aria-pressed={leftOpen}
            aria-label="Toggle projections and images panel"
            onClick={() => setLeftOpen(!leftOpen)}
          >
            <Icon name="panelLeft" size={16} />
          </button>
        </Tooltip>
        <span className="ed-head-sep" />
        <CanvasColors value={canvasColor} onChange={changeCanvasColor} />
        <span className="ed-head-sep" />
        {/* Image / Alpha mask — переключатель-слайдер: подложка плавно едет под выбранный вариант */}
        <div className={`ed-view ${display === 'mask' ? 'is-second' : ''}`} role="radiogroup" aria-label="Image display">
          <span className="ed-view-thumb" aria-hidden="true" />
          {[
            ['image', 'Image', 'Картинка как есть', 'image'],
            ['mask', 'Alpha mask', 'Только прозрачность: видно, где проблемы с альфа-каналом', 'maskView'],
          ].map(([id, label, hint, icon]) => (
            <Tooltip key={id} text={label} hint={hint} keys={['M']} placement="bottom">
              <button type="button" role="radio" aria-checked={display === id} className={display === id ? 'on' : ''} aria-label={label} onClick={() => changeDisplay(id)}>
                <Icon name={icon} size={15} />
              </button>
            </Tooltip>
          ))}
        </div>
        <Tooltip text={showGuides ? 'Скрыть направляющие' : 'Показать направляющие'} hint="Тянуть с верхнего / левого края холста" keys={['R']} placement="bottom">
          <button type="button" className={`ed-icon-btn ed-guides-btn ${showGuides ? 'is-on' : ''}`} aria-pressed={showGuides} aria-label="Guides" onClick={() => toggleGuides()}>
            <Icon name="guides" size={16} />
          </button>
        </Tooltip>
        {/* магнит: в режимах с привязкой Ctrl показывает действующее состояние (snap XOR Ctrl) */}
        {(() => {
          const magnetMode = ['crop', 'simple', 'measure', 'room'].includes(mode);
          const live = magnetMode && ctrlHeld ? !snap : snap;
          return (
            <Tooltip
              text={snap ? 'Магнит включён' : 'Магнит выключен'}
              hint={snap ? 'Зажать Ctrl — временно без магнита' : 'Зажать Ctrl — магнит, пока держишь'}
              keys={['Ctrl']}
              placement="bottom"
            >
              <button
                type="button"
                className={`ed-icon-btn ed-guides-btn ${live ? 'is-on' : ''} ${magnetMode && ctrlHeld ? 'is-temp' : ''}`}
                aria-pressed={snap}
                aria-label="Snap"
                onClick={() => toggleSnap()}
              >
                <Icon name="magnet" size={16} />
              </button>
            </Tooltip>
          );
        })()}
        </div>

        <div className="ed-modes" role="tablist" aria-label="Editor mode">
          {MODES.map((m) => (
            <Tooltip key={m.id} text={m.label} hint={m.disabled ? m.reason : undefined} keys={m.disabled ? undefined : [String(MODES.indexOf(m) + 1)]} placement="bottom">
              <button
                type="button"
                role="tab"
                aria-selected={mode === m.id}
                className={mode === m.id ? 'on' : ''}
                disabled={m.disabled}
                onClick={() => setMode(m.id)}
              >
                <Icon name={m.icon} size={15} />
                {m.label}
              </button>
            </Tooltip>
          ))}
        </div>

        <div className="ed-head-right">
          {rightOpen && (
            <div className="ed-sim-filter">
              <span id="sim-filter-label" className="sr-only">Similar products filter</span>
              <Picker labelId="sim-filter-label" items={filterItems} value={similarFilter} onChange={setSimilarFilter} search={false} align="left" popWidth="calc(var(--sim-filter-w) + 36px)" />
            </div>
          )}
          <Tooltip text={rightOpen ? 'Скрыть Similar products' : 'Показать Similar products'} hint="Тот же товар у других локалей" keys={['S']} placement="bottom">
            <button
              type="button"
              className={`ed-icon-btn ${rightOpen ? 'is-on' : ''}`}
              aria-pressed={rightOpen}
              aria-label="Toggle similar products panel"
              onClick={() => setRightOpen(!rightOpen)}
            >
              <Icon name="panelRight" size={16} />
            </button>
          </Tooltip>
        </div>
      </header>

      <div className="ed-body">
        {leftOpen && (
          <EditorSidebar
            images={images}
            projections={projections}
            projection={projection}
            onProjection={setProjection}
            onAssign={assign}
            onRemoveProjection={removeProjection}
            onRedo={setRedoImage}
            onHoverImage={hoverImage}
            onUploaded={(img) => {
              setImages((list) => [...list, img]);
              notify(`Uploaded ${img.fileName}`);
            }}
          />
        )}

        <CanvasViewport
          side={side}
          // подпись «Front · 1981 × 602» на холсте — только когда левая панель скрыта (иначе то же видно в Projections)
          caption={leftOpen ? null : `${sideLabel}${side ? ` · ${side.size}` : ''}`}
          bg={canvasColor.bg}
          display={display}
          // смена раскладки (full screen, боковые панели) — сцена центрируется заново
          layoutKey={`${full}-${leftOpen}-${rightOpen && similar[similarFilter].length > 0}`}
          emptyLabel={`${sideLabel}: empty`}
          onDropImage={(id) => assign(id, projection)}
          preview={preview}
          toast={toast}
          onModeChange={setMode}
          mode={mode}
          edit={edits[projection] ?? EMPTY_EDIT}
          onEdit={editProjection}
          lock={lock}
          notify={notify}
          dims={dims.cm}
          onDimChange={dims.setDimCm}
          full={full}
          onToggleFull={toggleFull}
          showGuides={showGuides}
          snap={snap}
        />

        {/* пустой фильтр — колонку не показываем, холст занимает её место; фильтр в шапке остаётся */}
        {rightOpen && similar[similarFilter].length > 0 && (
          <SimilarPanel
            items={similar[similarFilter]}
            filter={SIMILAR_FILTERS.find((f) => f.id === similarFilter)}
            onNotify={notify}
          />
        )}

      </div>

      {redoImage && <RedoModal image={redoImage} onClose={() => setRedoImage(null)} onConfirm={confirmRedo} />}
    </section>
    </>
  );
}
