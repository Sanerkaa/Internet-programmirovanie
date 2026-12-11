import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import Field from '../components/Field.jsx'
import { useAuth } from '../context/AuthContext.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { splitServerErrors } from '../utils/fieldErrors.js'

const FIELDS = ['username', 'email', 'first_name', 'last_name', 'password']

function validate(form) {
  const errors = {}
  if (!form.username.trim()) errors.username = 'Придумайте логин.'
  if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) errors.email = 'Неверный формат почты.'
  if (form.password.length < 8) errors.password = 'Пароль — не короче 8 символов.'
  if (form.password !== form.password2) errors.password2 = 'Пароли не совпадают.'
  return errors
}

function RegisterPage() {
  useDocumentTitle('Регистрация')
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    username: '', email: '', first_name: '', last_name: '', password: '', password2: '',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState(null)
  const [sending, setSending] = useState(false)

  if (user && !sending) {
    return <Navigate to="/" replace />
  }

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  async function submit(event) {
    event.preventDefault()
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSending(true)
    setServerError(null)
    try {
      const { password2: _, ...data } = form
      await register({ ...data, username: data.username.trim() })
      navigate('/garage', { replace: true })
    } catch (error) {
      const { fields, rest } = splitServerErrors(error, FIELDS)
      setErrors(fields)
      setServerError(rest)
      setSending(false)
    }
  }

  return (
    <form className="form card narrow" onSubmit={submit} noValidate>
      <h1>Регистрация</h1>
      {serverError && (
        <p className="alert" role="alert">
          {serverError}
        </p>
      )}
      <Field label="Логин" name="username" autoComplete="username" value={form.username}
        onChange={change} error={errors.username} />
      <Field label="Эл. почта" name="email" type="email" autoComplete="email" value={form.email}
        onChange={change} error={errors.email} />
      <div className="row">
        <Field label="Имя" name="first_name" autoComplete="given-name" value={form.first_name}
          onChange={change} error={errors.first_name} />
        <Field label="Фамилия" name="last_name" autoComplete="family-name" value={form.last_name}
          onChange={change} error={errors.last_name} />
      </div>
      <Field label="Пароль" name="password" type="password" autoComplete="new-password"
        value={form.password} onChange={change} error={errors.password}
        hint="Не короче 8 символов, не только цифры" />
      <Field label="Пароль ещё раз" name="password2" type="password" autoComplete="new-password"
        value={form.password2} onChange={change} error={errors.password2} />
      <button type="submit" className="button primary" disabled={sending}>
        {sending ? 'Создаём…' : 'Зарегистрироваться'}
      </button>
      <p>
        Уже есть аккаунт? <Link to="/login">Войдите</Link>
      </p>
    </form>
  )
}

export default RegisterPage
