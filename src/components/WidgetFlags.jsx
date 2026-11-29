import { useState } from 'react';
import { Checkbox } from './Controls.jsx';

// Флаги виджета: группы Available («галочка = включить») и Exclude («галочка = выключить»).
// Повторяет слой «Widget flags» из userscript.
const AVAILABLE = [
  ['IsGravityAvailable', 'Is gravity available'],
  ['IsLifestyleAvailable', 'Is lifestyle available'],
  ['IsHumanModeAvailable', 'Is human mode available'],
  ['LBAlwaysAvailable', 'LB Always Available', false],
];
const EXCLUDE = [
  ['ExcludeAR', 'Exclude AR'],
  ['ExcludeWFI', 'Exclude WFI'],
  ['ExcludeRoomView', 'Exclude RoomView', 'Отключить 3D комнату в виджете.'],
];
const DEFAULTS = Object.fromEntries([...AVAILABLE, ...EXCLUDE].map(([k]) => [k, false]));

export function WidgetFlags() {
  // мок: как на скриншоте, lifestyle и human mode включены (не по умолчанию → подсвечены)
  const [v, setV] = useState({ ...DEFAULTS, IsLifestyleAvailable: true, IsHumanModeAvailable: true });

  const group = (title, list) => (
    <div className="flags-group">
      <div className="ap-gtitle">{title}</div>
      {list.map(([k, label, help = true]) => (
        <Checkbox
          key={k}
          label={label}
          checked={v[k]}
          help={help}
          changed={v[k] !== DEFAULTS[k]}
          onChange={(c) => setV((p) => ({ ...p, [k]: c }))}
        />
      ))}
    </div>
  );

  return (
    <section className="card flags" aria-label="Widget flags">
      {group('Available', AVAILABLE)}
      {group('Exclude', EXCLUDE)}
    </section>
  );
}
