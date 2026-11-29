import { createContext, useContext, useMemo, useState } from 'react';

/*
 * Общее состояние интерфейса страницы, которое нужно разным блокам.
 *   editorFull — редактор развёрнут на весь экран (плавающая панель Save тогда показывается всегда, под редактором).
 */
const PageUiCtx = createContext({ editorFull: false, setEditorFull: () => {} });

export function PageUiProvider({ children }) {
  const [editorFull, setEditorFull] = useState(false);
  const value = useMemo(() => ({ editorFull, setEditorFull }), [editorFull]);
  return <PageUiCtx.Provider value={value}>{children}</PageUiCtx.Provider>;
}

export const usePageUi = () => useContext(PageUiCtx);
