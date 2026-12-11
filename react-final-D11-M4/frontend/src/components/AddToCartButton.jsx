import { useCart } from '../context/CartContext.js'

function AddToCartButton({ part }) {
  const { getQuantity, addToCart } = useCart()
  const inCart = getQuantity(part.id)

  if (part.stock === 0) {
    return (
      <button type="button" className="button" disabled>
        Нет в наличии
      </button>
    )
  }
  const limit = inCart >= part.stock
  return (
    <button
      type="button"
      className="button primary"
      disabled={limit}
      onClick={() => addToCart(part)}
    >
      {limit ? 'Весь остаток в корзине' : inCart > 0 ? `В корзине: ${inCart} · ещё` : 'В корзину'}
    </button>
  )
}

export default AddToCartButton
