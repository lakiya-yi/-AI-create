<template>
  <div class="layout">
    <aside class="sidebar">
      <div class="sidebar-brand" @click="$router.push('/gallery')">
        <div class="brand-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2L2 7l10 5 10-5-10-5z"/>
            <path d="M2 17l10 5 10-5"/>
            <path d="M2 12l10 5 10-5"/>
          </svg>
        </div>
        <span class="brand-text">轻量AI</span>
      </div>

      <nav class="sidebar-nav">
        <router-link to="/gallery" class="nav-item" :class="{ active: $route.path === '/gallery' }">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
          <span>作品广场</span>
        </router-link>

        <router-link v-if="userStore.isLoggedIn" to="/my-works" class="nav-item" :class="{ active: $route.path === '/my-works' }">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>
          <span>我的作品</span>
        </router-link>

        <router-link v-if="userStore.isLoggedIn" to="/create" class="nav-item" :class="{ active: $route.path === '/create' }">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
          <span>创作中心</span>
        </router-link>

        <router-link v-if="userStore.isLoggedIn" to="/chat" class="nav-item" :class="{ active: $route.path === '/chat' }">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
          <span>AI交流</span>
        </router-link>

        <router-link v-if="userStore.isAdmin" to="/admin" class="nav-item" :class="{ active: $route.path === '/admin' }">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          <span>管理后台</span>
        </router-link>
      </nav>

      <div class="sidebar-footer">
        <template v-if="userStore.isLoggedIn">
          <div class="user-info">
            <div class="user-avatar">{{ userStore.userName.charAt(0) }}</div>
            <div class="user-meta">
              <span class="user-name">{{ userStore.userName }}</span>
              <span class="user-role">{{ userStore.isAdmin ? '管理员' : '用户' }}</span>
            </div>
          </div>
          <button class="logout-btn" @click="handleLogout" title="退出登录">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/></svg>
          </button>
        </template>
        <router-link v-else to="/login" class="login-link">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M13 12H3"/></svg>
          <span>登录</span>
        </router-link>
      </div>
    </aside>

    <main class="main-content">
      <slot />
    </main>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from './stores/user'

const router = useRouter()
const userStore = useUserStore()

onMounted(() => {
  userStore.checkAuth()
})

async function handleLogout() {
  await userStore.logoutUser()
  ElMessage.success('已退出登录')
  router.push('/login')
}
</script>

<style lang="scss" scoped>
.layout {
  display: flex;
  min-height: 100vh;
  background: #0d0d0d;
}

.sidebar {
  width: 220px;
  min-width: 220px;
  background: #121212;
  border-right: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  padding: 16px 12px;
  position: sticky;
  top: 0;
  height: 100vh;
  overflow-y: auto;
  z-index: 100;
}

.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  margin-bottom: 24px;
  cursor: pointer;

  .brand-icon {
    color: #A78BFA;
  }

  .brand-text {
    font-size: 1.15rem;
    font-weight: 700;
    background: linear-gradient(90deg, #A78BFA, #7C3AED);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }
}

.sidebar-nav {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 10px;
  color: #9ca3af;
  text-decoration: none;
  font-size: 0.9rem;
  transition: all 0.2s ease;
  cursor: pointer;

  &:hover {
    background: rgba(124, 58, 237, 0.1);
    color: #e5e7eb;
  }

  &.active {
    background: rgba(124, 58, 237, 0.18);
    color: #A78BFA;
  }
}

.sidebar-footer {
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  padding-top: 12px;
  margin-top: auto;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  flex: 1;
}

.user-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: linear-gradient(135deg, #7C3AED, #A78BFA);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.85rem;
  font-weight: 600;
}

.user-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;

  .user-name {
    font-size: 0.85rem;
    color: #e5e7eb;
    font-weight: 500;
  }

  .user-role {
    font-size: 0.7rem;
    color: #6b7280;
  }
}

.logout-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: #6b7280;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;

  &:hover {
    background: rgba(239, 68, 68, 0.1);
    color: #ef4444;
  }
}

.login-link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 10px;
  color: #9ca3af;
  text-decoration: none;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    background: rgba(124, 58, 237, 0.1);
    color: #e5e7eb;
  }
}

.main-content {
  flex: 1;
  overflow-x: hidden;
}

@media (max-width: 768px) {
  .sidebar {
    width: 60px;
    min-width: 60px;
    padding: 12px 8px;
  }

  .brand-text,
  .nav-item span,
  .user-meta,
  .login-link span,
  .logout-btn {
    display: none;
  }

  .nav-item {
    justify-content: center;
    padding: 10px;
  }

  .sidebar-brand {
    justify-content: center;
    padding: 8px;
  }

  .user-info {
    justify-content: center;
  }
}
</style>
