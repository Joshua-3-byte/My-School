import axios from 'axios'

const api = axios.create({
  // If VITE_API_URL exists, use it. Otherwise, fallback to '/api'
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

// Attach a request id so we can distinguish "session expired" from a fresh 401 on login
let isRefreshing = false
let pendingRequests = []

const onSessionExpired = () => {
  // Fire a global event — AuthContext listens and clears state
  window.dispatchEvent(new CustomEvent('auth:expired'))
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const url = error?.config?.url || ''

    // Never intercept the login endpoint — a 401 there is "wrong credentials", not "expired"
    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/profile')

    if (status === 401 && !isAuthEndpoint) {
      onSessionExpired()
    }

    return Promise.reject(error)
  }
)

export default api