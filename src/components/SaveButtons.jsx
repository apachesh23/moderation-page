import { Fragment } from 'react';
import { Icon } from './Icon.jsx';
import { useLab } from '../lab/LabContext.jsx';

/*
 * Кнопки сохранения. Набор зависит от роли / таска (в моке переключается в Lab → Actions → «Набор Save»).
 * Порядок как в оригинале: Save ⇒ Preview, основной Save, затем переходы таска (To Complex и т.п.).
 *   save — всё, что сохраняет (Save, Save ⇒ Preview, Save ⇒ Next): синие;
 *   task — переход таска, контурная кнопка, отделена разделителем.
 * tasksFirst — сначала переходы таска, потом сохранение (плавающая панель: Save у правого края).
 */
export const SAVE_SETS = {
  default: [
    { id: 'preview', save: 'Preview', kind: 'save' },
    { id: 'next', save: 'Next', kind: 'save' },
  ],
  moderator: [
    { id: 'preview', save: 'Preview', kind: 'save' },
    { id: 'save', label: 'Save', kind: 'save' },
    { id: 'complex', label: 'To Complex', kind: 'task' },
    { id: 'doubtful', label: 'To Doubtful', kind: 'task' },
  ],
  bgRemoval: [
    { id: 'preview', save: 'Preview', kind: 'save' },
    { id: 'save', label: 'Save', kind: 'save' },
    { id: 'bg', label: 'Send to BackgroundRemoval', kind: 'task' },
  ],
};

const CLASS = { save: 'btn btn--primary', task: 'btn btn--task' };

export function SaveButtons({ tabIndex, tasksFirst = false }) {
  const { lab } = useLab();
  let set = SAVE_SETS[lab.saveSet] ?? SAVE_SETS.default;
  if (tasksFirst) set = [...set.filter((b) => b.kind === 'task'), ...set.filter((b) => b.kind !== 'task')];

  return set.map((b, i) => (
    <Fragment key={b.id}>
      {/* разделитель между группами переходов и сохранения */}
      {i > 0 && (b.kind === 'task') !== (set[i - 1].kind === 'task') && <span className="actions-sep" />}
      <button type="button" className={CLASS[b.kind]} tabIndex={tabIndex}>
        {b.save ? (
          <>
            Save
            <Icon name="arrowRight" size={14} strokeWidth={2} />
            {b.save}
          </>
        ) : (
          b.label
        )}
      </button>
    </Fragment>
  ));
}
