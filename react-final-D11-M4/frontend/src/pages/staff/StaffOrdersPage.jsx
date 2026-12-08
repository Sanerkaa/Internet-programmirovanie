import { Link, useSearchParams } from 'react-router'
import * as api from '../../api.js'
import { ErrorMessage, Loading } from '../../components/StateMessage.jsx'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useFetch } from '../../hooks/useFetch.js'
import { formatDate, formatPrice } from '../../utils/format.js'

const STATUSES = [
  ['new', 'Новые'],
  ['confirmed', 'Подтверждённые'],
  ['shipped', 'В доставке'],
  ['done', 'Выполненные'],
  ['cancelled', 'Отменённые'],
]

function StaffOrdersPage() {
  useDocumentTitle('Заказы — персонал')
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const orders = useFetch(() => api.fetchStaffOrders(status), status)

  return (
    <div>
      <h1>Заказы</h1>
      <div className="tabs" role="group" aria-label="Фильтр по статусу">
        <button type="button" className={status === '' ? 'tab active' : 'tab'}
          onClick={() => setParams({})}>
          Все
        </button>
        {STATUSES.map(([value, label]) => (
          <button key={value} type="button" className={status === value ? 'tab active' : 'tab'}
            onClick={() => setParams({ status: value })}>
            {label}
          </button>
        ))}
      </div>
      {orders.status === 'loading' && <Loading />}
      {orders.status === 'error' && <ErrorMessage error={orders.error} onRetry={orders.reload} />}
      {orders.status === 'ready' && orders.data.length === 0 && (
        <p className="message">Заказов с таким статусом нет.</p>
      )}
      {orders.status === 'ready' && orders.data.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>№</th>
                <th>Дата</th>
                <th>Покупатель</th>
                <th>Получатель</th>
                <th>Статус</th>
                <th>Сумма</th>
              </tr>
            </thead>
            <tbody>
              {orders.data.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link to={`/staff/orders/${order.id}`}>№{order.id}</Link>
                  </td>
                  <td>{formatDate(order.created_at)}</td>
                  <td>{order.customer}</td>
                  <td>{order.full_name}</td>
                  <td>
                    <span className={`status status-${order.status}`}>{order.status_display}</span>
                  </td>
                  <td>{formatPrice(order.total_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default StaffOrdersPage
