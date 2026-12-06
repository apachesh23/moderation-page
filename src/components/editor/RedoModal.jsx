import { useEffect, useRef } from 'react';
import { Icon } from '../Icon.jsx';
import { Thumb } from './Thumb.jsx';

/*
 * Подтверждение Manual re-do: картинка уходит на таск Image Background Removal, продукт получает статус New.
 * Компактно: миниатюра, имя файла, что произойдёт, две кнопки.
 */
export function RedoModal({ image, onClose, onConfirm }) {
  const confirmRef = useRef(null);

  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const file = image.src ? decodeURIComponent(image.src.split('/').pop()) : `image.${image.ext}`;

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal redo-modal" role="dialog" aria-modal="true" aria-labelledby="redo-title">
        <header className="modal-head">
          <h2 id="redo-title">Manual re-do</h2>
          <button type="button" className="ed-icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="x" size={16} />
          </button>
        </header>

        <div className="modal-body redo">
          {/* превью + под ним формат и размер */}
          <figure className="redo-fig">
            <div className="redo-preview">
              <Thumb src={image.src} size={120} />
            </div>
            <figcaption className="redo-cap">
              .{image.ext}
              {image.size && <span> · {image.size}</span>}
            </figcaption>
          </figure>
          <div className="redo-info">
            <div className="redo-file" title={file}>
              {file}
            </div>
            <ul className="redo-steps">
              <li>
                Изображение уйдёт на таск <b>Image Background Removal</b>
              </li>
              <li>
                Продукт получит статус <b>New</b>
              </li>
            </ul>
          </div>
        </div>

        <footer className="modal-foot">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button ref={confirmRef} type="button" className="btn btn--primary" onClick={onConfirm}>
            <Icon name="redo" size={14} />
            Send
          </button>
        </footer>
      </div>
    </div>
  );
}
