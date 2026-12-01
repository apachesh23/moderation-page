import { createContext, useContext, useMemo, useState } from 'react';

/*
 * Общее состояние интерфейса страницы, которое нужно разным блокам.
 *   editorFull — редактор развёрнут на весь экран (плавающая панель Save тогда показывается всегда, под редактором).
 *   widgetOpen — открыто окно виджета (у него своя кнопка Save and approve and next; плавающая панель Save прячется).
 */
const PageUiCtx = createContext({ editorFull: false, setEditorFull: () => {}, widgetOpen: false, setWidgetOpen: () => {} });

export function PageUiProvider({ children }) {
  const [editorFull, setEditorFull] = useState(false);
  const [widgetOpen, setWidgetOpen] = useState(false);
  const value = useMemo(() => ({ editorFull, setEditorFull, widgetOpen, setWidgetOpen }), [editorFull, widgetOpen]);
  return <PageUiCtx.Provider value={value}>{children}</PageUiCtx.Provider>;
}

export const usePageUi = () => useContext(PageUiCtx);
