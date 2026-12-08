import { Link } from 'react-router'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

function ForbiddenPage() {
  useDocumentTitle('Нет доступа')
  return (
    <div className="message">
      <h1>Нет доступа</h1>
      <p>Этот раздел — для менеджеров магазина.</p>
      <Link to="/" className="button">
        В каталог
      </Link>
    </div>
  )
}

export default ForbiddenPage
