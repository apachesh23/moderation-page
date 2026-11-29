import { createContext, useContext, useState } from 'react';

/*
 * Размеры товара (блок Depth / Width / Height / Length / FixedSize в шапке) — общие для шапки и редактора.
 * Шапка редактирует таблицу, редактор читает значения (подписи стрелок, Crop Lock, Scale line, Default Arrows)
 * и может менять их из меню стрелки. Ключи: depth, width, height, length, fixed. Значения — строки.
 */
const DimsContext = createContext(null);
const CM_PER_IN = 2.54;
const round = (n) => Math.round(n * 100) / 100;

export function DimsProvider({ product, children }) {
  const [cm, setCm] = useState(product.cm);
  const [inch, setInch] = useState(product.inch);

  // изменение одного размера в cm (из редактора): строка in пересчитывается сразу
  const setDimCm = (key, value) => {
    setCm((p) => ({ ...p, [key]: value }));
    const n = Number(String(value).replace(',', '.'));
    setInch((p) => ({ ...p, [key]: n > 0 ? String(round(n / CM_PER_IN)) : '0' }));
  };

  return <DimsContext.Provider value={{ cm, inch, setCm, setInch, setDimCm }}>{children}</DimsContext.Provider>;
}

export function useDims() {
  return useContext(DimsContext);
}
