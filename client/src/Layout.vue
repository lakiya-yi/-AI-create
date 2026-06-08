<template>
  <div class="layout" :class="{ 'sidebar-collapsed': isCollapsed }">
    <aside class="sidebar" :style="!isCollapsed ? { width: sidebarWidth + 'px', minWidth: sidebarWidth + 'px' } : {}">
      <!-- 折叠按钮 -->
      <button class="collapse-toggle" @click="toggleCollapse" :title="isCollapsed ? '展开侧边栏' : '收起侧边栏'" aria-label="切换侧边栏">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline v-if="!isCollapsed" points="15 18 9 12 15 6"/>
          <polyline v-else points="9 18 15 12 9 6"/>
        </svg>
      </button>

      <!-- 拖拽伸缩条 -->
      <div
        v-if="!isCollapsed && !isMobile"
        class="resize-handle"
        @mousedown="startResize"
        title="拖拽调整宽度"
      ></div>

      <!-- 品牌区域 -->
      <div class="sidebar-brand" @click="$router.push('/gallery')">
        <div class="brand-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2L2 7l10 5 10-5-10-5z"/>
            <path d="M2 17l10 5 10-5"/>
            <path d="M2 12l10 5 10-5"/>
          </svg>
        </div>
        <transition name="fade-slide">
          <span v-show="!isCollapsed" class="brand-text">轻量AI</span>
        </transition>
      </div>

      <!-- 导航菜单 -->
      <nav class="sidebar-nav">
        <router-link to="/gallery" class="nav-item" :class="{ active: $route.path === '/gallery' }">
          <div class="nav-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
          </div>
          <transition name="fade-slide">
            <span v-show="!isCollapsed" class="nav-label">作品广场</span>
          </transition>
          <div v-if="!isCollapsed && $route.path === '/gallery'" class="active-indicator"></div>
        </router-link>

        <router-link v-if="userStore.isLoggedIn" to="/my-works" class="nav-item" :class="{ active: $route.path === '/my-works' }">
          <div class="nav-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>
          </div>
          <transition name="fade-slide">
            <span v-show="!isCollapsed" class="nav-label">我的作品</span>
          </transition>
          <div v-if="!isCollapsed && $route.path === '/my-works'" class="active-indicator"></div>
        </router-link>

        <router-link v-if="userStore.isLoggedIn" to="/create" class="nav-item" :class="{ active: $route.path === '/create' }">
          <div class="nav-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
          </div>
          <transition name="fade-slide">
            <span v-show="!isCollapsed" class="nav-label">创作中心</span>
          </transition>
          <div v-if="!isCollapsed && $route.path === '/create'" class="active-indicator"></div>
        </router-link>

        <router-link v-if="userStore.isLoggedIn" to="/short-drama" class="nav-item" :class="{ active: $route.path.startsWith('/short-drama') }">
          <div class="nav-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16M4 12h16M4 19h10"/><path d="M18 16l3 3-3 3"/></svg>
          </div>
          <transition name="fade-slide">
            <span v-show="!isCollapsed" class="nav-label">AI短剧</span>
          </transition>
          <div v-if="!isCollapsed && $route.path.startsWith('/short-drama')" class="active-indicator"></div>
        </router-link>

        <router-link v-if="userStore.isLoggedIn" to="/chat" class="nav-item" :class="{ active: $route.path === '/chat' }">
          <div class="nav-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
          </div>
          <transition name="fade-slide">
            <span v-show="!isCollapsed" class="nav-label">AI交流</span>
          </transition>
          <div v-if="!isCollapsed && $route.path === '/chat'" class="active-indicator"></div>
        </router-link>

        <router-link v-if="userStore.isAdmin" to="/admin" class="nav-item" :class="{ active: $route.path === '/admin' }">
          <div class="nav-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <transition name="fade-slide">
            <span v-show="!isCollapsed" class="nav-label">管理后台</span>
          </transition>
          <div v-if="!isCollapsed && $route.path === '/admin'" class="active-indicator"></div>
        </router-link>
      </nav>

      <!-- 底部用户区 -->
      <div class="sidebar-footer">
        <template v-if="userStore.isLoggedIn">
          <div class="user-info">
            <div class="user-avatar">{{ userStore.userName.charAt(0) }}</div>
            <transition name="fade-slide">
              <div v-show="!isCollapsed" class="user-meta">
                <span class="user-name">{{ userStore.userName }}</span>
                <span class="user-role">{{ userStore.isAdmin ? '管理员' : '用户' }}</span>
              </div>
            </transition>
          </div>
          <button class="logout-btn" @click="handleLogout" title="退出登录" aria-label="退出登录">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/></svg>
          </button>
        </template>
        <router-link v-else to="/login" class="login-link">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M13 12H3"/></svg>
          <transition name="fade-slide">
            <span v-show="!isCollapsed">登录</span>
          </transition>
        </router-link>
      </div>
    </aside>

    <!-- 遮罩层（移动端） -->
    <div v-if="isMobile && !isCollapsed" class="sidebar-overlay" @click="toggleCollapse"></div>

    <main class="main-content">
      <slot />
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from './stores/user'

