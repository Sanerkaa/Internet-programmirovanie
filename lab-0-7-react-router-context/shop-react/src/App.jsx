import { useEffect, useState } from 'react'
import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import Filters from './components/Filters.jsx'
import ProductList from './components/ProductList.jsx'
import ProductDetails from './components/ProductDetails.jsx'
import ProductSkeleton from './components/ProductSkeleton.jsx'
import Cart from './components/Cart.jsx'
import CheckoutForm from './components/CheckoutForm.jsx'
import { createOrder, fetchProducts } from './api.js'
import { useCart } from './context/CartContext.js'
import { useCatalog } from './context/CatalogContext.js'
import { filterProducts, sortProducts } from './utils/catalog.js'
import { loadFilters, saveFilters } from './utils/filtersStorage.js'
import { formatPrice } from './utils/format.js'
import { getDiscount } from './utils/promo.js'
import './App.css'

// год вычисляется один раз при загрузке модуля, а не при каждой отрисовке
const currentYear = new Date().getFullYear()

const skeletonKeys = [1, 2, 3, 4, 5, 6]

const initialFilters = {
  query: '',
  category: '',
  onlyInStock: false,
  sort: 'default',
}

function App() {
  const { products, status, error: loadError, retry, setProducts } = useCatalog()
  const {
    lines: cartLines,
    count: cartCount,
    total: cartTotal,
    getQuantity,
    addToCart,
    changeQuantity,
    setQuantity,
    removeFromCart,
    clearCart,
  } = useCart()

  const [filters, setFilters] = useState(() => loadFilters(initialFilters))
  const [selectedId, setSelectedId] = useState(null)
  const [isCheckout, setIsCheckout] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [lastOrder, setLastOrder] = useState(null)

  useEffect(() => {
    saveFilters(filters)
  }, [filters])

  const categories = [...new Set(products.map((product) => product.category))].toSorted()
  const visibleProducts = sortProducts(filterProducts(products, filters), filters.sort)

  useEffect(() => {
    document.title = cartCount > 0 ? `(${cartCount}) ТехноМаркет` : 'ТехноМаркет'
  }, [cartCount])

  function updateFilter(name, value) {
    setFilters((prev) => ({ ...prev, [name]: value }))
  }

  function resetFilters() {
    setFilters(initialFilters)
  }

  function addAndHideMessage(productId) {
    addToCart(productId)
    setLastOrder(null)
  }

  async function placeOrder(customer) {
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      // свежие остатки с сервера: пока покупатель заполнял форму, товар могли раскупить
      const freshProducts = await fetchProducts()
      setProducts(freshProducts)
      const shortages = cartLines
        .map((line) => ({
          title: line.product.title,
          quantity: line.quantity,
          stock: freshProducts.find((product) => product.id === line.productId)?.stock ?? 0,
        }))
        .filter((line) => line.stock < line.quantity)
      if (shortages.length > 0) {
        setSubmitError(
          'не хватает товара на складе: ' +
            shortages
              .map((line) => `${line.title} — в корзине ${line.quantity}, осталось ${line.stock}`)
              .join('; '),
        )
        return
      }

      const discount = getDiscount(cartTotal, customer.promo)
      const order = await createOrder({
        customer,
        items: cartLines.map((line) => ({
          productId: line.productId,
          title: line.product.title,
          price: line.product.price,
          quantity: line.quantity,
        })),
        discount,
        total: cartTotal - discount,
        createdAt: new Date().toISOString(),
      })
      setLastOrder(order)
      clearCart()
      setIsCheckout(false)
    } catch (error) {
      setSubmitError(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <Header />
      <main className="layout">
        <div>
          {status === 'loading' && (
            <section className="product-list" aria-label="Загрузка каталога">
              {skeletonKeys.map((key) => (
                <ProductSkeleton key={key} />
              ))}
            </section>
          )}

          {status === 'error' && (
            <div className="load-error">
              <p>Не удалось загрузить каталог. {loadError}</p>
              <button type="button" onClick={retry}>
                Повторить
              </button>
            </div>
          )}

          {status === 'success' && (
            <>
              {selectedId !== null && (
                <ProductDetails
                  productId={selectedId}
                  inCart={getQuantity(selectedId)}
                  onAdd={addAndHideMessage}
                  onSelect={setSelectedId}
                  onClose={() => setSelectedId(null)}
                />
              )}
              <Filters
                filters={filters}
                categories={categories}
                onChange={updateFilter}
                onReset={resetFilters}
              />
              <p className="found">
                Найдено {visibleProducts.length} из {products.length}
              </p>
              <ProductList
                products={visibleProducts}
                onSelect={setSelectedId}
                onReset={resetFilters}
              />
            </>
          )}
        </div>
        <aside>
          {lastOrder && (
            <p className="success">
              Спасибо, {lastOrder.customer.name}! Заказ №{lastOrder.id} на{' '}
              {formatPrice(lastOrder.total)} оформлен.
            </p>
          )}
          {isCheckout && cartLines.length > 0 ? (
            <CheckoutForm
              total={cartTotal}
              isSubmitting={isSubmitting}
              submitError={submitError}
              onSubmit={placeOrder}
              onCancel={() => setIsCheckout(false)}
            />
          ) : (
            <Cart
              lines={cartLines}
              total={cartTotal}
              onChangeQuantity={changeQuantity}
              onSetQuantity={setQuantity}
              onRemove={removeFromCart}
              onClear={() => {
                clearCart()
                setIsCheckout(false)
              }}
              onCheckout={() => setIsCheckout(true)}
            />
          )}
        </aside>
      </main>
      <Footer shopName="ТехноМаркет" year={currentYear} />
    </>
  )
}

export default App
