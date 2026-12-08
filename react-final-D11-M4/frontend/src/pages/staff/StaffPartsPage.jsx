import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import * as api from '../../api.js'
import Pagination from '../../components/Pagination.jsx'
import { ErrorMessage, Loading } from '../../components/StateMessage.jsx'
import { useDebounce } from '../../hooks/useDebounce.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useFetch } from '../../hooks/useFetch.js'
import { formatPrice } from '../../utils/format.js'

const PAGE_SIZE = 20

function StaffPartsPage() {
  useDocumentTitle('Запчасти — персонал')
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const page = Number(params.get('page') ?? 1)
  const [search, setSearch] = useState(q)
  const debounced = useDebounce(search, 400)

  useEffect(() => {
    if (debounced !== q) setParams(debounced ? { q: debounced } : {})
  }, [debounced]) // eslint-disable-line react-hooks/exhaustive-deps

  const apiParams = { search: q, page: page > 1 ? page : '', page_size: PAGE_SIZE }
  const parts = useFetch(() => api.fetchStaffParts(apiParams), JSON.stringify(apiParams))

  return (
    <div>
      <div className="title-row">
        <h1>Запчасти</h1>
        <Link to="/staff/parts/new" className="button primary">
          Добавить запчасть
        </Link>
      </div>
      {location.state?.saved && (
        <p className="success" role="status">
          Запчасть «{location.state.saved}» сохранена.
        </p>
      )}
      <label className="field">
        <span>Поиск</span>
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
          placeholder="Название или артикул" />
      </label>
      {parts.status === 'loading' && <Loading />}
      {parts.status === 'error' && <ErrorMessage error={parts.error} onRetry={parts.reload} />}
      {parts.status === 'ready' && (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Артикул</th>
                  <th>Название</th>
                  <th>Категория</th>
                  <th>Цена</th>
                  <th>Остаток</th>
                  <th>На витрине</th>
                </tr>
              </thead>
              <tbody>
                {parts.data.results.map((part) => (
                  <tr key={part.id} className={part.is_active ? '' : 'muted'}>
                    <td>{part.article}</td>
                    <td>
                      <Link to={`/staff/parts/${part.id}`}>{part.name}</Link>
                    </td>
                    <td>{part.category_name}</td>
                    <td>{formatPrice(part.price)}</td>
                    <td>{part.stock}</td>
                    <td>{part.is_active ? 'да' : 'скрыта'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={Math.ceil(parts.data.count / PAGE_SIZE)}
            onChange={(next) => setParams({ ...(q && { q }), ...(next > 1 && { page: next }) })} />
        </>
      )}
    </div>
  )
}

export default StaffPartsPage
