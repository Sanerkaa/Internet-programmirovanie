import { useState } from 'react'
import { Link, useParams } from 'react-router'
import * as api from '../../api.js'
import OrderDetails from '../../components/OrderDetails.jsx'
import { ErrorMessage, Loading } from '../../components/StateMessage.jsx'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useFetch } from '../../hooks/useFetch.js'

function StaffOrderPage() {
  const { id } = useParams()
  useDocumentTitle(`Заказ №${id} — персонал`)
  const { status, data: order, error, reload, setData } = useFetch(() => api.fetchStaffOrder(id), id)
  const [sending, setSending] = useState(false)
  const [actionError, setActionError] = useState(null)

  if (status === 'loading') return <Loading />
  if (status === 'error') return <ErrorMessage error={error} onRetry={reload} />

  async function change(next) {
    if (!window.confirm(`Перевести заказ №${order.id} в статус «${next.label}»?`)) return
    setSending(true)
    setActionError(null)
    try {
      const updated = await api.changeOrderStatus(order.id, next.status)
      setData(() => updated)
    } catch (err) {
      setActionError(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div>
      <p>
        <Link to="/staff">← Все заказы</Link>
      </p>
      <OrderDetails order={order} />
      {actionError && <p className="alert">{actionError}</p>}
      {/* только переходы, которые разрешает сервер для текущего статуса */}
      {order.allowed_transitions.length > 0 ? (
        <div className="actions">
          <span className="muted">Перевести в статус:</span>
          {order.allowed_transitions.map((next) => (
            <button key={next.status} type="button" disabled={sending}
              className={next.status === 'cancelled' ? 'button danger' : 'button primary'}
              onClick={() => change(next)}>
              {next.label}
            </button>
          ))}
        </div>
      ) : (
        <p className="muted">Заказ закрыт — статус больше не меняется.</p>
      )}
    </div>
  )
}

export default StaffOrderPage
