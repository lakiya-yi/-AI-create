import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
})

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      const currentPath = window.location.pathname
      if (currentPath !== '/login' && currentPath !== '/gallery') {
        window.location.href = `/login?redirect=${encodeURIComponent(currentPath)}`
      }
    }
    return Promise.reject(error)
  }
)

export async function fetchCurrentUser() {
  const { data } = await axios.get('/api/users/current', { withCredentials: true })
  return data
}

export async function login(username, password) {
  const { data } = await axios.post('/api/user/login', { username, password }, { withCredentials: true })
  return data
}

export async function register(username, password, confirmPassword) {
  const { data } = await axios.post('/api/user/regist', { username, password, confirmPassword }, { withCredentials: true })
  return data
}

export async function logout() {
  const { data } = await axios.post('/api/logout', {}, { withCredentials: true })
  return data
}

export default api
