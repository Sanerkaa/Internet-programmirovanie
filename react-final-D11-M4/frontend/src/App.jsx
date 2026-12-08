import { Route, Routes } from 'react-router'
import RequireAuth from './components/RequireAuth.jsx'
import ShopLayout from './layouts/ShopLayout.jsx'
import StaffLayout from './layouts/StaffLayout.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import CatalogPage from './pages/shop/CatalogPage.jsx'
import PartPage from './pages/shop/PartPage.jsx'
import CartPage from './pages/shop/CartPage.jsx'
import CheckoutPage from './pages/shop/CheckoutPage.jsx'
import OrdersPage from './pages/shop/OrdersPage.jsx'
import OrderPage from './pages/shop/OrderPage.jsx'
import GaragePage from './pages/shop/GaragePage.jsx'
import ProfilePage from './pages/shop/ProfilePage.jsx'
import StaffOrdersPage from './pages/staff/StaffOrdersPage.jsx'
import StaffOrderPage from './pages/staff/StaffOrderPage.jsx'
import StaffPartsPage from './pages/staff/StaffPartsPage.jsx'
import StaffPartFormPage from './pages/staff/StaffPartFormPage.jsx'
import ReportsPage from './pages/staff/ReportsPage.jsx'

function App() {
  return (
    <Routes>
      {/* витрина покупателя */}
      <Route element={<ShopLayout />}>
        <Route index element={<CatalogPage />} />
        <Route path="parts/:id" element={<PartPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route element={<RequireAuth />}>
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderPage />} />
          <Route path="garage" element={<GaragePage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* рабочее место менеджера */}
      <Route element={<RequireAuth role="manager" />}>
        <Route path="staff" element={<StaffLayout />}>
          <Route index element={<StaffOrdersPage />} />
          <Route path="orders/:id" element={<StaffOrderPage />} />
          <Route path="parts" element={<StaffPartsPage />} />
          <Route path="parts/new" element={<StaffPartFormPage />} />
          <Route path="parts/:id" element={<StaffPartFormPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App
