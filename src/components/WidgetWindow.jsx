import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon.jsx';
import { Tooltip } from './Tooltip.jsx';
import { useProduct } from '../data/useProduct.js';
import { useDims } from '../data/DimsContext.jsx';

/*
 * Макет окна виджета (кнопка Widget в Actions). Не точная копия, а узнаваемые элементы оригинала:
 *   шапка «Powered by tangiblee», баг-репорт, закрыть; линейка; сцена с продуктом и предметом для сравнения;
 *   вкладки On model / On me / Compare; карусель Daily Items; название, цена, ENQUIRE; Save and approve and next.
 * Фидбек модераторов: окно перекрывает данные, которые надо проверить перед Save, — поэтому:
 *   окно плавающее, тянется за шапку в любое место экрана, позиция запоминается (localStorage);
 *   фон под окном слегка затемнён; клик по затемнению (вне окна) или Esc — закрыть.
 *   Страницу под затемнением видно и можно прокручивать колесом.
 * Сравнение в масштабе: продукт и предмет — по реальным размерам (продукт — из размеров товара, cm).
 */

const POS_KEY = 'moderation-widget-pos';
// размеры как в оригинале: содержимое виджета 500 × 605 (#live-preview-dialog), кнопка Save — отдельной полосой под ним
const W = 500;
const BODY_H = 605;
const EDGE = 8;

// предметы для сравнения: размеры в cm (ширина × высота) и простая иллюстрация
const DAILY = [
  { id: 'lighter', label: 'Lighter', w: 2.5, h: 8, art: 'lighter' },
  { id: 'airpods', label: 'AirPods case', w: 6.1, h: 4.6, art: 'airpods' },
  { id: 'watch', label: 'Apple Watch', w: 3.8, h: 4.5, art: 'watch' },
  { id: 'cork', label: 'Wine cork', w: 2.4, h: 4.4, art: 'cork' },
  { id: 'coin', label: '£1 coin', w: 2.34, h: 2.34, art: 'coin' },
  { id: 'card', label: 'Credit card', w: 8.56, h: 5.4, art: 'card' },
];

function ItemArt({ art }) {
  switch (art) {
    case 'lighter':
      return (
        <svg viewBox="0 0 25 80" preserveAspectRatio="none">
          <rect x="1" y="14" width="23" height="65" rx="4" fill="#f4f4f5" stroke="#d4d4d8" />
          <rect x="2" y="1" width="21" height="14" rx="2" fill="#a1a1aa" />
          <rect x="15" y="4" width="6" height="8" rx="1" fill="#52525b" />
        </svg>
      );
    case 'airpods':
      return (
        <svg viewBox="0 0 61 46" preserveAspectRatio="none">
          <rect x="1" y="1" width="59" height="44" rx="16" fill="#fafafa" stroke="#d4d4d8" />
          <path d="M1 17h59" stroke="#d4d4d8" />
          <circle cx="30.5" cy="27" r="1.6" fill="#a1a1aa" />
        </svg>
      );
    case 'watch':
      return (
        <svg viewBox="0 0 38 45" preserveAspectRatio="none">
          <rect x="1" y="1" width="36" height="43" rx="10" fill="#27272a" />
          <rect x="5" y="5" width="28" height="35" rx="7" fill="#09090b" />
          <circle cx="19" cy="22" r="6" fill="none" stroke="#22c55e" strokeWidth="2" />
        </svg>
      );
    case 'cork':
      return (
        <svg viewBox="0 0 24 44" preserveAspectRatio="none">
          <rect x="1" y="1" width="22" height="42" rx="5" fill="#c8915a" stroke="#a16b3c" />
          <path d="M5 10l3 2M15 18l3 1M6 28l2 3M14 34l4-1" stroke="#8a5a2e" strokeLinecap="round" />
        </svg>
      );
    case 'coin':
      return (
        <svg viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="19" fill="#d4af37" stroke="#a8892c" />
          <circle cx="20" cy="20" r="13" fill="#c0c0c0" stroke="#9ca3af" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 86 54" preserveAspectRatio="none">
          <rect x="1" y="1" width="84" height="52" rx="5" fill="#1e3a8a" />
          <rect x="9" y="17" width="14" height="10" rx="2" fill="#fbbf24" />
          <path d="M9 40h40" stroke="#93c5fd" strokeWidth="3" />
        </svg>
      );
  }
}

const num = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return n > 0 ? n : 0;
};
function parseSize(size) {
  const m = /(\d+)\s*[×x]\s*(\d+)/.exec(size || '');
  return m ? { w: Number(m[1]), h: Number(m[2]) } : { w: 1, h: 1 };
}

function loadPos() {
  try {
    const p = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) return p;
  } catch {
    /* без хранилища */
  }
  return { x: window.innerWidth - W - 24, y: 72 };
}
function savePos(p) {
  try {
    localStorage.setItem(POS_KEY, JSON.stringify(p));
  } catch {
    /* без хранилища */
  }
}
// окно целиком в пределах экрана: упирается в края (h — текущая высота окна)
const clampPos = (p, h = 0) => ({
  x: Math.max(EDGE, Math.min(p.x, window.innerWidth - W - EDGE)),
  y: Math.max(EDGE, Math.min(p.y, window.innerHeight - h - EDGE)),
});

