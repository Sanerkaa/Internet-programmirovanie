import { formatDate, formatPrice } from '../utils/format.js'

// Состав и данные заказа — общий блок для покупателя и менеджера
function OrderDetails({ order }) {
  return (
    <section className="card">
      <h1>
        Заказ №{order.id}{' '}
        <span className={`status status-${order.status}`}>{order.status_display}</span>
      </h1>
      <p className="muted">Оформлен {formatDate(order.created_at)}</p>
      <dl className="details">
        {order.customer && (
          <>
            <dt>Покупатель</dt>
            <dd>{order.customer}</dd>
          </>
        )}
        <dt>Получатель</dt>
        <dd>{order.full_name}</dd>
        <dt>Телефон</dt>
        <dd>{order.phone}</dd>
        <dt>Адрес</dt>
        <dd>{order.address}</dd>
        {order.comment && (
          <>
            <dt>Комментарий</dt>
            <dd>{order.comment}</dd>
          </>
        )}
      </dl>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Артикул</th>
              <th>Запчасть</th>
              <th>Цена</th>
              <th>Кол-во</th>
              <th>Сумма</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.part_id}>
                <td>{item.article}</td>
                <td>{item.name}</td>
                <td>{formatPrice(item.price)}</td>
                <td>{item.quantity}</td>
                <td>{formatPrice(item.price * item.quantity)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan="4">Итого</td>
              <td>
                <strong>{formatPrice(order.total_price)}</strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}

export default OrderDetails
