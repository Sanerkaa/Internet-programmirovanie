// Вся работа с API Django — в этом модуле.
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from './utils/tokenStorage.js'

const API_URL = import.meta.env.VITE_API_URL ?? ''
const UNAVAILABLE =
  'Сервер недоступен. Проверьте, что Django запущен: python manage.py runserver'

let onUnauthorized = () => {}

// AuthProvider подписывается: refresh истёк — пользователь выходит, страница уводит на вход
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

async function send(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {}
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) {
    headers['Content-Type'] = 'application/json'
  }
  const token = getAccessToken()
  if (auth && token) {
    headers.Authorization = `Bearer ${token}`
  }
  let response
  try {
    response = await fetch(API_URL + path, {
      method,
      headers,
      // FormData (фото) уходит как multipart: Content-Type с границей ставит браузер
      body: body === undefined || isForm ? body : JSON.stringify(body),
    })
  } catch {
    throw new Error(UNAVAILABLE)
  }
  if (response.status === 502 || response.status === 504) {
    throw new Error(UNAVAILABLE)
  }
  return response
}

// Одно обновление токена на всех: если несколько запросов одновременно получили 401,
// первый запускает обновление, остальные ждут тот же Promise.
let refreshing = null

function refreshAccessToken() {
  if (refreshing === null) {
    refreshing = send('/api/auth/token/refresh/', {
      method: 'POST',
      body: { refresh: getRefreshToken() },
      auth: false,
    })
      .then(async (response) => {
        if (!response.ok) {
          return false
        }
        saveTokens(await response.json())
        return true
      })
      .catch(() => false)
      .finally(() => {
        refreshing = null
      })
  }
  return refreshing
}

function errorMessage(data) {
  if (typeof data.detail === 'string') {
    return data.detail
  }
  return Object.values(data)
    .map((messages) => [].concat(messages).join(' '))
    .join(' ')
}

async function fetchWithRefresh(path, options) {
  let response = await send(path, options)
  if (response.status === 401 && getRefreshToken()) {
    if (await refreshAccessToken()) {
      response = await send(path, options)
    } else {
      // refresh истёк или испорчен — аккуратный выход
      clearTokens()
      onUnauthorized()
    }
  }
  if (!response.ok) {
    let message = `Сервер ответил ошибкой ${response.status}`
    let data = null
    try {
      data = await response.json()
      message = errorMessage(data) || message
    } catch {
      // тело ответа не JSON (например, страница ошибки Django) — общее сообщение
    }
    const error = new Error(message)
    error.status = response.status
    // исходный ответ DRF { "поле": ["сообщение"] } — чтобы показать ошибку под полем
    error.data = data
    throw error
  }
  return response
}

async function request(path, options) {
  const response = await fetchWithRefresh(path, options)
  return response.status === 204 ? null : response.json()
}

function query(params) {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== '' && value != null),
  ).toString()
  return search ? `?${search}` : ''
}

// --- вход ---
export const login = (username, password) =>
  request('/api/auth/token/', { method: 'POST', body: { username, password }, auth: false })
export const register = (data) =>
  request('/api/auth/register/', { method: 'POST', body: data, auth: false })
export const fetchMe = () => request('/api/auth/me/')
export const updateMe = (data) => request('/api/auth/me/', { method: 'PATCH', body: data })

// --- каталог (открыт всем) ---
export const fetchParts = (params) => request(`/api/catalog/parts/${query(params)}`)
export const fetchPart = (id) => request(`/api/catalog/parts/${id}/`)
export const fetchCategories = () => request('/api/catalog/categories/')
export const fetchManufacturers = () => request('/api/catalog/manufacturers/')
export const fetchCarModels = () => request('/api/catalog/car-models/')

// --- гараж ---
export const fetchGarage = () => request('/api/garage/')
export const addGarageCar = (data) => request('/api/garage/', { method: 'POST', body: data })
export const removeGarageCar = (id) => request(`/api/garage/${id}/`, { method: 'DELETE' })
export const checkGarage = (partIds) =>
  request('/api/garage/check/', { method: 'POST', body: { part_ids: partIds } })

// --- заказы покупателя ---
export const createOrder = (order) => request('/api/orders/', { method: 'POST', body: order })
export const fetchOrders = () => request('/api/orders/')
export const fetchOrder = (id) => request(`/api/orders/${id}/`)
export const cancelOrder = (id) => request(`/api/orders/${id}/cancel/`, { method: 'POST' })

// --- рабочее место менеджера ---
export const fetchStaffOrders = (status) => request(`/api/manager/orders/${query({ status })}`)
export const fetchStaffOrder = (id) => request(`/api/manager/orders/${id}/`)
export const changeOrderStatus = (id, status) =>
  request(`/api/manager/orders/${id}/transition/`, { method: 'POST', body: { status } })
export const fetchStaffParts = (params) => request(`/api/manager/parts/${query(params)}`)
export const fetchStaffPart = (id) => request(`/api/manager/parts/${id}/`)
export const saveStaffPart = (id, formData) =>
  request(id ? `/api/manager/parts/${id}/` : '/api/manager/parts/', {
    method: id ? 'PATCH' : 'POST',
    body: formData,
  })

// --- отчёты (модуль М4) ---
export const fetchReport = (period) => request(`/api/manager/reports/${query(period)}`)

// CSV формирует сервер; скачиваем с токеном через fetch и Blob, а не простой ссылкой
export async function downloadReportCsv(period) {
  const response = await fetchWithRefresh(`/api/manager/reports/csv/${query(period)}`)
  const blob = await response.blob()
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const filename = disposition.match(/filename="(.+)"/)?.[1] ?? 'report.csv'
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
