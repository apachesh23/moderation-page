import { SaveButtons } from './SaveButtons.jsx';
import { IssuesSummary } from './IssuesSummary.jsx';
import { usePageUi } from '../data/PageUiContext.jsx';

/*
 * Плавающая панель сохранения, примагничена к низу экрана и видна всегда (кнопок Save в блоке Actions нет).
 * Полноэкранный редактор: панель прижата к низу под редактором.
 * Открыт виджет: панель уезжает вниз — у виджета своя логика сохранения (Save and approve and next).
 * Слева — ошибки страницы (красные строки старого админа), справа — кнопки:
 * сначала переходы таска (To Complex / To Doubtful / BG Removal), затем сохранение (Save ⇒ Preview, Save) у правого края.
 */
export function SaveBar() {
  const { editorFull, widgetOpen } = usePageUi();
  const shown = !widgetOpen || editorFull;

  return (
    <div className={`savebar ${shown ? 'is-shown' : ''} ${editorFull ? 'savebar--full' : ''}`} role="region" aria-label="Save" aria-hidden={!shown} inert={!shown ? '' : undefined}>
      <div className="savebar-issues">
        <IssuesSummary placement="up" />
      </div>
      <div className="savebar-btns">
        <SaveButtons tasksFirst />
      </div>
    </div>
  );
}
