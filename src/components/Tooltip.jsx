import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/*
 * Кастомный тултип: оборачивает кнопку (или любой элемент), показывается при наведении и фокусе с клавиатуры.
 * Появляется с задержкой (delay). Если тултип недавно был открыт на соседней кнопке, следующий появляется сразу.
 *   text      — заголовок;
 *   hint      — вторая строка помельче (необязательно);
 *   keys      — горячие клавиши, например ['Shift', 'F'];
 *   placement — 'top' (по умолчанию, для нижних панелей) или 'bottom'.
 * Рисуется порталом поверх страницы (position: fixed), поэтому его не обрезает overflow: hidden у блоков.
 * Портал идёт в document.body, а в полноэкранном режиме — в элемент, который развёрнут на весь экран.
 * Не выходит за край окна:
 *   по горизонтали сдвигается, при этом стрелка остаётся над кнопкой;
 *   если места сверху или снизу не хватает, переворачивается на другую сторону.
 * При нажатии тултип скрывается. Кнопке всё равно нужен свой aria-label.
 */
let lastHide = 0;
const GAP = 8; // от кнопки
const EDGE = 8; // от края окна

export function Tooltip({ text, hint, keys, placement = 'top', delay = 400, children }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null); // { top, left, place, arrow }
  const timer = useRef(null);
  const anchorRef = useRef(null);
  const bubbleRef = useRef(null);

  const show = () => {
    clearTimeout(timer.current);
    const warm = Date.now() - lastHide < 300;
    timer.current = setTimeout(() => setOpen(true), warm ? 0 : delay);
  };
  const hide = () => {
    clearTimeout(timer.current);
    setOpen((o) => {
      if (o) lastHide = Date.now();
      return false;
    });
    setPos(null);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  // тултип стоит position: fixed — при прокрутке страницы он отстал бы от кнопки, поэтому прячем
  useEffect(() => {
    if (!open) return;
    window.addEventListener('scroll', hide, true);
    return () => window.removeEventListener('scroll', hide, true);
  }, [open]);

  // позиция: сначала рисуем невидимым, меряем, ставим в пределах окна
  useLayoutEffect(() => {
    if (!open || !anchorRef.current || !bubbleRef.current) return;
    const a = anchorRef.current.getBoundingClientRect();
    const b = bubbleRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let place = placement;
    let top = place === 'top' ? a.top - b.height - GAP : a.bottom + GAP;
    if (place === 'top' && top < EDGE) {
      place = 'bottom';
      top = a.bottom + GAP;
    } else if (place === 'bottom' && top + b.height > vh - EDGE) {
      place = 'top';
      top = a.top - b.height - GAP;
    }
    const cx = a.left + a.width / 2;
    const left = Math.min(Math.max(EDGE, cx - b.width / 2), Math.max(EDGE, vw - b.width - EDGE));
    const arrow = Math.min(Math.max(10, cx - left), b.width - 10);
    setPos({ top, left, place, arrow });
  }, [open, placement, text, hint]);

  const host = typeof document !== 'undefined' ? (document.fullscreenElement ?? document.body) : null;

  return (
    <span ref={anchorRef} className="tt" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} onMouseDown={hide}>
      {children}
      {open &&
        host &&
        createPortal(
          <span
            ref={bubbleRef}
            role="tooltip"
            className={`tt-bubble tt-bubble--${pos?.place ?? placement}`}
            style={pos ? { top: pos.top, left: pos.left, '--tt-arrow': `${pos.arrow}px` } : { top: 0, left: 0, visibility: 'hidden' }}
          >
            <span className="tt-text">
              {text}
              {keys && (
                <span className="tt-keys">
                  {keys.map((k) => (
                    <kbd key={k}>{k}</kbd>
                  ))}
                </span>
              )}
            </span>
            {hint && <span className="tt-hint">{hint}</span>}
          </span>,
          host,
        )}
    </span>
  );
}
