import { Link } from 'react-router'
import PartImage from '../../components/PartImage.jsx'
import { useCart } from '../../context/CartContext.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useGarageCheck } from '../../hooks/useGarageCheck.js'
import { formatPrice } from '../../utils/format.js'

function CartPage() {
  useDocumentTitle('Корзина')
  const { items, total, setQuantity, removeFromCart } = useCart()
  const incompatible = useGarageCheck(items)

  if (items.length === 0) {
    return (
      <div className="message">
        <h1>Корзина пуста</h1>
        <Link to="/" className="button">
          В каталог
        </Link>
      </div>
    )
  }

  return (
    <div>
      <h1>Корзина</h1>
      <ul className="cart-list">
        {items.map(({ part, quantity }) => (
          <li key={part.id} className="cart-item card">
            <PartImage src={part.image} alt={part.name} className="thumb" />
            <div className="grow">
              <Link to={`/parts/${part.id}`}>{part.name}</Link>
              <p className="muted">
                {part.article} · {formatPrice(part.price)} за шт.
              </p>
              {incompatible.has(part.id) && (
                <p className="warning">Не подходит ни к одной машине из вашего гаража</p>
              )}
            </div>
            <div className="quantity">
              <button type="button" className="button" aria-label="Меньше"
                onClick={() => setQuantity(part.id, quantity - 1)}>
                −
              </button>
              <span aria-label="Количество">{quantity}</span>
              <button type="button" className="button" aria-label="Больше"
                disabled={quantity >= part.stock}
                onClick={() => setQuantity(part.id, quantity + 1)}>
                +
              </button>
            </div>
            <strong className="price">{formatPrice(part.price * quantity)}</strong>
            <button type="button" className="link-button" onClick={() => removeFromCart(part.id)}>
              Удалить
            </button>
          </li>
        ))}
      </ul>
      <div className="cart-total">
        <p>
          Итого: <strong className="price big">{formatPrice(total)}</strong>
        </p>
        <Link to="/checkout" className="button primary">
          Оформить заказ
        </Link>
      </div>
    </div>
  )
}

export default CartPage