export function WidgetWindow({ onClose }) {
  const product = useProduct();
  const { cm } = useDims();
  const winRef = useRef(null);
  const [pos, setPos] = useState(() => clampPos(loadPos()));
  const clamp = (p) => clampPos(p, winRef.current?.offsetHeight ?? 0);
  const [tab, setTab] = useState('compare');
  const [item, setItem] = useState(DAILY[0].id);
  const [dragging, setDragging] = useState(false);
  const stripRef = useRef(null);

  useEffect(() => {
    const onResize = () => setPos((p) => clamp(p));
    window.addEventListener('resize', onResize);
    // высота окна меняется (вкладки, картинка загрузилась) — тоже держим в пределах экрана
    const ro = new ResizeObserver(onResize);
    if (winRef.current) ro.observe(winRef.current);
    return () => {
      window.removeEventListener('resize', onResize);
      ro.disconnect();
    };
  }, []);
  // Esc — закрыть
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // после первой отрисовки высота известна — поправить позицию
  useLayoutEffect(() => setPos((p) => clamp(p)), []);

  const startDrag = (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    e.preventDefault();
    const start = { x: e.clientX, y: e.clientY, p: pos };
    setDragging(true);
    let last = pos;
    const move = (ev) => {
      last = clamp({ x: start.p.x + ev.clientX - start.x, y: start.p.y + ev.clientY - start.y });
      setPos(last);
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      setDragging(false);
      savePos(last);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  // реальные размеры: продукт — высота из размеров товара (или ширина с пропорцией картинки), иначе ~5 cm
  const img = product.projections?.front;
  const ar = parseSize(img?.size);
  let ph = num(cm?.height);
  let pw = num(cm?.width);
  if (ph && !pw) pw = (ph * ar.w) / ar.h;
  else if (pw && !ph) ph = (pw * ar.h) / ar.w;
  else if (!ph && !pw) (ph = 5), (pw = (5 * ar.w) / ar.h);
  const cur = DAILY.find((d) => d.id === item) ?? DAILY[0];
  const STAGE_H = 380;
  const STAGE_W = W - 48;
  const k = Math.min((STAGE_H * 0.78) / Math.max(ph, cur.h), (STAGE_W * 0.9) / (pw + cur.w + 3));

  const scrollStrip = (d) => stripRef.current?.scrollBy({ left: d * 180, behavior: 'smooth' });

  return createPortal(
    <>
    <div className="wdg-backdrop" aria-hidden="true" onMouseDown={onClose} />
    <div ref={winRef} className={`wdg ${dragging ? 'is-dragging' : ''}`} style={{ left: pos.x, top: pos.y, width: W }} role="dialog" aria-label="Widget preview">
      <div className="wdg-head" onMouseDown={startDrag}>
        <Icon name="move" size={14} />
        <span className="wdg-brand">
          <small>Powered by</small>
          tangiblee
        </span>
        <span className="wdg-head-btns">
          <Tooltip text="Закрыть" placement="bottom">
            <button type="button" className="wdg-icon" aria-label="Close widget" onClick={onClose}>
              <Icon name="x" size={15} />
            </button>
          </Tooltip>
        </span>
      </div>

        <div className="wdg-body" style={{ height: BODY_H }}>
          <div className="wdg-stage" style={{ height: STAGE_H }}>
            <span className="wdg-float wdg-float--bug" title="Report a problem">
              <Icon name="bug" size={16} />
            </span>
            <span className="wdg-float wdg-float--ruler" title="Dimensions">
              <Icon name="ruler" size={15} />
            </span>
            {tab === 'compare' ? (
              <div className="wdg-scene">
                {img ? <img src={img.src} alt="" draggable={false} style={{ width: pw * k, height: ph * k }} /> : <span className="wdg-noimg">No front image</span>}
                <span className="wdg-item" style={{ width: cur.w * k, height: cur.h * k }} aria-label={cur.label}>
                  <ItemArt art={cur.art} />
                </span>
              </div>
            ) : (
              <div className="wdg-placeholder">{tab === 'model' ? 'On model' : 'On me'} — в макете не показываем</div>
            )}
          </div>

          <div className="wdg-tabs" role="tablist">
            {[
              ['model', 'On model'],
              ['me', 'On me'],
              ['compare', 'Compare'],
            ].map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>

          {tab === 'compare' && (
            <div className="wdg-daily">
              <div className="wdg-daily-cap">Daily Items</div>
              <div className="wdg-carousel">
                <button type="button" className="wdg-arrow" aria-label="Previous" onClick={() => scrollStrip(-1)}>
                  <Icon name="chevronLeft" size={18} />
                </button>
                <div className="wdg-strip" ref={stripRef}>
                  {DAILY.map((d) => (
                    <button key={d.id} type="button" className={`wdg-thumb ${item === d.id ? 'on' : ''}`} aria-label={d.label} aria-pressed={item === d.id} onClick={() => setItem(d.id)}>
                      <span style={{ width: (d.w / Math.max(d.w, d.h)) * 44, height: (d.h / Math.max(d.w, d.h)) * 44 }}>
                        <ItemArt art={d.art} />
                      </span>
                    </button>
                  ))}
                </div>
                <button type="button" className="wdg-arrow" aria-label="Next" onClick={() => scrollStrip(1)}>
                  <Icon name="chevronRight" size={18} />
                </button>
              </div>
            </div>
          )}

          <div className="wdg-product">
            <div>
              <div className="wdg-name">{product.name}</div>
              <div className="wdg-price">$0</div>
            </div>
            <button type="button" className="wdg-enquire">ENQUIRE</button>
          </div>

        </div>
        <div className="wdg-foot">
          <button type="button" className="btn btn--primary">Save and approve and next</button>
        </div>
    </div>
    </>,
    document.body,
  );
}
