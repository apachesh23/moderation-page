import { useState } from 'react';
import { Tooltip } from '../Tooltip.jsx';
import { Icon } from '../Icon.jsx';
import { Thumb } from './Thumb.jsx';
import { ProjectionPicker } from './ProjectionPicker.jsx';
import { UploadZone } from './UploadZone.jsx';
import { DRAG_TYPE } from './dnd.js';

/*
 * Левая колонка редактора: проекции (одна строка + поповер «All sides»), список изображений, загрузка.
 * Source URL — в блоке Actions: он нужен всегда, а эту панель можно скрыть.
 * Изображения — все списком со скроллом. Их можно перетаскивать в проекции и на холст,
 * или дважды кликнуть — картинка встанет в текущую проекцию.
 */
export function EditorSidebar({ images, projections, projection, onProjection, onAssign, onRemoveProjection, onRedo, onUploaded, onHoverImage }) {
  const [selectedImg, setSelectedImg] = useState(images[0]?.id);
  const [dragging, setDragging] = useState(null);

  return (
    <aside className={`ed-side ${dragging ? 'is-dragging' : ''}`} aria-label="Projections and images">
      {/* --- Projections --- */}
      <div className="ed-sec">
        <div className="ed-sec-head">
          <span className="sec">Projections</span>
        </div>
        <ProjectionPicker
          value={projection}
          onChange={onProjection}
          projections={projections}
          onAssign={onAssign}
          onRemove={onRemoveProjection}
        />
      </div>

      {/* --- Source images --- */}
      <div className="ed-sec ed-sec--grow">
        <div className="ed-sec-head">
          <span className="sec">
            Images <span className="ed-count">{images.length}</span>
          </span>
        </div>

        {/* просмотр закрывается, только когда курсор ушёл из списка целиком: промежутки между строками его не сбрасывают */}
        <span id="ed-imgs-hint" className="sr-only">Двойной клик — поставить в текущую проекцию</span>
        <ul className="ed-imgs" onMouseLeave={() => onHoverImage?.(null)}>
          {images.map((img) => {
            const file = img.fileName ?? (img.src ? decodeURIComponent(img.src.split('/').pop()) : `image.${img.ext}`);
            return (
              <li
                key={img.id}
                className={`ed-img ${selectedImg === img.id ? 'is-active' : ''} ${dragging === img.id ? 'is-dragged' : ''}`}
                draggable
                onMouseEnter={() => !dragging && onHoverImage?.(img)}
                onFocus={() => onHoverImage?.(img)}
                onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onHoverImage?.(null)}
                onDragStart={(e) => {
                  onHoverImage?.(null);
                  e.dataTransfer.setData(DRAG_TYPE, img.id);
                  e.dataTransfer.effectAllowed = 'copy';
                  setDragging(img.id);
                }}
                onDragEnd={() => setDragging(null)}
              >
                <button
                  type="button"
                  className="ed-img-main"
                  onClick={() => setSelectedImg(img.id)}
                  // двойной клик — поставить картинку в текущую проекцию (альтернатива перетаскиванию)
                  onDoubleClick={() => {
                    onHoverImage?.(null);
                    onAssign(img.id, projection);
                  }}
                  aria-pressed={selectedImg === img.id}
                  aria-describedby="ed-imgs-hint"
                >
                  <span className="ed-img-thumb">
                    <Thumb src={img.src} size={40} />
                    {img.original && <span className="ed-badge">Original</span>}
                    {img.isNew && <span className="ed-badge ed-badge--new">New</span>}
                  </span>
                  <span className="ed-img-text">
                    <span className="ed-img-ext">.{img.ext}</span>
                    <span className="ed-img-size">{img.size}</span>
                    {img.redo && <span className="ed-img-status">In BG removal</span>}
                  </span>
                </button>
                <span className="ed-img-actions">
                  <Tooltip text="Manual re-do" hint={img.redo ? 'Уже отправлено на Background Removal' : 'Отправить на таск Image Background Removal'}>
                    <button type="button" className="ed-icon-btn" aria-label="Manual re-do" disabled={!!img.redo} onClick={() => onRedo(img)}>
                      <Icon name="redo" size={14} />
                    </button>
                  </Tooltip>
                  <Tooltip text="Download" hint={img.src ? file : 'Нет файла в этом моке'}>
                    {img.src ? (
                      <a className="ed-icon-btn" href={img.src} download={file} aria-label={`Download ${file}`}>
                        <Icon name="download" size={14} />
                      </a>
                    ) : (
                      <button type="button" className="ed-icon-btn" disabled aria-label="Download">
                        <Icon name="download" size={14} />
                      </button>
                    )}
                  </Tooltip>
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* --- Upload --- */}
      <div className="ed-sec ed-sec--foot">
        <UploadZone onUploaded={onUploaded} />
      </div>
    </aside>
  );
}
