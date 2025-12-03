import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
// 2.x 版本批量导入所有图标（与原有代码一致，确保依赖已安装）
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import App from './App.vue'
import router from './router'

const app = createApp(App)

app.use(createPinia())
app.use(ElementPlus)
app.use(router)

// 批量注册所有图标（遍历对象时增加类型判断，避免潜在警告）
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  // 确保是有效的 Vue 组件再注册
  if (component && component.name) {
    app.component(key, component)
  }
}

app.mount('#app')