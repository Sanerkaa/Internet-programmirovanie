import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import ProductList from './components/ProductList.jsx'
import { products } from './data/products.js'
import './App.css'

function App() {
  const inStockCount = products.filter((product) => product.stock > 0).length
  // toSorted возвращает новый массив; sort переставил бы элементы общего массива из products.js
  const sortedProducts = products.toSorted((a, b) => a.price - b.price)

  return (
    <>
      <Header
        shopName="ТехноМаркет"
        productCount={products.length}
        inStockCount={inStockCount}
      />
      <main>
        <ProductList products={sortedProducts} />
      </main>
      <Footer shopName="ТехноМаркет" year={new Date().getFullYear()} />
    </>
  )
}

export default App
