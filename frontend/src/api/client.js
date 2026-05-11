import axios from 'axios'

const client = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

client.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      // Lazy import avoids circular dep; getState() works outside React
      import('../store/authStore').then(({ default: useAuthStore }) => {
        useAuthStore.getState().logout()
        window.location.href = '/login'
      })
    }
    return Promise.reject(err)
  }
)

export default client
