import { useState } from 'react'
import Field from '../../components/Field.jsx'
import { useAuth } from '../../context/AuthContext.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { splitServerErrors } from '../../utils/fieldErrors.js'

const FIELDS = ['email', 'first_name', 'last_name']

function ProfilePage() {
  useDocumentTitle('Профиль')
  const { user, updateProfile } = useAuth()
  const [form, setForm] = useState({
    email: user.email, first_name: user.first_name, last_name: user.last_name,
  })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState(null)
  const [sending, setSending] = useState(false)

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
    setMessage(null)
  }

  async function submit(event) {
    event.preventDefault()
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) {
      setErrors({ email: 'Неверный формат почты.' })
      return
    }
    setSending(true)
    setErrors({})
    try {
      await updateProfile(form)
      setMessage({ ok: true, text: 'Профиль сохранён.' })
    } catch (error) {
      const { fields, rest } = splitServerErrors(error, FIELDS)
      setErrors(fields)
      if (rest) setMessage({ ok: false, text: rest })
    } finally {
      setSending(false)
    }
  }

  return (
    <form className="form card narrow" onSubmit={submit} noValidate>
      <h1>Профиль</h1>
      <p className="muted">
        Логин: <strong>{user.username}</strong>
        {user.is_manager && ' · менеджер'}
      </p>
      {message && (
        <p className={message.ok ? 'success' : 'alert'} role="status">
          {message.text}
        </p>
      )}
      <Field label="Эл. почта" name="email" type="email" value={form.email} onChange={change}
        error={errors.email} />
      <Field label="Имя" name="first_name" value={form.first_name} onChange={change}
        error={errors.first_name} />
      <Field label="Фамилия" name="last_name" value={form.last_name} onChange={change}
        error={errors.last_name} />
      <button type="submit" className="button primary" disabled={sending}>
        {sending ? 'Сохраняем…' : 'Сохранить'}
      </button>
    </form>
  )
}

export default ProfilePage
