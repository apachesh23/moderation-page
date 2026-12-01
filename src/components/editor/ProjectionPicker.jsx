import { useEffect, useRef, useState } from 'react';
import { Tooltip } from '../Tooltip.jsx';
import { Icon } from '../Icon.jsx';
import { Thumb } from './Thumb.jsx';
import { DRAG_TYPE } from './dnd.js';
import { PROJECTIONS as LAYOUT } from '../../data/mock.js';

/*
 * Проекции в сайдбаре занимают одну строку: текущая сторона + кнопка «All sides».
 * Все 13 сторон открываются поповером справа (поверх холста) в раскладке «крестом», как в оригинале.
 *
 * Drag & drop изображений из списка Images:
 *   — на строку текущей проекции → картинка становится этой проекцией;
 *   — подержать над строкой ~0.6 с → откроется «All sides», можно бросить на любую сторону.
 */
export function ProjectionPicker({ value, onChange, projections, onAssign, onRemove }) {
  const [open, setOpen] = useState(false);
  const [dropTarget, setDropTarget] = useState(null); // 'current' | id стороны
  const rootRef = useRef(null);
  const hoverTimer = useRef(null);

  const sides = LAYOUT.map((p) => (projections[p.id] ? { ...p, filled: true, ...projections[p.id] } : p));
  const current = sides.find((p) => p.id === value);
  const filledCount = sides.filter((p) => p.filled).length;

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target) && !e.target.closest?.('.lab-panel, .lab-tab')) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // перетаскивание закончилось где угодно — сбросить подсветку и таймер
  useEffect(() => {
    const end = () => {
      clearTimeout(hoverTimer.current);
      setDropTarget(null);
    };
    window.addEventListener('dragend', end);
    window.addEventListener('drop', end);
    return () => {
      clearTimeout(hoverTimer.current);
      window.removeEventListener('dragend', end);
      window.removeEventListener('drop', end);
    };
  }, []);

  const pick = (id) => {
    onChange(id);
    setOpen(false);
  };

  const isImageDrag = (e) => e.dataTransfer.types.includes(DRAG_TYPE);

  const dropHandlers = (target, projId) => ({
    onDragOver: (e) => {
      if (!isImageDrag(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (dropTarget !== target) setDropTarget(target);
    },
    onDragLeave: () => setDropTarget((t) => (t === target ? null : t)),
    onDrop: (e) => {
      const imgId = e.dataTransfer.getData(DRAG_TYPE);
      if (!imgId) return;
      e.preventDefault();
      clearTimeout(hoverTimer.current);
      setDropTarget(null);
      onAssign(imgId, projId);
      setOpen(false);
    },
  });

  const currentDrop = dropHandlers('current', value);

  return (
    <div ref={rootRef} className="pj">
      <button
        type="button"
        className={`pj-current ${open ? 'is-open' : ''} ${dropTarget === 'current' ? 'is-drop' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        {...currentDrop}
        onDragEnter={(e) => {
          if (!isImageDrag(e) || open) return;
          clearTimeout(hoverTimer.current);
          hoverTimer.current = setTimeout(() => setOpen(true), 600);
        }}
        onDragLeave={(e) => {
          currentDrop.onDragLeave(e);
          if (!e.currentTarget.contains(e.relatedTarget)) clearTimeout(hoverTimer.current);
        }}
      >
        <span className={`pj-thumb ${current?.filled ? '' : 'is-empty'}`}>
          {current?.filled ? <Thumb src={current.src} dark size={40} /> : <Icon name="plus" size={13} />}
        </span>
        <span className="pj-text">
          <span className="pj-name">{current?.label}</span>
          <span className="pj-meta">
            {dropTarget === 'current'
              ? `Drop to set as ${current?.label}`
              : `${current?.filled ? current.size : 'Empty'} · ${filledCount}/${sides.length} sides`}
          </span>
        </span>
        <span className="pj-all">
          All sides
          <Icon name="chevronRight" size={13} strokeWidth={2.2} />
        </span>
      </button>

      {open && (
        <div className="pj-pop" role="dialog" aria-label="All sides">
          <div className="pj-pop-head">
            <span className="sec">All sides</span>
            <span className="pj-pop-count">{filledCount} of {sides.length} filled</span>
            <button type="button" className="ed-icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
              <Icon name="x" size={14} />
            </button>
          </div>
          <div className="pj-grid">
            {sides.map((p) => (
              <div key={p.id} className="pj-cell-wrap" style={{ gridRow: p.row, gridColumn: p.col }}>
                <Tooltip text={p.label} hint={p.filled ? p.size : 'Пусто — перетащите сюда изображение'}>
                <button
                  type="button"
                  className={`pj-cell ${p.filled ? 'is-filled' : ''} ${p.id === value ? 'is-active' : ''} ${dropTarget === p.id ? 'is-drop' : ''}`}
                  aria-pressed={p.id === value}
                  onClick={() => pick(p.id)}
                  {...dropHandlers(p.id, p.id)}
                >
                  <span className="pj-cell-img">
                    {p.filled ? <Thumb src={p.src} dark size={44} /> : <Icon name="plus" size={14} />}
                  </span>
                  <span className="pj-cell-label">{p.label}</span>
                </button>
                </Tooltip>
                {p.filled && (
                  <Tooltip text="Remove projection" hint={`Убрать изображение из ${p.label}`}>
                    <button type="button" className="pj-cell-x" aria-label={`Remove ${p.label}`} onClick={() => onRemove(p.id)}>
                      <Icon name="x" size={11} strokeWidth={2.4} />
                    </button>
                  </Tooltip>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
