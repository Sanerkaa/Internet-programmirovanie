import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import * as api from '../../api.js'
import Field from '../../components/Field.jsx'
import { useAuth } from '../../context/AuthContext.js'
import { useCart } from '../../context/CartContext.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useGarageCheck } from '../../hooks/useGarageCheck.js'
import { splitServerErrors } from '../../utils/fieldErrors.js'
import { formatPrice } from '../../utils/format.js'

const FIELDS = ['full_name', 'phone', 'address', 'comment', 'confirm_incompatible']

function validate(form) {
  const errors = {}
  if (form.full_name.trim().length < 3) errors.full_name = 'Укажите имя получателя.'
  if (!/^\+?[\d\s()-]{6,20}$/.test(form.phone.trim())) {
    errors.phone = 'Телефон: цифры, пробелы, скобки, дефис; например +7 900 123-45-67.'
  }
  if (form.address.trim().length < 5) errors.address = 'Укажите адрес доставки.'
  return errors
}

function CheckoutPage() {
  useDocumentTitle('Оформление заказа')
  const { user } = useAuth()
  const { items, total, clearCart } = useCart()
  const navigate = useNavigate()
  const incompatible = useGarageCheck(items)
  const [form, setForm] = useState({
    full_name: [user.first_name, user.last_name].filter(Boolean).join(' '),
    phone: '',
    address: '',
    comment: '',
    confirm_incompatible: false,
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState(null)
  const [sending, setSending] = useState(false)

  if (items.length === 0) {
    return (
      <div className="message">
        <h1>Корзина пуста</h1>
        <Link to="/" className="button">
          В каталог
        </Link>
      </div>
    )
  }

  function change(event) {
    const { name, type, value, checked } = event.target
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value })
  }

  async function submit(event) {
    event.preventDefault()
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSending(true)
    setServerError(null)
    try {
      const order = await api.createOrder({
        ...form,
        items: items.map(({ part, quantity }) => ({ part_id: part.id, quantity })),
      })
      clearCart()
      // replace: «Назад» со страницы заказа не вернёт на форму повторной отправки
      navigate(`/orders/${order.id}`, { replace: true, state: { created: true } })
    } catch (error) {
      const { fields, rest } = splitServerErrors(error, FIELDS)
      setErrors(fields)
      setServerError(rest)
      setSending(false)
    }
  }

  const unfitNames = items.filter(({ part }) => incompatible.has(part.id)).map(({ part }) => part.name)
  const needConfirm = unfitNames.length > 0 || errors.confirm_incompatible

  return (
    <div className="checkout">
      <form className="form card" onSubmit={submit} noValidate>
        <h1>Оформление заказа</h1>
        {serverError && (
          <p className="alert" role="alert">
            {serverError}
          </p>
        )}
        <Field label="Получатель" name="full_name" autoComplete="name" value={form.full_name}
          onChange={change} error={errors.full_name} />
        <Field label="Телефон" name="phone" type="tel" autoComplete="tel" value={form.phone}
          onChange={change} error={errors.phone} placeholder="+7 900 123-45-67" />
        <Field label="Адрес доставки" name="address" autoComplete="street-address"
          value={form.address} onChange={change} error={errors.address} />
        <Field label="Комментарий" error={errors.comment}>
          <textarea name="comment" rows="3" value={form.comment} onChange={change} />
        </Field>

        {needConfirm && (
          <div className="confirm-box">
            {unfitNames.length > 0 && (
              <p className="warning">
                Не подходят ни к одной машине из гаража: {unfitNames.join(', ')}.
              </p>
            )}
            <label className="checkbox">
              <input type="checkbox" name="confirm_incompatible"
                checked={form.confirm_incompatible} onChange={change} />
              Понимаю, заказываю эти запчасти сознательно
            </label>
            {errors.confirm_incompatible && (
              <small className="error">{errors.confirm_incompatible}</small>
            )}
          </div>
        )}

        <button type="submit" className="button primary" disabled={sending}>
          {sending ? 'Отправляем…' : `Подтвердить заказ на ${formatPrice(total)}`}
        </button>
      </form>

      <aside className="card">
        <h2>Ваш заказ</h2>
        <ul className="summary">
          {items.map(({ part, quantity }) => (
            <li key={part.id}>
              {part.name} × {quantity} — {formatPrice(part.price * quantity)}
            </li>
          ))}
        </ul>
        <p>
          Итого: <strong>{formatPrice(total)}</strong>
        </p>
      </aside>
    </div>
  )
}

export default CheckoutPage
