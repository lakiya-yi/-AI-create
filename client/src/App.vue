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
  --bg-primary: #0d0d0d;
  --bg-secondary: #121212;
  --bg-card: rgba(255, 255, 255, 0.04);
  --bg-card-hover: rgba(255, 255, 255, 0.07);
  --text-primary: #f8fafc;
  --text-secondary: #9ca3af;
  --text-muted: #6b7280;
  --accent-primary: #7C3AED;
  --accent-secondary: #A78BFA;
  --accent-cyan: #06B6D4;
  --accent-gradient: linear-gradient(90deg, #7C3AED, #A78BFA);
  --success: #10B981;
  --error: #ef4444;
  --warning: #f59e0b;
  --border-color: rgba(255, 255, 255, 0.08);
  --border-accent: rgba(124, 58, 237, 0.25);
  --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.3);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.4);
  --shadow-lg: 0 8px 24px rgba(0, 0, 0, 0.5);
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --radius-xl: 24px;
  --z-dropdown: 100;
  --z-sticky: 200;
  --z-modal: 300;
  --z-toast: 400;
}

body {
  background: var(--bg-primary);
  color: var(--text-primary);
  font-family: 'Inter', 'PingFang SC', 'Noto Sans SC', sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

::-webkit-scrollbar {
  width: 6px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 3px;

  &:hover {
    background: rgba(255, 255, 255, 0.2);
  }
}

.gradient-btn {
  background: linear-gradient(90deg, #7C3AED, #A78BFA);
  border: none;
  color: white;
  transition: all 0.25s ease;

  &:hover {
    background: linear-gradient(90deg, #6D28D9, #8B5CF6);
    color: white;
    box-shadow: 0 4px 15px rgba(124, 58, 237, 0.4);
    transform: translateY(-1px);
  }

  &:active {
    transform: scale(0.98);
  }
}

.glass-card {
  background: var(--bg-card);
  backdrop-filter: blur(12px);
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-color);
}

.hover-card {
  transition: all 0.3s ease;

  &:hover {
    transform: translateY(-4px);
    box-shadow: var(--shadow-lg);
  }
}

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
