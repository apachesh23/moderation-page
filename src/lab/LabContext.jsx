import { createContext, useContext, useEffect, useState } from 'react';
import { LAB_DEFAULTS } from './schema.js';

// Храним только то, что отличается от значений по умолчанию:
// если default в schema.js поменяется, он применится у всех, кто эту настройку не трогал.
const STORAGE_KEY = 'moderation-lab-v2';
const LabContext = createContext(null);

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : {};
    const known = Object.fromEntries(Object.entries(saved).filter(([k]) => k in LAB_DEFAULTS));
    return { ...LAB_DEFAULTS, ...known };
  } catch {
    return LAB_DEFAULTS;
  }
}

export function LabProvider({ children }) {
  const [lab, setLab] = useState(load);

  useEffect(() => {
    try {
      const diff = Object.fromEntries(Object.entries(lab).filter(([k, v]) => LAB_DEFAULTS[k] !== v));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(diff));
      localStorage.removeItem('moderation-lab-v1');
    } catch {
      /* storage unavailable: settings live only in memory */
    }
  }, [lab]);

  const set = (key, value) => setLab((prev) => ({ ...prev, [key]: value }));
  const reset = () => setLab(LAB_DEFAULTS);

  return <LabContext.Provider value={{ lab, set, reset }}>{children}</LabContext.Provider>;
}

export function useLab() {
  return useContext(LabContext);
}
