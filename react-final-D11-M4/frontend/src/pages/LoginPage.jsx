import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import Field from '../components/Field.jsx'
import { useAuth } from '../context/AuthContext.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

function LoginPage() {
  useDocumentTitle('Вход')
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ username: '', password: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState(null)
  const [sending, setSending] = useState(false)

  const from = location.state?.from

  if (user && !sending) {
    return <Navigate to={from ?? '/'} replace />
  }

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  async function submit(event) {
    event.preventDefault()
    const found = {}
    if (!form.username.trim()) found.username = 'Введите логин.'
    if (!form.password) found.password = 'Введите пароль.'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSending(true)
    setServerError(null)
    try {
      const me = await login(form.username.trim(), form.password)
      // менеджер сразу попадает в рабочее место, покупатель — туда, откуда пришёл
      navigate(from ?? (me.is_manager ? '/staff' : '/'), { replace: true })
    } catch (error) {
      setServerError(error.status === 401 ? 'Неверный логин или пароль.' : error.message)
      setSending(false)
    }
  }

  return (
    <form className="form card narrow" onSubmit={submit} noValidate>
      <h1>Вход</h1>
      {serverError && (
        <p className="alert" role="alert">
          {serverError}
        </p>
      )}
      <Field
        label="Логин"
        name="username"
        autoComplete="username"
        value={form.username}
        onChange={change}
        error={errors.username}
      />
      <Field
        label="Пароль"
        name="password"
        type="password"
        autoComplete="current-password"
        value={form.password}
        onChange={change}
        error={errors.password}
      />
      <button type="submit" className="button primary" disabled={sending}>
        {sending ? 'Входим…' : 'Войти'}
      </button>
      <p>
        Нет аккаунта? <Link to="/register">Зарегистрируйтесь</Link>
      </p>
    </form>
  )
}

export default LoginPage
