import { useEffect, useRef, useState } from 'react'

// Загрузка данных с защитой от гонки ответов: устаревший ответ (пользователь уже
// сменил фильтр или страницу) не перезапишет свежий. reload — повтор после ошибки.
// load вызывается заново, когда меняется key — строка с параметрами запроса.
export function useFetch(load, key) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null, key })
  const [attempt, setAttempt] = useState(0)

  // load пересоздаётся при каждой отрисовке, поэтому храним последнюю версию в ref:
  // запрос повторяется только при смене key или по reload
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    let ignore = false
    loadRef.current()
      .then((data) => {
        if (!ignore) {
          setState({ status: 'ready', data, error: null, key })
        }
      })
      .catch((error) => {
        if (!ignore) {
          setState({ status: 'error', data: null, error, key })
        }
      })
    return () => {
      ignore = true
    }
  }, [key, attempt])

  // пока ответ на новый key не пришёл — показываем «загрузку», а не старые данные
  const current = state.key === key ? state : { status: 'loading', data: null, error: null }

  function reload() {
    setState((prev) => ({ ...prev, key: null }))
    setAttempt((prev) => prev + 1)
  }

  function setData(update) {
    setState((prev) => ({ ...prev, data: update(prev.data) }))
  }

  return { ...current, reload, setData }
}
