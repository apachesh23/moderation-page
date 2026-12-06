import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon.jsx';

/*
 * Тег товара. В оригинале — чекбоксы в окне Tags, но работают как переключатель: выбрать можно только один тег.
 *   TagButton — сам тег; клик открывает окно (отдельной кнопки Edit нет).
 *     Тег выбран — синий акцент; тега нет — серый «No tag».
 *   TagsModal — список групп с тегами; клик по тегу выбирает его и закрывает окно,
 *     клик по уже выбранному — снимает. Clear tag — убрать тег. Esc / клик вне окна — закрыть без изменений.
 */
export const TAG_GROUPS = [
  {
    title: 'Gender',
    // две колонки, построчно: слева — основные (сначала Male / Female / Unisex), справа напротив — unisex-вариант
    // (null — пустая клетка). Всего 11 тегов, как в оригинале.
    //   Male   | UnisexM
    //   Female | UnisexF
    //   Unisex | Custom
    //   Boy    | UnisexB
    //   Girl   | UnisexG
    //   Infant |
    tags: ['Male', 'UnisexM', 'Female', 'UnisexF', 'Unisex', 'Custom', 'Boy', 'UnisexB', 'Girl', 'UnisexG', 'Infant', null],
  },
];

export function TagButton({ value, onChange, labelId }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={`tag-btn ${value ? 'is-set' : ''}`}
        aria-haspopup="dialog"
        aria-labelledby={labelId}
        aria-describedby={undefined}
        title="Изменить тег"
        onClick={() => setOpen(true)}
      >
        {value || 'No tag'}
        <Icon name="pencil" size={11} />
      </button>
      {open && (
        <TagsModal
          value={value}
          onClose={() => setOpen(false)}
          onPick={(t) => {
            onChange(t);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

export function TagsModal({ value, onPick, onClose }) {
  const selRef = useRef(null);
  const firstRef = useRef(null);

  useEffect(() => {
    (selRef.current ?? firstRef.current)?.focus();
    const onKey = (e) => e.key === 'Escape' && (e.stopPropagation(), onClose());
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal tags-modal" role="dialog" aria-modal="true" aria-labelledby="tags-title">
        <header className="modal-head">
          <h2 id="tags-title">Tags</h2>
          <button type="button" className="ed-icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="x" size={16} />
          </button>
        </header>

        <div className="modal-body tags-body">
          {TAG_GROUPS.map((g, gi) => (
            <section key={g.title} className="tags-group" aria-labelledby={`tags-g${gi}`}>
              <h3 id={`tags-g${gi}`}>{g.title}</h3>
              <div className="tags-list" role="radiogroup" aria-labelledby={`tags-g${gi}`}>
                {g.tags.map((t, i) => {
                  if (!t) return <span key={`empty${i}`} aria-hidden="true" />;
                  const on = t === value;
                  return (
                    <button
                      key={t}
                      ref={on ? selRef : gi === 0 && i === 0 ? firstRef : undefined}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      className={`tags-opt ${on ? 'on' : ''}`}
                      onClick={() => onPick(on ? '' : t)}
                    >
                      <span className="tags-radio" aria-hidden="true">
                        {on && <Icon name="check" size={12} strokeWidth={3} />}
                      </span>
                      {t}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <footer className="modal-foot">
          <button type="button" className="btn tags-clear" onClick={() => onPick('')} disabled={!value}>
            Clear tag
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
