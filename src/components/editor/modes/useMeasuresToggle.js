import { useEffect, useState } from 'react';
import { hotkeyAllowed } from '../hotkeys.js';

// Show / Hide Measures в режимах, где стрелки из Measure показываются только для просмотра (Mask, Room).
// H — переключить.
export function useMeasuresToggle(initial) {
  const [show, setShow] = useState(initial);
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== 'KeyH' || e.shiftKey || e.repeat || !hotkeyAllowed(e)) return;
      e.preventDefault();
      setShow((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return [show, setShow];
}
