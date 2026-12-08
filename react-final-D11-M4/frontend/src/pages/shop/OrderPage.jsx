import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import * as api from '../../api.js'
import OrderDetails from '../../components/OrderDetails.jsx'
import { ErrorMessage, Loading } from '../../components/StateMessage.jsx'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useFetch } from '../../hooks/useFetch.js'

function OrderPage() {
  const { id } = useParams()
  const location = useLocation()
  useDocumentTitle(`Заказ №${id}`)
  const { status, data: order, error, reload, setData } = useFetch(() => api.fetchOrder(id), id)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState(null)

  if (status === 'loading') return <Loading />
  if (status === 'error') {
    return error.status === 404 ? (
      <div className="message">
        <h1>Заказ не найден</h1>
        <Link to="/orders" className="button">
          К заказам
        </Link>
      </div>
    ) : (
      <ErrorMessage error={error} onRetry={reload} />
    )
  }

  async function cancel() {
    if (!window.confirm(`Отменить заказ №${order.id}? Товары вернутся на склад.`)) return
    setCancelling(true)
    setCancelError(null)
    try {
      const updated = await api.cancelOrder(order.id)
      setData(() => updated)
    } catch (err) {
      setCancelError(err.message)
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div>
      <p>
        <Link to="/orders">← Мои заказы</Link>
      </p>
      {location.state?.created && (
        <p className="success" role="status">
          Заказ оформлен! Менеджер свяжется с вами для подтверждения.
        </p>
      )}
      <OrderDetails order={order} />
      {cancelError && <p className="alert">{cancelError}</p>}
      {order.can_be_cancelled && (
        <button type="button" className="button danger" disabled={cancelling} onClick={cancel}>
          {cancelling ? 'Отменяем…' : 'Отменить заказ'}
        </button>
      )}
    </div>
  )
}

export default OrderPage