const router = useRouter()
const userStore = useUserStore()

const isCollapsed = ref(false)
const isMobile = ref(false)
const sidebarWidth = ref(240)
const isResizing = ref(false)
const MIN_WIDTH = 180
const MAX_WIDTH = 400
const DEFAULT_WIDTH = 240
const COLLAPSE_THRESHOLD = 120

// 从 localStorage 恢复状态
const savedState = localStorage.getItem('sidebar-collapsed')
if (savedState !== null) {
  isCollapsed.value = savedState === 'true'
}

const savedWidth = localStorage.getItem('sidebar-width')
if (savedWidth) {
  sidebarWidth.value = Math.min(Math.max(parseInt(savedWidth), MIN_WIDTH), MAX_WIDTH)
}

function checkMobile() {
  const wasMobile = isMobile.value
  isMobile.value = window.innerWidth < 768
  if (isMobile.value && !wasMobile) {
    isCollapsed.value = true
  }
}

function toggleCollapse() {
  isCollapsed.value = !isCollapsed.value
  localStorage.setItem('sidebar-collapsed', String(isCollapsed.value))
  if (!isCollapsed.value) {
    sidebarWidth.value = DEFAULT_WIDTH
    localStorage.setItem('sidebar-width', String(DEFAULT_WIDTH))
  }
}

// 拖拽伸缩
function startResize(e) {
  if (isMobile.value || isCollapsed.value) return
  isResizing.value = true
  const startX = e.clientX
  const startWidth = sidebarWidth.value

  function onMouseMove(e) {
    if (!isResizing.value) return
    const delta = e.clientX - startX
    let newWidth = startWidth + delta

    // 拖拽到阈值以下自动折叠
    if (newWidth < COLLAPSE_THRESHOLD) {
      isResizing.value = false
      isCollapsed.value = true
      localStorage.setItem('sidebar-collapsed', 'true')
      cleanup()
      return
    }

    newWidth = Math.min(Math.max(newWidth, MIN_WIDTH), MAX_WIDTH)
    sidebarWidth.value = newWidth
  }

  function onMouseUp() {
    if (!isResizing.value) return
    isResizing.value = false
    localStorage.setItem('sidebar-width', String(sidebarWidth.value))
    cleanup()
  }

  function cleanup() {
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }

  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'
}

onMounted(() => {
  userStore.checkAuth()
  checkMobile()
  window.addEventListener('resize', checkMobile)
})

