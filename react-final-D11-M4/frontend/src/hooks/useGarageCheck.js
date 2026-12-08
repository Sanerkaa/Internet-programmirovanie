import * as api from '../api.js'
import { useAuth } from '../context/AuthContext.js'
import { useFetch } from './useFetch.js'

// Какие позиции корзины не подходят к машинам из гаража (только для вошедшего)
export function useGarageCheck(items) {
  const { user } = useAuth()
  const ids = items.map((item) => item.part.id)
  const key = user && ids.length > 0 ? `${user.id}:${ids.join(',')}` : 'none'
  const check = useFetch(
    () => (key === 'none' ? Promise.resolve(null) : api.checkGarage(ids)),
    key,
  )
  return new Set(check.data?.incompatible ?? [])
}
