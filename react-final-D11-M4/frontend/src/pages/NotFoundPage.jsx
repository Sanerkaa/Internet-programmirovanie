import { Link } from 'react-router'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

function NotFoundPage() {
  useDocumentTitle('Страница не найдена')
  return (
    <div className="message">
      <h1>Страница не найдена</h1>
      <p>Такого адреса нет. Возможно, ссылка устарела.</p>
      <Link to="/" className="button">
        В каталог
      </Link>
    </div>
  )
}

export default NotFoundPage
