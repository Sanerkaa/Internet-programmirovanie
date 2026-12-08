import { Link } from 'react-router'
import * as api from '../../api.js'
import { ErrorMessage, Loading } from '../../components/StateMessage.jsx'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useFetch } from '../../hooks/useFetch.js'
import { formatDate, formatPrice } from '../../utils/format.js'

function OrdersPage() {
  useDocumentTitle('Мои заказы')
  const { status, data: orders, error, reload } = useFetch(api.fetchOrders, 'orders')

  if (status === 'loading') return <Loading />
  if (status === 'error') return <ErrorMessage error={error} onRetry={reload} />

  return (
    <div>
      <h1>Мои заказы</h1>
      {orders.length === 0 ? (
        <div className="message">
          <p>Заказов пока нет.</p>
          <Link to="/" className="button">
            В каталог
          </Link>
        </div>
      ) : (
        <ul className="order-list">
          {orders.map((order) => (
            <li key={order.id} className="card">
              <Link to={`/orders/${order.id}`}>Заказ №{order.id}</Link>
              <span className="muted">{formatDate(order.created_at)}</span>
              <span className={`status status-${order.status}`}>{order.status_display}</span>
              <strong>{formatPrice(order.total_price)}</strong>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default OrdersPage
