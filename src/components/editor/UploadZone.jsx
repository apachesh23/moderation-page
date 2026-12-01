import { useEffect, useRef, useState } from 'react';
import { Tooltip } from '../Tooltip.jsx';
import { Icon } from '../Icon.jsx';

/*
 * Загрузка изображений, логика как в оригинале:
 *   файл бросили или выбрали → полоса загрузки → появляется кнопка Upload (подтверждение).
 *   Пока не нажали Upload, картинка не добавлена: при обновлении страницы она пропадёт
 *   (поэтому, пока есть неподтверждённые файлы, браузер предупреждает при уходе со страницы).
 * Загрузка имитируется таймером.
 */
const fmtSize = (b) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export function UploadZone({ onUploaded }) {
  const [items, setItems] = useState([]);
  const [over, setOver] = useState(false);
  const inputRef = useRef(null);
  const timers = useRef({});

  useEffect(() => () => Object.values(timers.current).forEach(clearInterval), []);

  // предупреждение при уходе со страницы, пока есть неподтверждённые загрузки
  const pending = items.length > 0;
  useEffect(() => {
    if (!pending) return;
    const onBefore = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBefore);
    return () => window.removeEventListener('beforeunload', onBefore);
  }, [pending]);

  const addFiles = (files) => {
    const imgs = [...files].filter((f) => f.type.startsWith('image/'));
    imgs.forEach((file) => {
      const id = `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setItems((p) => [...p, { id, file, name: file.name, bytes: file.size, progress: 0, status: 'uploading' }]);
      timers.current[id] = setInterval(() => {
        setItems((p) =>
          p.map((it) => {
            if (it.id !== id) return it;
            const progress = Math.min(100, it.progress + 8 + Math.random() * 18);
            if (progress >= 100) {
              clearInterval(timers.current[id]);
              delete timers.current[id];
              return { ...it, progress: 100, status: 'ready' };
            }
            return { ...it, progress };
          }),
        );
      }, 180);
    });
  };

  const discard = (id) => {
    clearInterval(timers.current[id]);
    delete timers.current[id];
    setItems((p) => p.filter((it) => it.id !== id));
  };

  const confirm = (it) => {
    const url = URL.createObjectURL(it.file);
    const img = new Image();
    img.onload = () => {
      const ext = (it.name.split('.').pop() || 'img').toLowerCase().replace('jpg', 'jpeg');
      onUploaded({ id: it.id, src: url, ext, size: `${img.naturalWidth} × ${img.naturalHeight}`, isNew: true, fileName: it.name });
      setItems((p) => p.filter((x) => x.id !== it.id));
    };
    img.src = url;
  };

  const cur = items[0]; // в рамке показывается один файл, остальные ждут очереди
  const isFileDrag = (e) => e.dataTransfer.types.includes('Files');
  // файлы можно бросать и на зону Drop image, и на блок с текущими загрузками
  const fileDrop = {
    onDragOver: (e) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      setOver(true);
    },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setOver(false);
    },
    onDrop: (e) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      setOver(false);
      addFiles(e.dataTransfer.files);
    },
  };

  return (
    <div className="up">
      {/* одна рамка фиксированной высоты: меняется только содержимое (зона Drop ⇄ текущий файл) */}
      {!cur ? (
        <button type="button" className={`ed-drop ${over ? 'is-over' : ''}`} onClick={() => inputRef.current?.click()} {...fileDrop}>
          <Icon name="upload" size={16} />
          <span>Drop image or <b>Upload a file</b></span>
        </button>
      ) : (
        <div className={`ed-drop ed-drop--file ${over ? 'is-over' : ''}`} {...fileDrop}>
          <div className="up-row">
            <span className="up-name" title={cur.name}>{cur.name}</span>
            <span className="up-size">
              {fmtSize(cur.bytes)}
              {items.length > 1 && ` · 1/${items.length}`}
            </span>
            <Tooltip text="Discard" hint="Убрать файл из загрузки">
              <button type="button" className="ed-icon-btn up-x" aria-label={`Discard ${cur.name}`} onClick={() => discard(cur.id)}>
                <Icon name="x" size={12} />
              </button>
            </Tooltip>
          </div>
          {cur.status === 'uploading' ? (
            <div className="up-bar" role="progressbar" aria-valuenow={Math.round(cur.progress)} aria-valuemin={0} aria-valuemax={100} aria-label={`Uploading ${cur.name}`}>
              <span style={{ width: `${cur.progress}%` }} />
            </div>
          ) : (
            <button type="button" className="btn btn--primary up-confirm" onClick={() => confirm(cur)}>
              <Icon name="upload" size={13} />
              Upload
            </button>
          )}
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}
