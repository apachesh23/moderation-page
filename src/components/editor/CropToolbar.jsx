import { Icon } from '../Icon.jsx';

/*
 * Плавающая панель режима Crop / Rotate (внизу холста по центру).
 * Поворот мышью: зажать правую кнопку и вести; с Shift — шагом 15°.
 */
export function CropToolbar({ edit, onEdit, onAutoCrop, autoBusy, canAuto, lock, locked, onToggleLock, onReset }) {
  const rot = Math.round(edit.rot * 10) / 10;
  const turn = (d) => onEdit({ rot: normDeg(edit.rot + d) });

  return (
    <div className="crop-bar" role="toolbar" aria-label="Crop / Rotate tools">
      <button type="button" className="crop-btn" onClick={onAutoCrop} disabled={!canAuto || autoBusy} title={canAuto ? 'Обрезать пустые края' : 'Нет файла в этом моке'}>
        <Icon name="autocrop" size={15} />
        {autoBusy ? 'Cropping…' : 'Auto Crop'}
      </button>
      <button
        type="button"
        className={`crop-btn ${locked ? 'is-on' : ''}`}
        aria-pressed={locked}
        onClick={onToggleLock}
        disabled={!lock}
        aria-label="Crop Lock"
        title={lock ? `Crop Lock: пропорция из размеров товара (W:H ${lock.label})` : 'Crop Lock: нужны Width и Height в размерах товара'}
      >
        <Icon name={locked ? 'lock' : 'unlock'} size={15} />
        {lock ? <span className="crop-ratio">{lock.label}</span> : 'Lock'}
      </button>

      <span className="crop-sep" />

      <button type="button" className={`crop-btn crop-btn--icon ${edit.fx ? 'is-on' : ''}`} aria-pressed={edit.fx} aria-label="Flip horizontal" title="Flip horizontal" onClick={() => onEdit({ fx: !edit.fx })}>
        <Icon name="flipH" size={16} />
      </button>
      <button type="button" className={`crop-btn crop-btn--icon ${edit.fy ? 'is-on' : ''}`} aria-pressed={edit.fy} aria-label="Flip vertical" title="Flip vertical" onClick={() => onEdit({ fy: !edit.fy })}>
        <Icon name="flipV" size={16} />
      </button>

      <span className="crop-sep" />

      <button type="button" className="crop-btn crop-btn--icon" aria-label="Rotate 90° left" title="Rotate 90° left" onClick={() => turn(-90)}>
        <Icon name="rotateCcw" size={16} />
      </button>
      <button type="button" className="crop-btn crop-btn--icon" aria-label="Rotate 90° right" title="Rotate 90° right" onClick={() => turn(90)}>
        <Icon name="rotateCw" size={16} />
      </button>
      <button type="button" className="crop-btn" aria-label="Rotate 180°" title="Rotate 180°" onClick={() => turn(180)}>
        180°
      </button>
      <label className="crop-rot" title="Rotation">
        <span className="sr-only">Rotation, degrees</span>
        <input
          type="number"
          step="1"
          value={rot}
          onChange={(e) => onEdit({ rot: normDeg(Number(e.target.value) || 0) })}
        />
        <span aria-hidden="true">°</span>
      </label>

      <span className="crop-sep" />

      <button type="button" className="crop-btn crop-btn--icon crop-btn--danger" aria-label="Reset crop and rotation" title="Reset" onClick={onReset}>
        <Icon name="reset" size={15} />
      </button>
    </div>
  );
}

// угол в диапазоне (-180, 180]
export function normDeg(d) {
  let r = ((d % 360) + 360) % 360;
  if (r > 180) r -= 360;
  return Math.round(r * 10) / 10;
}
