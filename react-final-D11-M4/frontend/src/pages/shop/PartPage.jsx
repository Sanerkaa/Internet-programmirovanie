import { Link, useParams } from 'react-router'
import * as api from '../../api.js'
import AddToCartButton from '../../components/AddToCartButton.jsx'
import PartImage from '../../components/PartImage.jsx'
import { ErrorMessage, Loading } from '../../components/StateMessage.jsx'
import { useAuth } from '../../context/AuthContext.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useFetch } from '../../hooks/useFetch.js'
import { formatPrice } from '../../utils/format.js'

// Проверка по гаражу (правило Д11): подходит ли запчасть к машинам покупателя
function GarageFit({ part }) {
  const { user } = useAuth()
  if (!user) {
    return (
      <p className="muted">
        <Link to="/login">Войдите</Link>, чтобы проверить совместимость с вашими автомобилями.
      </p>
    )
  }
  if (part.garage_fit.length === 0) {
    return (
      <p className="muted">
        Добавьте машину в <Link to="/garage">гараж</Link> — и мы подскажем, подходит ли запчасть.
      </p>
    )
  }
  return (
    <ul className="fit-list">
      {part.garage_fit.map((item) => (
        <li key={item.car_id} className={item.fits ? 'fits' : 'unfit'}>
          {item.fits ? '✓ Подходит' : '✗ Не подходит'}: {item.car}
        </li>
      ))}
    </ul>
  )
}

function PartPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const { status, data: part, error, reload } = useFetch(
    () => api.fetchPart(id),
    `${id}:${user?.id ?? ''}`,
  )
  useDocumentTitle(part?.name ?? 'Запчасть')

  if (status === 'loading') return <Loading />
  if (status === 'error') {
    if (error.status === 404) {
      return (
        <div className="message">
          <h1>Запчасть не найдена</h1>
          <Link to="/" className="button">
            В каталог
          </Link>
        </div>
      )
    }
    return <ErrorMessage error={error} onRetry={reload} />
  }

  return (
    <article className="part-page">
      <p>
        <Link to="/">← Каталог</Link>
      </p>
      <div className="part-page-body">
        <PartImage src={part.image} alt={part.name} className="large" />
        <div>
          <h1>{part.name}</h1>
          <p className="muted">
            Артикул {part.article} · {part.manufacturer} · {part.category}
          </p>
          <p className="price big">{formatPrice(part.price)}</p>
          <p>{part.stock > 0 ? `В наличии: ${part.stock} шт.` : 'Нет в наличии'}</p>
          <AddToCartButton part={part} />

          <h2>Подходит ли к моей машине</h2>
          <GarageFit part={part} />

          <h2>Совместимость</h2>
          {part.is_universal ? (
            <p>Универсальная запчасть — подходит к любому автомобилю.</p>
          ) : (
            <ul>
              {part.compatible_models.map((model) => (
                <li key={model}>{model}</li>
              ))}
            </ul>
          )}
          {part.description && (
            <>
              <h2>Описание</h2>
              <p className="description">{part.description}</p>
            </>
          )}
        </div>
      </div>
    </article>
  )
}

export default PartPage
