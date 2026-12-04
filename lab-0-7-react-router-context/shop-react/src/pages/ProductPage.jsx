import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { fetchProduct } from '../api.js'
import SimilarProducts from '../components/SimilarProducts.jsx'
import { useCart } from '../context/CartContext.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { formatPrice } from '../utils/format.js'

function ProductPage() {
  const { productId } = useParams()
  const { getQuantity, addToCart } = useCart()
  const [result, setResult] = useState({ productId: null, product: null, error: null })

  const isLoaded = result.productId === productId && result.product !== null
  useDocumentTitle(
    result.productId !== productId ? 'Загрузка…' : isLoaded ? result.product.title : 'Товар не найден',
  )

  useEffect(() => {
    let ignore = false

    fetchProduct(productId)
      .then((product) => {
        if (!ignore) {
          setResult({ productId, product, error: null })
        }
      })
      .catch((error) => {
        if (!ignore) {
          setResult({ productId, product: null, error })
        }
      })

    return () => {
      ignore = true
    }
  }, [productId])

  if (result.productId !== productId) {
    return <p className="empty">Загрузка…</p>
  }

  if (result.error) {
    return (
      <section className="details">
        <h2>{result.error.status === 404 ? 'Товар не найден' : 'Ошибка загрузки'}</h2>
        {result.error.status !== 404 && <p className="error">{result.error.message}</p>}
        <Link to="/">← Вернуться в каталог</Link>
      </section>
    )
  }

  const product = result.product
  const inCart = getQuantity(product.id)
  const available = product.stock - inCart

  return (
    <section className="details">
      <Link to="/">← Каталог</Link>
      <p className="card-category">{product.category}</p>
      <h2>{product.title}</h2>
      <p>{product.description}</p>
      <p className="card-price">{formatPrice(product.price)}</p>
      {product.stock > 0 ? (
        <p className="card-stock">Осталось: {available} шт.</p>
      ) : (
        <p className="card-stock out">Нет в наличии</p>
      )}
      <button
        type="button"
        disabled={available <= 0}
        onClick={() => addToCart(product.id)}
      >
        В корзину
      </button>
      {inCart > 0 && (
        <p className="card-incart">
          В корзине: {inCart}. <Link to="/cart">Перейти в корзину</Link>
        </p>
      )}
      <SimilarProducts category={product.category} excludeId={product.id} />
    </section>
  )
}

export default ProductPage
