import { useEffect, useRef } from 'react';
import { Icon } from '../Icon.jsx';
import { Thumb } from './Thumb.jsx';

/*
 * Подтверждение Manual re-do: отправка изображения на таск Image Background Removal.
 * В оригинале был простой alert. Здесь превью картинки, её данные и явное подтверждение.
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
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="redo-title">
        <header className="modal-head">
          <h2 id="redo-title">Send to Image Background Removal</h2>
          <button type="button" className="ed-icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="x" size={16} />
          </button>
        </header>

        <div className="modal-body redo">
          <div className="redo-preview">
            <Thumb src={image.src} size={220} />
          </div>
          <div className="redo-info">
            <p className="redo-text">
              Изображение будет отправлено на таск <b>Image Background Removal</b>. Результат появится в списке изображений после обработки.
            </p>
            <dl className="redo-meta">
              <div><dt>File</dt><dd title={file}>{file}</dd></div>
              <div><dt>Format</dt><dd>.{image.ext}</dd></div>
              <div><dt>Size</dt><dd>{image.size}</dd></div>
              {image.original && <div><dt>Mark</dt><dd>Original</dd></div>}
            </dl>
          </div>
        </div>

        <footer className="modal-foot">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button ref={confirmRef} type="button" className="btn btn--primary" onClick={onConfirm}>
            <Icon name="redo" size={14} />
            Send to Background Removal
          </button>
        </footer>
      </div>
    </div>
  );
}
