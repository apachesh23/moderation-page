// Заглушка-превью товара (серьга) для мок-товара без картинок.
export function EarringThumb({ dark = false, size = 40 }) {
  return (
    <svg width={size * 0.3} height={size} viewBox="0 0 14 48" aria-hidden="true">
      <circle cx="7" cy="6" r="5" fill="#3A3330" stroke={dark ? '#8C7B5E' : 'none'} />
      <path d="M7 11v8" stroke="#B9A98F" />
      <circle cx="7" cy="24" r="5" fill={dark ? '#EEE7DB' : '#E2D8C6'} />
      <path d="M7 29v8" stroke="#B9A98F" />
      <circle cx="7" cy="42" r="5" fill={dark ? '#EEE7DB' : '#E2D8C6'} />
    </svg>
  );
}

// Превью: реальная картинка (вписана целиком) или SVG-заглушка.
export function Thumb({ src, dark, size = 40, alt = '' }) {
  if (!src) return <EarringThumb dark={dark} size={size} />;
  return <img className="thumb-img" src={src} alt={alt} loading="lazy" draggable={false} />;
}
