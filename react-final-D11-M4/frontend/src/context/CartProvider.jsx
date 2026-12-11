import { useEffect, useState } from 'react'
import { CartContext } from './CartContext.js'

const CART_KEY = 'autodetal-cart'

// В корзине — снимок запчасти (название, цена, остаток, фото) для показа.
// При оформлении сервер всё равно берёт цены и остатки из базы.
function loadCart() {
  try {
    const items = JSON.parse(localStorage.getItem(CART_KEY) ?? '[]')
    return Array.isArray(items) ? items : []
  } catch {
    return []
  }
}

function snapshot(part) {
  const { id, name, article, price, stock, image } = part
  return { id, name, article, price, stock, image }
}

function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart)

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(items))
  }, [items])

  const count = items.reduce((sum, item) => sum + item.quantity, 0)
  const total = items.reduce((sum, item) => sum + item.part.price * item.quantity, 0)

  function getQuantity(partId) {
    return items.find((item) => item.part.id === partId)?.quantity ?? 0
  }

  function addToCart(part) {
    setItems((prev) => {
      const existing = prev.find((item) => item.part.id === part.id)
      if (existing) {
        return prev.map((item) =>
          item.part.id === part.id
            ? { part: snapshot(part), quantity: Math.min(item.quantity + 1, part.stock) }
            : item,
        )
      }
      return [...prev, { part: snapshot(part), quantity: 1 }]
    })
  }

  function setQuantity(partId, quantity) {
    setItems((prev) =>
      prev
        .map((item) =>
          item.part.id === partId
            ? { ...item, quantity: Math.min(Math.max(quantity, 0), item.part.stock) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    )
  }

  function removeFromCart(partId) {
    setItems((prev) => prev.filter((item) => item.part.id !== partId))
  }

  function clearCart() {
    setItems([])
  }

  const value = { items, count, total, getQuantity, addToCart, setQuantity, removeFromCart, clearCart }
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export default CartProvider
