import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import * as api from '../../api.js'
import Pagination from '../../components/Pagination.jsx'
import PartCard, { PartCardSkeleton } from '../../components/PartCard.jsx'
import { ErrorMessage } from '../../components/StateMessage.jsx'
import { useAuth } from '../../context/AuthContext.js'
import { useDebounce } from '../../hooks/useDebounce.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useFetch } from '../../hooks/useFetch.js'

const PAGE_SIZE = 8
const SORTS = [
  ['name', 'По названию'],
  ['price', 'Сначала дешёвые'],
  ['-price', 'Сначала дорогие'],
  ['-created_at', 'Сначала новые'],
]

// Справочники для фильтров: категории, модели автомобилей и (для вошедшего) гараж
function useFilterOptions(user) {
  return useFetch(
    () =>
      Promise.all([
        api.fetchCategories(),
        api.fetchCarModels(),
        user ? api.fetchGarage() : Promise.resolve([]),
      ]).then(([categories, carModels, garage]) => ({ categories, carModels, garage })),
    user?.id ?? 'guest',
  )
}

function CatalogPage() {
  useDocumentTitle('Каталог')
  const { user } = useAuth()
  // все фильтры живут в адресе: ссылкой можно поделиться, «Назад» возвращает фильтр
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const category = params.get('category') ?? ''
  const make = params.get('make') ?? ''
  const model = params.get('model') ?? ''
  const year = params.get('year') ?? ''
  const garage = params.get('garage') ?? ''
  const inStock = params.get('in_stock') === '1'
  const sort = params.get('sort') ?? 'name'
  const page = Number(params.get('page') ?? 1)

  function update(changes) {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [name, value] of Object.entries(changes)) {
        if (value === '' || value === null || value === false) next.delete(name)
        else next.set(name, value === true ? '1' : value)
      }
      // новый фильтр — снова с первой страницы
      if (!('page' in changes)) next.delete('page')
      return next
    })
  }

  // поиск: поле ввода меняется сразу, адрес и запрос — через 400 мс после последней буквы
  const [search, setSearch] = useState(q)
  const [syncedQ, setSyncedQ] = useState(q)
  if (q !== syncedQ) {
    // адрес поменялся снаружи («Назад», ссылка) — поле следует за ним
    setSyncedQ(q)
    setSearch(q)
  }
  const debouncedSearch = useDebounce(search, 400)
  useEffect(() => {
    if (debouncedSearch !== q) {
      update({ q: debouncedSearch })
    }
  }, [debouncedSearch]) // eslint-disable-line react-hooks/exhaustive-deps

  const options = useFilterOptions(user)
  const apiParams = {
    search: q, category, make, model, year, garage,
    in_stock: inStock ? 1 : '', ordering: sort, page: page > 1 ? page : '',
  }
  const parts = useFetch(() => api.fetchParts(apiParams), JSON.stringify(apiParams))

  const carModels = options.data?.carModels ?? []
  const makes = [...new Map(carModels.map((m) => [m.make_id, m.make])).entries()]
  const modelsOfMake = carModels.filter((m) => String(m.make_id) === make)
  const garageCars = options.data?.garage ?? []
  const hasFilters = [...params.keys()].some((name) => name !== 'sort')

  return (
    <div className="catalog">
      <h1>Каталог запчастей</h1>
      <div className="filters card">
        <label className="field grow">
          <span>Поиск</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Название, артикул, описание"
          />
        </label>
        <label className="field">
          <span>Категория</span>
          <select value={category} onChange={(event) => update({ category: event.target.value })}>
            <option value="">Все категории</option>
            {options.data?.categories.map((item) => (
              <option key={item.id} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        {garageCars.length > 0 && (
          <label className="field">
            <span>Моя машина</span>
            <select
              value={garage}
              onChange={(event) =>
                update({ garage: event.target.value, make: '', model: '', year: '' })
              }
            >
              <option value="">Любая</option>
              {garageCars.map((car) => (
                <option key={car.id} value={car.id}>
                  {car.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          <span>Марка</span>
          <select
            value={make}
            disabled={garage !== ''}
            onChange={(event) => update({ make: event.target.value, model: '' })}
          >
            <option value="">Любая марка</option>
            {makes.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Модель</span>
          <select
            value={model}
            disabled={garage !== '' || make === ''}
            onChange={(event) => update({ model: event.target.value })}
          >
            <option value="">Любая модель</option>
            {modelsOfMake.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.year_from}–{item.year_to})
              </option>
            ))}
          </select>
        </label>
        <label className="field small">
          <span>Год</span>
          <input
            type="number"
            min="1950"
            max="2100"
            value={year}
            disabled={garage !== ''}
            onChange={(event) => update({ year: event.target.value })}
            placeholder="Год"
          />
        </label>
        <label className="field">
          <span>Сортировка</span>
          <select value={sort} onChange={(event) => update({ sort: event.target.value === 'name' ? '' : event.target.value })}>
            {SORTS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(event) => update({ in_stock: event.target.checked })}
          />
          Только в наличии
        </label>
        {hasFilters && (
          <button type="button" className="link-button" onClick={() => setParams({})}>
            Сбросить фильтры
          </button>
        )}
      </div>

      {parts.status === 'loading' && (
        <div className="grid" aria-busy="true">
          {Array.from({ length: PAGE_SIZE }, (_, index) => (
            <PartCardSkeleton key={index} />
          ))}
        </div>
      )}
      {parts.status === 'error' && <ErrorMessage error={parts.error} onRetry={parts.reload} />}
      {parts.status === 'ready' && parts.data.count === 0 && (
        <div className="message">
          <p>Ничего не найдено. Попробуйте изменить запрос или сбросить фильтры.</p>
        </div>
      )}
      {parts.status === 'ready' && parts.data.count > 0 && (
        <>
          <p className="muted">Найдено: {parts.data.count}</p>
          <div className="grid">
            {parts.data.results.map((part) => (
              <PartCard key={part.id} part={part} />
            ))}
          </div>
          <Pagination
            page={page}
            pages={Math.ceil(parts.data.count / PAGE_SIZE)}
            onChange={(next) => update({ page: next > 1 ? String(next) : '' })}
          />
        </>
      )}
    </div>
  )
}

export default CatalogPage
