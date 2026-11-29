import { useEffect, useLayoutEffect, useState } from 'react';

/*
 * Плавающее меню внутри холста (меню стрелки, меню кривой).
 *   pos = { x, y, cw, ch } — точка курсора и размер холста.
 *   Положение по реальному размеру меню: справа-снизу от курсора; не хватает места снизу — над курсором,
 *   справа — левее; всегда внутри холста (если холст ниже меню — прокрутка внутри).
 *   Закрытие: клик вне меню, Esc.
 */
export function useFloatingMenu(ref, pos, onClose, deps = []) {
  const [place, setPlace] = useState(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const PAD = 8, GAP = 6;
    const w = el.offsetWidth;
    const h = Math.min(el.scrollHeight, pos.ch - PAD * 2);
    let x = pos.x + GAP;
    if (x + w > pos.cw - PAD) x = pos.x - GAP - w;
    let y = pos.y + GAP;
    if (y + h > pos.ch - PAD) y = pos.y - GAP - h;
    setPlace({
      x: Math.max(PAD, Math.min(x, pos.cw - PAD - w)),
      y: Math.max(PAD, Math.min(y, pos.ch - PAD - h)),
      maxH: pos.ch - PAD * 2,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos.x, pos.y, pos.cw, pos.ch, ...deps]);

  useEffect(() => {
    const onDown = (e) => !ref.current?.contains(e.target) && onClose();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, onClose]);

  return place ? { left: place.x, top: place.y, maxHeight: place.maxH } : { left: pos.x, top: pos.y, visibility: 'hidden' };
}
