import { useEffect, useState } from 'react';
import { useLab } from '../lab/LabContext.jsx';
import { SaveButtons } from './SaveButtons.jsx';
import { IssuesSummary } from './IssuesSummary.jsx';
import { usePageUi } from '../data/PageUiContext.jsx';

/*
 * Плавающая панель сохранения, примагничена к низу экрана.
 *   floating — видна всегда, кнопок Save в блоке Actions нет;
 *   auto     — появляется, только когда блок Actions ушёл за пределы экрана.
 * Полноэкранный редактор: панель видна всегда (при любой настройке), прижата к низу под редактором.
 * Слева — ошибки страницы (красные строки старого админа), справа — кнопки:
 * сначала переходы таска (To Complex / To Doubtful / BG Removal), затем сохранение (Save ⇒ Preview, Save) у правого края.
 */
export function SaveBar() {
  const { lab } = useLab();
  const mode = lab.savePlacement;
  const { editorFull } = usePageUi();
  const [actionsVisible, setActionsVisible] = useState(true);

  useEffect(() => {
    if (mode !== 'auto') return;
    const el = document.getElementById('product-actions');
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setActionsVisible(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [mode]);

  const shown = editorFull || mode === 'floating' || (mode === 'auto' && !actionsVisible);
  if (mode === 'card' && !editorFull) return null;

  return (
    <div className={`savebar ${shown ? 'is-shown' : ''} ${editorFull ? 'savebar--full' : ''}`} role="region" aria-label="Save" aria-hidden={!shown}>
      <div className="savebar-issues">
        <IssuesSummary placement="up" tabIndex={shown ? 0 : -1} />
      </div>
      <div className="savebar-btns">
        <SaveButtons tasksFirst tabIndex={shown ? 0 : -1} />
      </div>
    </div>
  );
}
