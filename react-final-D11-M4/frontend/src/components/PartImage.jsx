// Фото запчасти или заглушка, если фото не загружено
function PartImage({ src, alt, className = '' }) {
  if (!src) {
    return (
      <div className={`part-image placeholder ${className}`} aria-hidden="true">
        нет фото
      </div>
    )
  }
  return <img className={`part-image ${className}`} src={src} alt={alt} loading="lazy" />
}

export default PartImage
