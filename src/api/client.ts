import axios from 'axios'
import { getGuestId, getToken, setToken } from '@/lib/session'
import { queryClient } from '@/lib/queryClient'

export const api = axios.create({ baseURL: '/api', timeout: 8000 })

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  config.headers.set('X-Guest-Id', getGuestId())
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401 && getToken()) {
      setToken(null)
      queryClient.clear()
      queryClient.setQueryData(['session'], null)
      window.dispatchEvent(new CustomEvent('kurio:session-expired'))
    }
    return Promise.reject(error)
  },
)