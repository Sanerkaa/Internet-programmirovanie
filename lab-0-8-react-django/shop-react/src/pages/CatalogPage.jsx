import { useEffect, useState } from 'react'
import CatalogStatus from '../components/CatalogStatus.jsx'
import Filters from '../components/Filters.jsx'
import ProductList from '../components/ProductList.jsx'
import ProductSkeleton from '../components/ProductSkeleton.jsx'
import { useCatalog } from '../context/CatalogContext.js'
import { filterProducts, sortProducts } from '../utils/catalog.js'
import { loadFilters, saveFilters } from '../utils/filtersStorage.js'

const skeletonKeys = [1, 2, 3, 4, 5, 6]

const initialFilters = {
  query: '',
  category: '',
  onlyInStock: false,
  sort: 'default',
}

function CatalogPage() {
  const { products, status } = useCatalog()
  const [filters, setFilters] = useState(() => loadFilters(initialFilters))

  useEffect(() => {
    saveFilters(filters)
  }, [filters])

  const categories = [...new Set(products.map((product) => product.category))].toSorted()
  const visibleProducts = sortProducts(filterProducts(products, filters), filters.sort)

  function updateFilter(name, value) {
    setFilters((prev) => ({ ...prev, [name]: value }))
  }

  function resetFilters() {
    setFilters(initialFilters)
  }

  if (status === 'loading') {
    return (
      <section className="product-list" aria-label="Загрузка каталога">
        {skeletonKeys.map((key) => (
          <ProductSkeleton key={key} />
        ))}
      </section>
    )
  }

  if (status !== 'success') {
    return <CatalogStatus />
  }

  return (
    <>
      <Filters
        filters={filters}
        categories={categories}
        onChange={updateFilter}
        onReset={resetFilters}
      />
      <p className="found">
        Найдено {visibleProducts.length} из {products.length}
      </p>
      <ProductList products={visibleProducts} onReset={resetFilters} />
    </>
  )
}

export default CatalogPage
