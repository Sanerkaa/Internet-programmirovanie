import { Link } from 'react-router'
import { formatPrice } from '../utils/format.js'
import AddToCartButton from './AddToCartButton.jsx'
import PartImage from './PartImage.jsx'

function PartCard({ part }) {
  return (
    <article className="part-card">
      <Link to={`/parts/${part.id}`} className="part-card-link">
        <PartImage src={part.image} alt={part.name} />
        <h3>{part.name}</h3>
      </Link>
      <p className="muted">
        {part.article} · {part.manufacturer}
      </p>
      <p className="muted">
        {part.category}
        {part.is_universal && <span className="tag">универсальная</span>}
      </p>
      <div className="part-card-bottom">
        <strong className="price">{formatPrice(part.price)}</strong>
        <span className={part.stock > 0 ? 'stock' : 'stock out'}>
          {part.stock > 0 ? `${part.stock} шт.` : 'нет'}
        </span>
      </div>
      <AddToCartButton part={part} />
    </article>
  )
}

export function PartCardSkeleton() {
  return (
    <div className="part-card skeleton" aria-hidden="true">
      <div className="part-image" />
      <div className="line" />
      <div className="line short" />
      <div className="line short" />
    </div>
  )
}

export default PartCard
