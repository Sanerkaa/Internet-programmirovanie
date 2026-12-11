import { Link, NavLink, Outlet, useLocation } from 'react-router'
import ErrorBoundary from '../components/ErrorBoundary.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import { useAuth } from '../context/AuthContext.js'
import { useCart } from '../context/CartContext.js'

function ShopLayout() {
  const { user, logout } = useAuth()
  const { count } = useCart()
  const location = useLocation()

  return (
    <div className="app">
      <header className="header">
        <Link to="/" className="logo">
          АвтоДеталь
        </Link>
        <nav className="nav">
          <NavLink to="/" end>
            Каталог
          </NavLink>
          <NavLink to="/cart">
            Корзина{count > 0 && <span className="badge">{count}</span>}
          </NavLink>
          {user ? (
            <>
              <NavLink to="/garage">Гараж</NavLink>
              <NavLink to="/orders">Заказы</NavLink>
              <NavLink to="/profile">{user.username}</NavLink>
              {user.is_manager && <NavLink to="/staff">Рабочее место</NavLink>}
              <button type="button" className="link-button" onClick={logout}>
                Выйти
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login">Вход</NavLink>
              <NavLink to="/register">Регистрация</NavLink>
            </>
          )}
          <ThemeToggle />
        </nav>
      </header>
      <main className="main">
        {/* key — после ошибки переход на другую страницу сбрасывает границу */}
        <ErrorBoundary key={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <footer className="footer">АвтоДеталь — запчасти с проверкой по гаражу</footer>
    </div>
  )
}

export default ShopLayout
