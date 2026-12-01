import { Icon } from '../Icon.jsx';
import { Tooltip } from '../Tooltip.jsx';

/*
 * Плавающая панель режима Crop / Rotate (внизу холста по центру).
 * Поворот мышью: зажать правую кнопку и вести; с Shift — шагом 15°.
 */
export function CropToolbar({ edit, onEdit, onAutoCrop, autoBusy, canAuto, lock, locked, onToggleLock, onReset }) {
  const rot = Math.round(edit.rot * 10) / 10;
  const turn = (d) => onEdit({ rot: normDeg(edit.rot + d) });

  return (
    <div className="crop-bar" role="toolbar" aria-label="Crop / Rotate tools">
      <Tooltip text="Auto Crop" hint={canAuto ? 'Обрезать пустые края вокруг продукта' : 'Нет файла в этом моке'}>
        <button type="button" className="crop-btn" onClick={onAutoCrop} disabled={!canAuto || autoBusy}>
          <Icon name="autocrop" size={15} />
          {autoBusy ? 'Cropping…' : 'Auto Crop'}
        </button>
      </Tooltip>
      <Tooltip text="Crop Lock" hint={lock ? `Рамка в пропорции из размеров товара (W:H ${lock.label})` : 'Нужны Width и Height в размерах товара'}>
        <button
          type="button"
          className={`crop-btn ${locked ? 'is-on' : ''}`}
          aria-pressed={locked}
          onClick={onToggleLock}
          disabled={!lock}
          aria-label="Crop Lock"
        >
          <Icon name={locked ? 'lock' : 'unlock'} size={15} />
          {lock ? <span className="crop-ratio">{lock.label}</span> : 'Lock'}
        </button>
      </Tooltip>

      <span className="crop-sep" />

      <Tooltip text="Flip horizontal" hint="Отразить по горизонтали">
        <button type="button" className={`crop-btn crop-btn--icon ${edit.fx ? 'is-on' : ''}`} aria-pressed={edit.fx} aria-label="Flip horizontal" onClick={() => onEdit({ fx: !edit.fx })}>
          <Icon name="flipH" size={16} />
        </button>
      </Tooltip>
      <Tooltip text="Flip vertical" hint="Отразить по вертикали">
        <button type="button" className={`crop-btn crop-btn--icon ${edit.fy ? 'is-on' : ''}`} aria-pressed={edit.fy} aria-label="Flip vertical" onClick={() => onEdit({ fy: !edit.fy })}>
          <Icon name="flipV" size={16} />
        </button>
      </Tooltip>

      <span className="crop-sep" />

      <Tooltip text="Rotate 90° left">
        <button type="button" className="crop-btn crop-btn--icon" aria-label="Rotate 90° left" onClick={() => turn(-90)}>
          <Icon name="rotateCcw" size={16} />
        </button>
      </Tooltip>
      <Tooltip text="Rotate 90° right">
        <button type="button" className="crop-btn crop-btn--icon" aria-label="Rotate 90° right" onClick={() => turn(90)}>
          <Icon name="rotateCw" size={16} />
        </button>
      </Tooltip>
      <Tooltip text="Rotate 180°">
        <button type="button" className="crop-btn" aria-label="Rotate 180°" onClick={() => turn(180)}>
          180°
        </button>
      </Tooltip>
      <Tooltip text="Угол поворота" hint="Или ПКМ на холсте и вести мышь (Shift — шагом 15°)">
      <label className="crop-rot">
        <span className="sr-only">Rotation, degrees</span>
        <input
          type="number"
          step="1"
          value={rot}
          onChange={(e) => onEdit({ rot: normDeg(Number(e.target.value) || 0) })}
        />
        <span aria-hidden="true">°</span>
      </label>
      </Tooltip>

      <span className="crop-sep" />

      <Tooltip text="Reset" hint="Сбросить кроп, поворот и отражение">
        <button type="button" className="crop-btn crop-btn--icon crop-btn--danger" aria-label="Reset crop and rotation" onClick={onReset}>
          <Icon name="reset" size={15} />
        </button>
      </Tooltip>
    </div>
  );
}

// угол в диапазоне (-180, 180]
export function normDeg(d) {
  let r = ((d % 360) + 360) % 360;
  if (r > 180) r -= 360;
  return Math.round(r * 10) / 10;
}
