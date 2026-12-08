import { cloneElement, useId } from 'react'

// Поле формы: подпись (<label>), само поле и ошибка под ним.
// children — свой элемент вместо <input> (select, textarea); id подставляется сам.
function Field({ label, error, hint, children, ...inputProps }) {
  const id = useId()
  const errorId = `${id}-error`
  const control = children ?? <input {...inputProps} />
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {cloneElement(control, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error ? errorId : undefined,
      })}
      {hint && !error && <small className="hint">{hint}</small>}
      {error && (
        <small className="error" id={errorId}>
          {error}
        </small>
      )}
    </div>
  )
}

export default Field
