import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { fetchCurrentUser as apiFetchUser, logout as apiLogout } from '../api'

export const useUserStore = defineStore('user', () => {
  const user = ref(null)
  const isLoggedIn = ref(false)
  const loading = ref(false)

  const userName = computed(() => user.value?.username || '用户')
  const userRole = computed(() => user.value?.role || 'user')
  const isAdmin = computed(() => isLoggedIn.value && userRole.value === 'admin')
  const userAvatar = computed(() => user.value?.avatar || '')

  async function checkAuth() {
    loading.value = true
    try {
      const result = await apiFetchUser()
      if (result.success && result.isLoggedIn) {
        user.value = result.user
        isLoggedIn.value = true
      } else {
        user.value = null
        isLoggedIn.value = false
      }
    } catch {
      user.value = null
      isLoggedIn.value = false
    } finally {
      loading.value = false
    }
  }

  async function logoutUser() {
    try {
      await apiLogout()
    } catch {
      // ignore
    }
    user.value = null
    isLoggedIn.value = false
  }

  return { user, isLoggedIn, loading, userName, userRole, isAdmin, userAvatar, checkAuth, logoutUser }
})
