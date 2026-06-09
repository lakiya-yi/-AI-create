<template>
    <div class="login-container">
      <div class="login-watermark" aria-hidden="true">
        <span v-for="index in 18" :key="index">本项目仅作为学习开发使用，不作任何商业用途。</span>
      </div>
      <div class="left-panel">
        <div class="inspiration-text">
          <h2>激发创作灵感</h2>
          <p>探索无限可能的AI艺术世界</p>
        </div>
      </div>
      
      <div class="right-panel">
        <el-card class="glass-card login-form">
          <h2 class="form-title">{{ isLogin ? '登录' : '注册' }}</h2>
          
          <el-form :model="form" label-width="auto" class="demo-form">
            <el-form-item label="用户名">
              <el-input 
                v-model="form.username" 
                placeholder="请输入用户名"
                @focus="inputFocused = true"
                @blur="inputFocused = false"
              />
              <div class="input-line" :class="{ 'active': inputFocused }"></div>
            </el-form-item>
            
            <el-form-item label="密码">
              <el-input 
                v-model="form.password" 
                type="password" 
                placeholder="请输入密码"
                @focus="inputFocusedPwd = true"
                @blur="inputFocusedPwd = false"
              />
              <div class="input-line" :class="{ 'active': inputFocusedPwd }"></div>
            </el-form-item>
            
            <el-form-item v-if="!isLogin" label="确认密码">
              <el-input 
                v-model="form.confirmPassword" 
                type="password" 
                placeholder="请再次输入密码"
              />
            </el-form-item>
            
            <el-form-item>
              <el-button 
                class="gradient-btn login-btn" 
                @click="handleSubmit"
                :loading="submitting"
              >
                {{ isLogin ? '登录' : '注册' }}
              </el-button>
            </el-form-item>
          </el-form>
          
          <p class="switch-mode">
            {{ isLogin ? '没有账号？' : '已有账号？' }}
            <span @click="isLogin = !isLogin" class="switch-btn">
              {{ isLogin ? '立即注册' : '立即登录' }}
            </span>
          </p>
        </el-card>
      </div>
    </div>
  </template>
  <script setup>
  import { ref, reactive } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { useUserStore } from '../stores/user'
  
  // 路由实例
  const router = useRouter()
  const route = useRoute()
  const userStore = useUserStore()
  
  // 登录/注册状态切换（true：登录，false：注册）
  const isLogin = ref(true)
  
  // 表单数据（统一管理用户名、密码、确认密码）
  const form = reactive({
    username: '',
    password: '',
    confirmPassword: '' // 仅注册时使用
  })
  
  // 输入框聚焦状态（保留原交互需求）
  const inputFocused = ref(false)
  const inputFocusedPwd = ref(false)
  const submitting = ref(false)

  const redirectTarget = () => {
    const redirect = Array.isArray(route.query.redirect) ? route.query.redirect[0] : route.query.redirect
    return typeof redirect === 'string' && redirect.startsWith('/') ? redirect : '/gallery'
  }
  
  // 统一处理登录/注册提交
  const handleSubmit = async () => {
    // 1. 基础校验：用户名和密码必填
    if (!form.username || !form.password) {
      ElMessage.error('请输入用户名和密码')
      return
    }
  
    // 2. 注册时额外校验：确认密码一致
    if (!isLogin.value && form.password !== form.confirmPassword) {
      ElMessage.error('两次输入的密码不一致')
      return
    }
  
    submitting.value = true
    try {
      // 3. 动态区分接口地址和请求参数
      const isRegisterMode = !isLogin.value
      const apiUrl = isRegisterMode 
        ? '/api/user/regist'  // 注册接口
        : '/api/user/login'     // 登录接口
  
      // 注册时需传递confirmPassword，登录时仅需username和password
      const requestData = isRegisterMode 
        ? { ...form }  // 注册参数：包含confirmPassword
        : { username: form.username, password: form.password }  // 登录参数
  
      // 4. 发起请求（核心：添加credentials: 'include'允许跨域携带cookie）
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include', // 关键配置：跨域请求时携带cookie（如sessionID）
        body: JSON.stringify(requestData)
      })
  
      const data = await response.json()
  
      // 5. 统一处理响应
      if (data.success) {
        ElMessage.success(isLogin.value ? '登录成功' : '注册成功')
        await userStore.checkAuth()
        router.push(redirectTarget())
      } else {
        // 接口返回具体错误信息（如用户名已存在、密码错误等）
        ElMessage.error(data.message || (isLogin.value ? '登录失败' : '注册失败'))
      }
    } catch (error) {
      console.error(`${isLogin.value ? '登录' : '注册'}请求异常:`, error)
      ElMessage.error('网络异常，请稍后重试')
    } finally {
      submitting.value = false
    }
  }
  </script>
 
  
  <style lang="scss" scoped>
  .login-container {
    display: flex;
    height: 100vh;
    position: relative;
    overflow: hidden;

    .login-watermark {
      position: absolute;
      inset: -80px;
      z-index: 3;
      display: grid;
      grid-template-columns: repeat(3, minmax(280px, 1fr));
      gap: 72px 56px;
      align-content: center;
      transform: rotate(-18deg);
      pointer-events: none;
      user-select: none;

      span {
        color: rgba(255, 255, 255, 0.16);
        font-size: 22px;
        font-weight: 700;
        white-space: nowrap;
        letter-spacing: 0;
        text-shadow: 0 1px 8px rgba(0, 0, 0, 0.18);
      }
    }
    
    .left-panel {
      flex: 1;
      background: linear-gradient(rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.5)), 
                  url('https://images.unsplash.com/photo-1506744038136-46273834b3fb');
      background-size: cover;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      
      .inspiration-text {
        color: white;
        text-align: center;
        position: relative;
        z-index: 4;
        
        h2 {
          font-size: 2.5rem;
          margin-bottom: 1rem;
        }
        
        p {
          font-size: 1.2rem;
          opacity: 0.9;
        }
      }
    }
    
    .right-panel {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: #1e1e1e;
      position: relative;
      
      .login-form {
        width: 400px;
        padding: 30px;
        position: relative;
        z-index: 4;
        
        .form-title {
          text-align: center;
          margin-bottom: 30px;
          background: linear-gradient(90deg, #7B2CFF, #C76EFF);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        
        :deep(.el-form-item__label) {
          color: #f8f8f8;
        }
        
        :deep(.el-input__wrapper) {
          background: transparent;
          box-shadow: none;
          border-radius: 0;
          
          .el-input__inner {
            color: #f8f8f8;
            background: transparent;
          }
        }
        
        .input-line {
          height: 2px;
          background: rgba(248, 248, 248, 0.2);
          transition: all 0.3s ease;
          
          &.active {
            background: linear-gradient(90deg, #7B2CFF, #C76EFF);
          }
        }
        
        .login-btn {
          width: 100%;
          padding: 12px;
          font-size: 1rem;
          border-radius: 24px;
          margin-top: 10px;
        }
      }
      
      .switch-mode {
        text-align: center;
        margin-top: 20px;
        color: #f8f8f8;
        
        .switch-btn {
          color: #C76EFF;
          cursor: pointer;
          
          &:hover {
            text-decoration: underline;
          }
        }
      }
    }
  }

  @media (max-width: 820px) {
    .login-container {
      .login-watermark {
        grid-template-columns: repeat(2, minmax(240px, 1fr));
        gap: 56px 36px;

        span {
          font-size: 18px;
        }
      }
    }
  }
  </style>