onUnmounted(() => {
  window.removeEventListener('resize', checkMobile)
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
  background: var(--bg-primary);
}

/* ====== 侧边栏 ====== */
.sidebar {
  background: linear-gradient(180deg, #13131A 0%, #0E0E14 100%);
  border-right: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  padding: 16px 12px;
  position: sticky;
  top: 0;
  height: 100vh;
  overflow-y: auto;
  overflow-x: hidden;
  z-index: var(--z-sticky);

  &::-webkit-scrollbar {
    width: 3px;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(167, 139, 250, 0.2);
    border-radius: 3px;
  }
}

/* 折叠态 */
.layout.sidebar-collapsed .sidebar {
  width: 68px !important;
  min-width: 68px !important;
  padding: 16px 8px;
  align-items: center;
}

/* ====== 拖拽伸缩条 ====== */
.resize-handle {
  position: absolute;
  top: 0;
  right: 0;
  width: 4px;
  height: 100%;
  cursor: col-resize;
  z-index: 20;
  transition: background 0.15s ease;

  &::after {
    content: '';
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 2px;
    height: 40px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.06);
    transition: background 0.15s ease, height 0.15s ease;
  }

  &:hover::after,
  &:active::after {
    background: var(--accent-secondary);
    height: 60px;
    box-shadow: 0 0 8px rgba(167, 139, 250, 0.4);
  }
}

.layout.sidebar-collapsed .resize-handle {
  display: none;
}

/* ====== 折叠按钮 ====== */
.collapse-toggle {
  position: absolute;
  top: 50%;
  right: -13px;
  transform: translateY(-50%);
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 1px solid rgba(124, 58, 237, 0.25);
  background: var(--bg-secondary);
  color: var(--accent-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
  transition: all 0.25s ease;

  &:hover {
    background: var(--accent-primary);
    color: white;
    border-color: var(--accent-primary);
    box-shadow: 0 2px 8px rgba(124, 58, 237, 0.35);
    transform: translateY(-50%) scale(1.08);
  }

  &:active {
    transform: translateY(-50%) scale(0.95);
  }
}

.layout.sidebar-collapsed .collapse-toggle svg {
  transform: rotate(180deg);
}

.collapse-toggle svg {
  transition: transform 0.3s ease;
}

/* ====== 品牌区域 ====== */
.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  margin-bottom: 20px;
  cursor: pointer;
  position: relative;
  border-radius: var(--radius-md);

  &:hover {
    background: rgba(124, 58, 237, 0.08);
  }
}

.layout.sidebar-collapsed .sidebar-brand {
  justify-content: center;
  padding: 10px;
}

.brand-icon {
  color: var(--accent-secondary);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  filter: drop-shadow(0 0 6px rgba(167, 139, 250, 0.4));
}

.brand-text {
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  background: linear-gradient(135deg, #A78BFA 0%, #7C3AED 50%, #EC4899 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  white-space: nowrap;
}

/* ====== 导航菜单 ====== */
.sidebar-nav {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 14px;
  border-radius: var(--radius-md);
  color: var(--text-secondary);
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 450;
  position: relative;
  cursor: pointer;
  transition: all 0.2s ease;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: radial-gradient(circle at left center, rgba(124, 58, 237, 0.12), transparent 70%);
    opacity: 0;
    transition: opacity 0.25s ease;
  }

  &:hover {
    color: var(--text-primary);
    background: rgba(255, 255, 255, 0.04);

    &::before {
      opacity: 1;
    }
  }

  &.active {
    color: var(--accent-secondary);
    background: rgba(124, 58, 237, 0.12);

    &::before {
      opacity: 1;
    }

    .nav-icon {
      filter: drop-shadow(0 0 4px rgba(167, 139, 250, 0.5));
    }
  }
}

.layout.sidebar-collapsed .nav-item {
  justify-content: center;
  padding: 11px;
  border-radius: var(--radius-md);

  .nav-tooltip {
    display: block;
  }
}

.nav-icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  transition: filter 0.2s ease;
}

.nav-label {
  white-space: nowrap;
  flex: 1;
}

.active-indicator {
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 60%;
  border-radius: 0 3px 3px 0;
  background: linear-gradient(180deg, #A78BFA, #7C3AED);
  box-shadow: 0 0 8px rgba(124, 58, 237, 0.5);
}

/* ====== 底部用户区 ====== */
.sidebar-footer {
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  padding-top: 14px;
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 6px;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border-radius: var(--radius-md);
  flex: 1;
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.04);
  }
}

.layout.sidebar-collapsed .user-info {
  justify-content: center;
  padding: 6px;
}

.user-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: linear-gradient(135deg, #7C3AED 0%, #A78BFA 60%, #EC4899 100%);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.9rem;
  font-weight: 600;
  flex-shrink: 0;
  box-shadow: 0 2px 8px rgba(124, 58, 237, 0.3);
}

.user-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow: hidden;

  .user-name {
    font-size: 0.87rem;
    color: var(--text-primary);
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .user-role {
    font-size: 0.72rem;
    color: var(--text-muted);
  }
}

.logout-btn {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-sm);
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.2s ease;

  &:hover {
    background: rgba(239, 68, 68, 0.1);
    color: #F87171;
  }
}

.login-link {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  color: var(--text-secondary);
  text-decoration: none;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.2s ease;
  width: 100%;

  &:hover {
    background: rgba(124, 58, 237, 0.1);
    color: var(--text-primary);
  }
}

.layout.sidebar-collapsed .login-link {
  justify-content: center;
  padding: 10px;
}

/* ====== 主内容区 ====== */
.main-content {
  flex: 1;
  overflow-x: hidden;
  min-width: 0;
  transition: margin-left 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

/* ====== 遮罩层（移动端） ====== */
.sidebar-overlay {
  display: none;
}

/* ====== 过渡动画 ====== */
.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: opacity 0.2s ease, transform 0.25s ease, max-width 0.25s ease;
}
.fade-slide-enter-from,
.fade-slide-leave-to {
  opacity: 0;
  transform: translateX(-8px);
}

/* ====== 响应式 ====== */
@media (max-width: 768px) {
  .sidebar {
    position: fixed;
    left: 0;
    top: 0;
    height: 100vh;
    z-index: var(--z-modal);
    box-shadow: var(--shadow-lg);
    transform: translateX(0);
    transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1),
                width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  }

  .layout.sidebar-collapsed .sidebar {
    transform: translateX(-100%);
    width: 240px;
  }

  .collapse-toggle {
    display: none;
  }

  .sidebar-overlay {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.55);
    backdrop-filter: blur(4px);
    z-index: calc(var(--z-modal) - 1);
    animation: fadeIn 0.2s ease;
  }

  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }
}
</style>
