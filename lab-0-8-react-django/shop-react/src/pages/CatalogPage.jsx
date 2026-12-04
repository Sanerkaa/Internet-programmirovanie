import { useSearchParams } from 'react-router'
import CatalogStatus from '../components/CatalogStatus.jsx'
import Filters from '../components/Filters.jsx'
import ProductList from '../components/ProductList.jsx'
import ProductSkeleton from '../components/ProductSkeleton.jsx'
import { useCatalog } from '../context/CatalogContext.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import {
  filterProducts,
  filtersFromSearchParams,
  filtersToSearchParams,
  sortProducts,
} from '../utils/catalog.js'

const skeletonKeys = [1, 2, 3, 4, 5, 6]

function CatalogPage() {
  const { products, status } = useCatalog()
  const [searchParams, setSearchParams] = useSearchParams()
  useDocumentTitle('Каталог')

  const filters = filtersFromSearchParams(searchParams)
  const categories = [...new Set(products.map((product) => product.category))].toSorted()
  const visibleProducts = sortProducts(filterProducts(products, filters), filters.sort)

  function updateFilter(name, value) {
    const nextFilters = { ...filters, [name]: value }
    setSearchParams(filtersToSearchParams(nextFilters), { replace: name === 'query' })
  }

  function resetFilters() {
    setSearchParams({})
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
