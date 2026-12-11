import { createContext, useContext } from 'react'

export const CartContext = createContext(null)

export function useCart() {
  const value = useContext(CartContext)
  if (value === null) {
    throw new Error('useCart() нужно вызывать внутри <CartProvider>')
  }
  return value
}
