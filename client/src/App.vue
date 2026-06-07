<template>
  <Layout v-if="!isLoginPage">
    <router-view />
  </Layout>
  <router-view v-else />
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Layout from './Layout.vue'

const route = useRoute()
const isLoginPage = computed(() => route.path === '/login')
</script>

<style lang="scss">
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

:root {
  /* ====== 背景色 ====== */
  --bg-primary: #0A0A0F;
  --bg-secondary: #111118;
  --bg-tertiary: #18181F;
  --bg-card: rgba(255, 255, 255, 0.03);
  --bg-card-hover: rgba(255, 255, 255, 0.06);
  --bg-card-active: rgba(255, 255, 255, 0.09);

  /* ====== 文字色 ====== */
  --text-primary: #F1F5F9;
  --text-secondary: #94A3B8;
  --text-muted: #64748B;
  --text-dim: #475569;

  /* ====== 强调色（紫罗兰系） ====== */
  --accent-primary: #7C3AED;
  --accent-secondary: #A78BFA;
  --accent-light: #C4B5FD;
  --accent-cyan: #06B6D4;
  --accent-emerald: #10B981;
  --accent-pink: #EC4899;

  /* ====== 渐变 ====== */
  --accent-gradient: linear-gradient(135deg, #7C3AED 0%, #A78BFA 50%, #EC4899 100%);
  --accent-gradient-subtle: linear-gradient(135deg, rgba(124, 58, 237, 0.15), rgba(167, 139, 250, 0.08));
  --glass-bg: rgba(17, 17, 24, 0.85);

  /* ====== 状态色 ====== */
  --success: #10B981;
  --success-bg: rgba(16, 185, 129, 0.1);
  --warning: #F59E0B;
  --warning-bg: rgba(245, 158, 11, 0.1);
  --error: #EF4444;
  --error-bg: rgba(239, 68, 68, 0.1);
  --info: #3B82F6;
  --info-bg: rgba(59, 130, 246, 0.1);

  /* ====== 边框与阴影 ====== */
  --border-color: rgba(255, 255, 255, 0.07);
  --border-hover: rgba(255, 255, 255, 0.12);
  --border-accent: rgba(124, 58, 237, 0.3);
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.35);
  --shadow-lg: 0 8px 30px rgba(0, 0, 0, 0.45);
  --shadow-glow: 0 0 20px rgba(124, 58, 237, 0.15);

  /* ====== 圆角 ====== */
  --radius-xs: 4px;
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-xl: 20px;
  --radius-full: 9999px;

  /* ====== 层级 ====== */
  --z-dropdown: 100;
  --z-sticky: 200;
  --z-modal: 300;
  --z-toast: 400;
  --z-tooltip: 500;

  /* ====== 动画 ====== */
  --ease-out: cubic-bezier(0.4, 0, 0.2, 1);
  --ease-in-out: cubic-bezier(0.4, 0, 0.2, 1);
  --duration-fast: 150ms;
  --duration-normal: 250ms;
  --duration-slow: 350ms;
}

body {
  background: var(--bg-primary);
  color: var(--text-primary);
  font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  line-height: 1.5;
}

/* ====== 滚动条 ====== */
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.08);
  border-radius: 3px;
  &:hover {
    background: rgba(255, 255, 255, 0.15);
  }
}

/* Firefox scrollbar */
* {
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.08) transparent;
}

/* ====== 全局组件样式 ====== */

/* 渐变按钮 */
.gradient-btn {
  background: var(--accent-gradient);
  border: none;
  color: white;
  font-weight: 500;
  cursor: pointer;
  transition: all var(--duration-normal) var(--ease-out);

  &:hover {
    filter: brightness(1.1);
    box-shadow: 0 4px 16px rgba(124, 58, 237, 0.4);
    transform: translateY(-1px);
    color: white;
  }

  &:active {
    transform: translateY(0) scale(0.97);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    transform: none;
    box-shadow: none;
  }
}

/* 玻璃卡片 */
.glass-card {
  background: var(--glass-bg);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-color);
}

/* 悬浮卡片效果 */
.hover-card {
  transition: all var(--duration-slow) var(--ease-out);

  &:hover {
    transform: translateY(-3px);
    box-shadow: var(--shadow-lg);
    border-color: var(--border-hover);
  }
}

/* Element Plus 全局覆盖 */
.el-button--primary {
  --el-button-bg-color: var(--accent-primary);
  --el-button-border-color: var(--accent-primary);
  --el-button-hover-bg-color: #6D28D9;
  --el-button-hover-border-color: #6D28D9;
  --el-button-active-bg-color: #5B21B6;
  --el-button-active-border-color: #5B21B6;
}

.el-card {
  --el-card-bg-color: var(--bg-secondary);
  --el-card-border-color: var(--border-color);
  border-radius: var(--radius-md);
}

.el-input__wrapper,
.el-textarea__inner {
  background-color: var(--bg-card) !important;
  box-shadow: 0 0 0 1px var(--border-color) !important;
}

.el-input__inner,
.el-textarea__inner {
  color: var(--text-primary) !important;

  &::placeholder {
    color: var(--text-muted) !important;
  }
}

/* 选择框下拉菜单 */
.el-select-dropdown {
  background-color: var(--bg-tertiary) !important;
  border: 1px solid var(--border-color) !important;
}

.el-select-dropdown__item {
  color: var(--text-secondary) !important;

  &.hover,
  &:hover {
    background-color: var(--bg-card-hover) !important;
    color: var(--text-primary) !important;
  }

  &.selected {
    color: var(--accent-secondary) !important;
  }
}

/* 无障碍：减少动画偏好 */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
</style>
