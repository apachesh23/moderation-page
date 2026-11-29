import { useId } from 'react';
import { Picker } from './Picker.jsx';

// Обёртка поля. Подпись видна только в placeholder (как в оригинале), для скринридеров остаётся скрытый label.
function Wrap({ label, id, hint, className = '', children }) {
  return (
    <div className={`field ${className}`}>
      <label id={`${id}-label`} htmlFor={id} className="sr-only">
        {label}
      </label>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

export function TextField({ label, value, onChange, placeholder, hint, className }) {
  const id = useId();
  return (
    <Wrap label={label} id={id} hint={hint} className={className}>
      <input
        id={id}
        className="control"
        value={value}
        placeholder={placeholder ?? label}
        onChange={(e) => onChange?.(e.target.value)}
      />
    </Wrap>
  );
}

export function PickerField({ label, placeholder, className, hint, ...pickerProps }) {
  const id = useId();
  return (
    <Wrap label={label} id={id} hint={hint} className={className}>
      <Picker labelId={`${id}-label`} placeholder={placeholder ?? label} {...pickerProps} />
    </Wrap>
  );
}
