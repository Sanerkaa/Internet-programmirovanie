import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import Footer from './Footer.jsx'
import Header from './Header.jsx'
import { useCart } from '../context/CartContext.js'

// год вычисляется один раз при загрузке модуля, а не при каждой отрисовке
const currentYear = new Date().getFullYear()

function Layout() {
  const { pathname } = useLocation()
  const { count } = useCart()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    document.title = count > 0 ? `(${count}) ТехноМаркет` : 'ТехноМаркет'
  }, [count])

  return (
    <>
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer shopName="ТехноМаркет" year={currentYear} />
    </>
  )
}

export default Layout
