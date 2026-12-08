import { useState } from 'react'
import { useSearchParams } from 'react-router'
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import * as api from '../../api.js'
import { ErrorMessage, Loading } from '../../components/StateMessage.jsx'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useFetch } from '../../hooks/useFetch.js'
import { formatDay, formatPrice } from '../../utils/format.js'

// Период по умолчанию — как на сервере: последние 30 дней, включая сегодня
function isoDate(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}
const TODAY = new Date()
const DEFAULT_TO = isoDate(TODAY)
const DEFAULT_FROM = isoDate(new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - 29))

const COLUMNS = [
  ['article', 'Артикул'],
  ['name', 'Запчасть'],
  ['quantity', 'Продано, шт.'],
  ['revenue', 'Выручка'],
]

const AXIS = { stroke: 'var(--muted)', fontSize: 12, tickLine: false }
const TOOLTIP_STYLE = {
  contentStyle: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6 },
  labelStyle: { color: 'var(--text)' },
}

// Топ-10 сортируется на клиенте: щелчок по заголовку — по столбцу, повторный — в обратную сторону
function TopParts({ rows }) {
  const [sort, setSort] = useState({ key: 'revenue', desc: true })
  const sorted = [...rows].sort((a, b) => {
    const result = typeof a[sort.key] === 'string'
      ? a[sort.key].localeCompare(b[sort.key], 'ru')
      : a[sort.key] - b[sort.key]
    return sort.desc ? -result : result
  })

  function toggle(key) {
    setSort((prev) => ({ key, desc: prev.key === key ? !prev.desc : key !== 'name' && key !== 'article' }))
  }

  if (rows.length === 0) return <p className="muted">За период ничего не продано.</p>
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {COLUMNS.map(([key, label]) => (
              <th key={key} aria-sort={sort.key === key ? (sort.desc ? 'descending' : 'ascending') : undefined}>
                <button type="button" className="sort-button" onClick={() => toggle(key)}>
                  {label} {sort.key === key ? (sort.desc ? '↓' : '↑') : ''}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={row.article}>
              <td>{row.article}</td>
              <td>{row.name}</td>
              <td>{row.quantity}</td>
              <td>{formatPrice(row.revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ReportsPage() {
  useDocumentTitle('Отчёты — персонал')
  // период живёт в адресе: отчёт за выбранные даты можно открыть ссылкой
  const [params, setParams] = useSearchParams()
  const period = {
    date_from: params.get('date_from') ?? DEFAULT_FROM,
    date_to: params.get('date_to') ?? DEFAULT_TO,
  }
  const [form, setForm] = useState(period)
  const [formError, setFormError] = useState(null)
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState(null)
  const report = useFetch(() => api.fetchReport(period), `${period.date_from}:${period.date_to}`)

  function submit(event) {
    event.preventDefault()
    if (!form.date_from || !form.date_to) {
      setFormError('Укажите обе даты.')
      return
    }
    if (form.date_from > form.date_to) {
      setFormError('Дата «с» не может быть позже даты «по».')
      return
    }
    setFormError(null)
    setParams(form)
  }

  async function download() {
    setDownloading(true)
    setDownloadError(null)
    try {
      await api.downloadReportCsv(period)
    } catch (error) {
      setDownloadError(error.message)
    } finally {
      setDownloading(false)
    }
  }

  // 400 от сервера (неверный период в адресе) — показываем его текст, а не «ошибку загрузки»
  const serverPeriodError =
    report.status === 'error' && report.error.status === 400 ? report.error.message : null

  return (
    <div className="reports">
      <h1>Отчёт о продажах</h1>
      <form className="filters card" onSubmit={submit} noValidate>
        <label className="field">
          <span>С</span>
          <input type="date" value={form.date_from}
            onChange={(event) => setForm({ ...form, date_from: event.target.value })} />
        </label>
        <label className="field">
          <span>По</span>
          <input type="date" value={form.date_to}
            onChange={(event) => setForm({ ...form, date_to: event.target.value })} />
        </label>
        <button type="submit" className="button primary">
          Показать
        </button>
        <button type="button" className="button" onClick={download}
          disabled={downloading || report.status !== 'ready'}>
          {downloading ? 'Готовим файл…' : 'Скачать CSV'}
        </button>
      </form>
      {(formError || serverPeriodError || downloadError) && (
        <p className="alert" role="alert">
          {formError ?? serverPeriodError ?? downloadError}
        </p>
      )}

      {report.status === 'loading' && <Loading text="Считаем отчёт…" />}
      {report.status === 'error' && !serverPeriodError && (
        <ErrorMessage error={report.error} onRetry={report.reload} />
      )}
      {report.status === 'ready' && (
        <>
          <div className="stats">
            <div className="card stat">
              <span className="muted">Выручка</span>
              <strong>{formatPrice(report.data.totals.revenue)}</strong>
            </div>
            <div className="card stat">
              <span className="muted">Заказов</span>
              <strong>{report.data.totals.orders}</strong>
            </div>
          </div>

          <section className="card chart">
            <h2>Выручка по дням</h2>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={report.data.revenue_by_day} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="day" tickFormatter={formatDay} {...AXIS} />
                <YAxis tickFormatter={(value) => `${value / 1000} тыс.`} width={64} {...AXIS} />
                <Tooltip {...TOOLTIP_STYLE} labelFormatter={formatDay}
                  formatter={(value) => [formatPrice(value), 'Выручка']} />
                <Line type="linear" dataKey="revenue" stroke="var(--chart-1)" strokeWidth={2}
                  dot={{ r: 4, fill: 'var(--chart-1)', stroke: 'var(--surface)', strokeWidth: 2 }}
                  activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </section>

          <section className="card chart">
            <h2>Заказы по статусам</h2>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={report.data.orders_by_status} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" {...AXIS} />
                <YAxis allowDecimals={false} width={32} {...AXIS} />
                <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: 'var(--hover)' }}
                  formatter={(value) => [value, 'Заказов']} />
                <Bar dataKey="count" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </section>

          <section className="card">
            <h2>Топ-10 запчастей</h2>
            <TopParts rows={report.data.top_parts} />
          </section>
        </>
      )}
    </div>
  )
}

export default ReportsPage
