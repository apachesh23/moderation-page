import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

/*
 * Ошибки страницы (красные строки, как в старом админе: «projection: Front you need to add Width arrow»).
 * Источники (редактор, размеры…) публикуют свои списки через report(key, list); показываются вместе —
 * в плавающей панели Save и в блоке Actions.
 * Ошибка: { id, text, projection?, mode? } — клик по ней ведёт туда, где её исправлять (focus).
 */
const IssuesCtx = createContext(null);

export function IssuesProvider({ children }) {
  const [sources, setSources] = useState({});
  const focusHandler = useRef(null);

  const report = useCallback((key, list) => {
    setSources((s) => (JSON.stringify(s[key] ?? []) === JSON.stringify(list) ? s : { ...s, [key]: list }));
  }, []);
  const setFocusHandler = useCallback((fn) => {
    focusHandler.current = fn;
  }, []);

  const value = useMemo(
    () => ({
      issues: Object.values(sources).flat(),
      report,
      setFocusHandler,
      focus: (issue) => focusHandler.current?.(issue),
    }),
    [sources, report, setFocusHandler],
  );
  return <IssuesCtx.Provider value={value}>{children}</IssuesCtx.Provider>;
}

export const useIssues = () => useContext(IssuesCtx);
