import { SaveButtons } from './SaveButtons.jsx';
import { IssuesSummary } from './IssuesSummary.jsx';
import { usePageUi } from '../data/PageUiContext.jsx';

/*
 * Плавающая панель сохранения, примагничена к низу экрана и видна всегда (кнопок Save в блоке Actions нет).
 * Полноэкранный редактор: панель прижата к низу под редактором.
 * Слева — ошибки страницы (красные строки старого админа), справа — кнопки:
 * сначала переходы таска (To Complex / To Doubtful / BG Removal), затем сохранение (Save ⇒ Preview, Save) у правого края.
 */
export function SaveBar() {
  const { editorFull } = usePageUi();

  return (
    <div className={`savebar is-shown ${editorFull ? 'savebar--full' : ''}`} role="region" aria-label="Save">
      <div className="savebar-issues">
        <IssuesSummary placement="up" />
      </div>
      <div className="savebar-btns">
        <SaveButtons tasksFirst />
      </div>
    </div>
  );
}
