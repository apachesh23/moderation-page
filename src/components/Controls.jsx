import { useState } from 'react';
import { Icon } from './Icon.jsx';

// «?» с подсказкой по наведению/фокусу. Тексты подсказок в оригинале приходят со страницы, здесь заглушка.
export function Help({ tip = 'Подсказка из оригинала (текст подставится со страницы)', side = 'left' }) {
  return (
    <span className={`help help--${side}`} role="img" tabIndex={0} aria-label={tip} data-tip={tip}>
      ?
    </span>
  );
}

export function Checkbox({ label, checked, onChange, help, disabled, changed }) {
  return (
    <label className={`cbx ${changed ? 'is-changed' : ''} ${disabled ? 'is-disabled' : ''}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange?.(e.target.checked)} />
      <span>{label}</span>
      {help && <Help tip={typeof help === 'string' ? help : undefined} />}
    </label>
  );
}

// Поле с чипами: Enter / запятая добавляют, Backspace на пустом удаляет последний. Опционально кнопка «+».
export function TagInput({ id, value, onChange, placeholder, addButton = false }) {
  const [text, setText] = useState('');
  const add = () => {
    const t = text.trim();
    if (t && !value.includes(t)) onChange([...value, t]);
    setText('');
  };
  return (
    <div className="control tags">
      {value.map((v) => (
        <span key={v} className="pk-chip">
          <span className="pk-ellipsis">{v}</span>
          <button type="button" className="pk-chip-x" aria-label={`Remove ${v}`} onClick={() => onChange(value.filter((x) => x !== v))}>
            <Icon name="x" size={11} strokeWidth={2.2} />
          </button>
        </span>
      ))}
      <input
        id={id}
        value={text}
        placeholder={value.length ? '' : placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            add();
          } else if (e.key === 'Backspace' && !text && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
      />
      {addButton && (
        <button type="button" className="tags-add" aria-label="Add" onClick={add}>
          <Icon name="plus" size={13} strokeWidth={2.2} />
        </button>
      )}
    </div>
  );
}
