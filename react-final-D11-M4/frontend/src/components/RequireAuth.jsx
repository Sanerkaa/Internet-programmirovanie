import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../context/AuthContext.js'
import ForbiddenPage from '../pages/ForbiddenPage.jsx'

// Защищённые маршруты: без входа — на /login с возвратом туда, куда шёл;
// role="manager" — только персонал, покупатель видит «Нет доступа».
function RequireAuth({ role }) {
  const { user, status } = useAuth()
  const location = useLocation()

  // пока проверяем сохранённый токен, ничего не решаем — иначе вошедшего «выбросит»
  if (status === 'checking') {
    return <p className="message">Проверяем вход…</p>
  }
  if (user === null) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  if (role === 'manager' && !user.is_manager) {
    return <ForbiddenPage />
  }
  return <Outlet />
}

export default RequireAuth
