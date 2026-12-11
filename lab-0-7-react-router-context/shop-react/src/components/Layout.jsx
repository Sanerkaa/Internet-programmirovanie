import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import Footer from './Footer.jsx'
import Header from './Header.jsx'

// год вычисляется один раз при загрузке модуля, а не при каждой отрисовке
const currentYear = new Date().getFullYear()

function Layout() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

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
