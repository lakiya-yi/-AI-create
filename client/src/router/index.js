import { createRouter, createWebHistory } from 'vue-router'
import { ElMessage } from 'element-plus'
import Login from '../views/Login.vue'
import Gallery from '../views/Gallery.vue'
import MyWorks from '../views/MyWorks.vue'
import Create from '../views/Create.vue'
import Admin from '../views/Admin.vue'
import Chat from '../views/Chat.vue'
import ShortDrama from '../views/ShortDrama.vue'

const ShortDramaList = () => import('../views/short-drama/ShortDramaList.vue')
const ShortDramaForm = () => import('../views/short-drama/ShortDramaForm.vue')
const ShortDramaWorkflow = () => import('../views/short-drama/ShortDramaWorkflow.vue')
const ShortDramaResults = () => import('../views/short-drama/ShortDramaResults.vue')
const ShortDramaEditor = () => import('../views/short-drama/ShortDramaEditor.vue')

const routes = [
  {
    path: '/',
    redirect: '/gallery'
  },
  {
    path: '/login',
    name: 'Login',
    component: Login,
    meta: { noAuthRequired: true }
  },
  {
    path: '/gallery',
    name: 'Gallery',
    component: Gallery,
    meta: { noAuthRequired: true }
  },
  {
    path: '/my-works',
    name: 'MyWorks',
    component: MyWorks,
    meta: { requiresAuth: true }
  },
  {
    path: '/chat',
    name: 'Chat',
    component: Chat,
    meta: { requiresAuth: true }
  },
  {
    path: '/create',
    name: 'Create',
    component: Create,
    meta: { requiresAuth: true }
  },
  {
    path: '/short-drama',
    name: 'ShortDrama',
    component: ShortDrama,
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'ShortDramaList',
        component: ShortDramaList
      },
      {
        path: 'new',
        name: 'ShortDramaNew',
        component: ShortDramaForm
      },
      {
        path: 'projects/:projectId/edit',
        name: 'ShortDramaEdit',
        component: ShortDramaForm
      },
      {
        path: 'projects/:projectId/workflow',
        name: 'ShortDramaWorkflow',
        component: ShortDramaWorkflow
      },
      {
        path: 'projects/:projectId/results',
        name: 'ShortDramaResults',
        component: ShortDramaResults
      },
      {
        path: 'projects/:projectId/editor',
        name: 'ShortDramaEditor',
        component: ShortDramaEditor
      }
    ]
  },
  {
    path: '/admin',
    name: 'Admin',
    component: Admin,
    meta: { requiresAuth: true, requiresAdmin: true }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// 路由守卫 - 直接通过API获取登录状态（无需token）
router.beforeEach(async (to, from, next) => {
  // 初始化认证状态和角色
  let isAuthenticated = false
  let userRole = 'user'

  try {
    console.log('=== 路由导航 ===')
    console.log('导航目标:', to.path)
    console.log('目标路由类型:', to.meta.noAuthRequired ? '公开路由（无需登录）' : (to.meta.requiresAuth ? '需登录路由' : '默认路由'))

    // 核心：直接请求API获取当前用户状态（无需携带token）
    // 注：若API需基于cookie会话识别用户，需确保请求自动携带cookie（浏览器默认会携带同域cookie）
    const response = await fetch('/api/users/current', {
      credentials: 'include' // 关键：允许跨域请求携带cookie（若前端与后端端口不同，需添加此配置）
    })
    const result = await response.json()
    console.log('API返回的登录状态:', result)

    // 根据API返回更新认证状态和角色
    if (result.success) {
      isAuthenticated = result.isLoggedIn
      userRole = result.user?.role || 'user'
    }

    // 权限判断逻辑
    // 情况1：需登录但未认证
    if (to.meta.requiresAuth && !isAuthenticated) {
      console.log('❌ 权限不足：需登录，当前未认证 → 重定向到登录页')
      ElMessage.warning('请先登录后再访问该页面')
      next(`/login?redirect=${encodeURIComponent(to.fullPath)}`)
    }
    // 情况2：需管理员权限但角色不符
    else if (to.meta.requiresAdmin && userRole !== 'admin') {
      console.log(`❌ 权限不足：需管理员角色，当前角色=${userRole} → 重定向到作品列表页`)
      ElMessage.error('没有管理员权限，已为您返回作品广场')
      next('/gallery')
    }
    // 情况3：允许访问
    else {
      const logText = to.meta.noAuthRequired 
        ? '✅ 允许访问：公开路由，无需认证' 
        : `✅ 允许访问：已认证（角色=${userRole}）`
      console.log(logText)
      next()
    }

  } catch (error) {
    // API请求失败处理（如网络错误、后端服务异常）
    console.error('⚠️ 登录状态API请求失败:', error.message)
    // 需登录的路由默认判定为未认证，重定向到登录页；公开路由允许访问
    if (to.meta.requiresAuth) {
      console.log('❌ API请求失败，需登录路由 → 重定向到登录页')
      ElMessage.error('登录状态校验失败，请重新登录')
      next(`/login?redirect=${encodeURIComponent(to.fullPath)}`)
    } else {
      console.log('✅ API请求失败，公开路由 → 允许访问')
      ElMessage.warning('当前网络异常，部分功能可能不可用')
      next()
    }
  }
})

export default router
