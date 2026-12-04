import { useCart } from '../context/CartContext.js'
import { formatPrice } from '../utils/format.js'

function Header() {
  const { count, total } = useCart()

  return (
    <header className="header">
      <h1>ТехноМаркет</h1>
      <div className="header-cart">
        {count > 0 ? `Корзина: ${count} шт. на ${formatPrice(total)}` : 'Корзина пуста'}
      </div>
    </header>
  )
}

export default Header
