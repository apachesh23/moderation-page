import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { useIssues } from '../data/IssuesContext.jsx';

/*
 * Сводка ошибок страницы: первая ошибка + «+N»; по клику — список всех (красные строки).
 * Клик по строке — перейти к месту исправления (проекция и режим редактора / блок размеров).
 * placement: 'up' — список открывается вверх (плавающая панель внизу экрана), 'down' — вниз (блок Actions).
 */
export function IssuesSummary({ placement = 'up', tabIndex }) {
  const { issues, focus } = useIssues();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  useEffect(() => {
    if (!issues.length) setOpen(false);
  }, [issues.length]);

  if (!issues.length) {
    return (
      <span className="issues issues--ok">
        <Icon name="check" size={14} strokeWidth={2.4} />
        No errors
      </span>
    );
  }

  return (
    <div className={`issues-wrap issues-wrap--${placement}`} ref={ref}>
      <button
        type="button"
        className={`issues ${open ? 'is-open' : ''}`}
        aria-expanded={open}
        tabIndex={tabIndex}
        onClick={() => setOpen(!open)}
        title={issues.map((i) => i.text).join('\n')}
      >
        <Icon name="alert" size={15} />
        <span className="issues-text">{issues[0].text}</span>
        {issues.length > 1 && <span className="issues-more">+{issues.length - 1}</span>}
        <Icon name="chevronDown" size={13} className="issues-chev" />
      </button>
      {open && (
        <div className="issues-pop" role="dialog" aria-label="Errors">
          <div className="issues-pop-head">
            Errors <span>{issues.length}</span>
          </div>
          <ul>
            {issues.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => {
                    focus(i);
                    setOpen(false);
                  }}
                >
                  <span className="issues-dot" />
                  <span className="issues-line">{i.text}</span>
                  <Icon name="arrowRight" size={13} className="issues-go" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
