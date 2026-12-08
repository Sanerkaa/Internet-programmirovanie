// Ошибка загрузки с кнопкой «Повторить»
export function ErrorMessage({ error, onRetry }) {
  return (
    <div className="message" role="alert">
      <p>Не удалось загрузить данные. {error?.message}</p>
      {onRetry && (
        <button type="button" className="button" onClick={onRetry}>
          Повторить
        </button>
      )}
    </div>
  )
}

export function Loading({ text = 'Загрузка…' }) {
  return (
    <p className="message" aria-live="polite">
      {text}
    </p>
  )
}
