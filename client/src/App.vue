<template>
  <div id="app" class="app-container">
    <router-view />
  </div>
</template>

<script>
export default {
  name: 'App'
}
</script>

<style lang="scss">
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

.app-container {
  min-height: 100vh;
  background-color: #1e1e1e;
  color: #f8f8f8;
  font-family: 'Inter', 'PingFang SC', sans-serif;
}

// 全局渐变按钮
.gradient-btn {
  background: linear-gradient(90deg, #7B2CFF, #C76EFF);
  border: none;
  color: white;
  transition: all 0.3s ease;
  
  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 15px rgba(123, 44, 255, 0.4);
  }
  
  &:active {
    transform: scale(0.98);
  }
}

// 毛玻璃效果
.glass-card {
  background: rgba(248, 248, 248, 0.1);
  backdrop-filter: blur(10px);
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

// 悬浮卡片效果
.hover-card {
  transition: all 0.3s ease;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  
  &:hover {
    transform: translateY(-5px);
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.25);
  }
}
</style>