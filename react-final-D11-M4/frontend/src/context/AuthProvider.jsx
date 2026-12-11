import { useEffect, useState } from 'react'
import * as api from '../api.js'
import { clearTokens, getAccessToken, saveTokens } from '../utils/tokenStorage.js'
import { AuthContext } from './AuthContext.js'

function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // есть токен — сначала проверяем его на сервере, иначе сразу «гость»
  const [status, setStatus] = useState(() => (getAccessToken() ? 'checking' : 'ready'))

  useEffect(() => {
    api.setUnauthorizedHandler(() => setUser(null))
  }, [])

  useEffect(() => {
    if (status !== 'checking') {
      return
    }
    let ignore = false
    api
      .fetchMe()
      .then((me) => !ignore && setUser(me))
      // токен отвергнут — забываем его; сервер недоступен — токены не трогаем
      .catch((error) => !ignore && error.status === 401 && clearTokens())
      .finally(() => !ignore && setStatus('ready'))
    return () => {
      ignore = true
    }
  }, [status])

  async function login(username, password) {
    saveTokens(await api.login(username, password))
    const me = await api.fetchMe()
    setUser(me)
    return me
  }

  async function register(data) {
    await api.register(data)
    return login(data.username, data.password)
  }

  async function updateProfile(data) {
    setUser(await api.updateMe(data))
  }

  function logout() {
    clearTokens()
    setUser(null)
  }

  const value = { user, status, login, register, updateProfile, logout }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
