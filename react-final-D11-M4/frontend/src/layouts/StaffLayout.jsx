import { Suspense } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import ErrorBoundary from '../components/ErrorBoundary.jsx'
import { Loading } from '../components/StateMessage.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import { useAuth } from '../context/AuthContext.js'

function StaffLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()

  return (
    <div className="app staff">
      <header className="header">
        <Link to="/staff" className="logo">
          АвтоДеталь · персонал
        </Link>
        <nav className="nav">
          <NavLink to="/staff" end>
            Заказы
          </NavLink>
          <NavLink to="/staff/parts">Запчасти</NavLink>
          <NavLink to="/staff/reports">Отчёты</NavLink>
          <NavLink to="/">Витрина</NavLink>
          <span className="muted">{user.username}</span>
          <button type="button" className="link-button" onClick={logout}>
            Выйти
          </button>
          <ThemeToggle />
        </nav>
      </header>
      <main className="main">
        <ErrorBoundary key={location.pathname}>
          {/* страница грузится отдельным файлом — шапка остаётся на месте */}
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  )
}

export default StaffLayout
