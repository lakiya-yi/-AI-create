<template>
  <div class="admin-container">
    <h1 class="admin-title">管理后台</h1>
    
    <div class="stats-cards">
      <el-card class="glass-card stat-card">
        <div class="stat-content">
          <div class="stat-icon">
            <el-icon><User /></el-icon>
          </div>
          <div class="stat-info">
            <h3>用户总数</h3>
            <p class="stat-number">{{ userCount || '加载中...' }}</p>
          </div>
        </div>
      </el-card>
      
      <el-card class="glass-card stat-card">
        <div class="stat-content">
          <div class="stat-icon">
            <el-icon><Picture /></el-icon>
          </div>
          <div class="stat-info">
            <h3>作品总数</h3>
            <p class="stat-number">{{ workCount || '加载中...' }}</p>
          </div>
        </div>
      </el-card>
      
      <el-card class="glass-card stat-card">
        <div class="stat-content">
          <div class="stat-icon">
            <el-icon><TrendCharts /></el-icon>
          </div>
          <div class="stat-info">
            <h3>今日生成</h3>
            <p class="stat-number">{{ todayCount || '加载中...' }}</p>
          </div>
        </div>
      </el-card>
    </div>
    
    <div class="admin-content">
      <el-card class="glass-card">
        <template #header>
          <div class="card-header">
            <h3>用户管理</h3>
            <div class="header-actions">
              <el-button class="gradient-btn" @click="handleAddUser">
                <el-icon><Plus /></el-icon>
                添加用户
              </el-button>
              <el-button class="gradient-btn" @click="refreshUsers">
                <el-icon><Refresh /></el-icon>
                刷新
              </el-button>
            </div>
          </div>
        </template>
        
        <!-- 加载状态 -->
        <el-skeleton v-if="isLoading" :rows="5" style="width: 100%" />
        
        <!-- 错误提示 -->
        <el-alert 
          v-if="loadError" 
          title="加载失败" 
          message="无法获取用户数据，请稍后重试" 
          type="error" 
          show-icon 
          class="error-alert"
          @close="loadError = false"
        />
        
        <el-table 
          v-else 
          :data="users" 
          style="width: 100%"
          border
          :cell-style="tableCellStyle"
          :header-cell-style="tableHeaderStyle"
          :row-class-name="tableRowClassName"
        >
          <el-table-column prop="id" label="ID" width="80" />
          <el-table-column prop="username" label="用户名" width="150">
            <template #default="scope">
              <el-input
                v-if="scope.row.isEditing"
                v-model="scope.row.username"
                size="small"
                :disabled="scope.row.id === 1"
              ></el-input>
              <span v-else>{{ scope.row.username }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="email" label="邮箱">
            <template #default="scope">
              <el-input
                v-if="scope.row.isEditing"
                v-model="scope.row.email"
                size="small"
                :disabled="scope.row.id === 1"
              ></el-input>
              <span v-else>{{ scope.row.email }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="role" label="角色" width="120">
            <template #default="scope">
              <el-select
                v-if="scope.row.isEditing"
                v-model="scope.row.role"
                size="small"
                :disabled="scope.row.id === 1"
              >
                <el-option label="管理员" value="admin"></el-option>
                <el-option label="用户" value="user"></el-option>
              </el-select>
              <span v-else>{{ scope.row.role === 'admin' ? '管理员' : '用户' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="created_at" label="注册时间" width="180" />
          <el-table-column label="操作" width="220">
            <template #default="scope">
              <div v-if="scope.row.isEditing">
                <el-button 
                  size="small" 
                  type="success" 
                  @click="handleSave(scope.row)"
                  :disabled="scope.row.id === 1"
                >
                  <el-icon><Check /></el-icon>保存
                </el-button>
                <el-button 
                  size="small" 
                  @click="handleCancel(scope.row)"
                >
                  <el-icon><Close /></el-icon>取消
                </el-button>
              </div>
              <div v-else>
                <el-button 
                  size="small" 
                  @click="handleEdit(scope.row)"
                  :disabled="scope.row.id === 1"
                >
                  <el-icon><Edit /></el-icon>编辑
                </el-button>
                <el-button 
                  size="small" 
                  type="danger" 
                  @click="handleDelete(scope.row)"
                  :disabled="scope.row.id === 1"
                >
                  <el-icon><Delete /></el-icon>删除
                </el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </div>

    <!-- 添加用户弹窗 -->
    <el-dialog title="添加新用户" v-model="showAddDialog" width="400px">
      <el-form :model="newUser" label-width="80px">
        <el-form-item label="用户名" prop="username" :rules="[{ required: true, message: '请输入用户名' }]">
          <el-input v-model="newUser.username"></el-input>
        </el-form-item>
        <el-form-item label="邮箱" prop="email" :rules="[{ required: true, message: '请输入邮箱' }, { type: 'email', message: '请输入正确邮箱格式' }]">
          <el-input v-model="newUser.email"></el-input>
        </el-form-item>
        <el-form-item label="密码" prop="password" :rules="[{ required: true, message: '请输入密码' }, { min: 6, message: '密码长度不能少于6位' }]">
          <el-input v-model="newUser.password" type="password"></el-input>
        </el-form-item>
        <el-form-item label="角色">
          <el-select v-model="newUser.role">
            <el-option label="管理员" value="admin"></el-option>
            <el-option label="用户" value="user"></el-option>
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showAddDialog = false">取消</el-button>
        <el-button class="gradient-btn" @click="saveNewUser">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, reactive, toRefs } from 'vue'
import { useRouter } from 'vue-router'
import { User, Picture, TrendCharts, Edit, Delete, Check, Close, Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import axios from 'axios'

// 自定义深拷贝函数
const deep = (obj) => {
  // 处理基本类型和null
  if (obj === null || typeof obj !== 'object') {
    return obj
  }
  
  // 处理数组
  if (Array.isArray(obj)) {
    return obj.map(item => deep(item))
  }
  
  // 处理对象
  const newObj = {}
  Object.keys(obj).forEach(key => {
    newObj[key] = deep(obj[key])
  })
  return newObj
}

// 表格样式函数
const tableCellStyle = () => {
  return {
    backgroundColor: 'rgba(18, 18, 18, 0.8)',
    color: '#e0e0e0', // 更亮的文字颜色提高可读性
    fontSize: '14px',
    borderColor: 'rgba(123, 44, 255, 0.15)'
  }
}

const tableHeaderStyle = () => {
  return {
    backgroundColor: 'rgba(123, 44, 255, 0.15)',
    color: '#C76EFF',
    fontSize: '14px',
    fontWeight: 'bold',
    borderColor: 'rgba(123, 44, 255, 0.25)'
  }
}

const tableRowClassName = ({ rowIndex }) => {
  // 隔行变色效果
  return rowIndex % 2 === 0 ? 'table-row-even' : 'table-row-odd'
}

// 状态管理
const state = reactive({
  users: [],
  userCount: null,
  workCount: null,
  todayCount: null,
  isLoading: true,
  loadError: false,
  showAddDialog: false,
  newUser: {
    username: '',
    email: '',
    password: '',
    role: 'user'
  }
})

const { users, userCount, workCount, todayCount, isLoading, loadError, showAddDialog, newUser } = toRefs(state)
const router = useRouter()
// 用于保存原始数据，以便取消编辑时恢复
const originalUsers = ref([])

// 页面加载时获取数据
onMounted(() => {
  fetchStats()    // 获取统计数据
  fetchUsers()    // 获取用户列表
})

// 获取统计数据
const fetchStats = async () => {
  try {
    const response = await axios.get('/api/stats', {
      withCredentials: true
    })
    
    if (response.data.success) {
      userCount.value = response.data.data.userCount
      workCount.value = response.data.data.workCount
      todayCount.value = response.data.data.todayCount
    }
  } catch (error) {
    console.error('获取统计数据失败:', error)
    ElMessage.error('统计数据加载失败')
  }
}

// 从后端API获取用户列表
const fetchUsers = async () => {
  try {
    isLoading.value = true
    loadError.value = false
    
    const response = await axios.get('/api/users', {
      withCredentials: true
    })
    
    if (response.data.success && Array.isArray(response.data.data)) {
      // 为每个用户添加isEditing属性
      users.value = response.data.data.map(user => ({
        ...user,
        isEditing: false
      }))
      // 保存原始数据用于取消编辑
      originalUsers.value = deep(users.value)
    } else {
      users.value = []
    }
  } catch (error) {
    console.error('加载用户失败:', error)
    loadError.value = true
    users.value = []
    if (error.response && error.response.status === 401) {
      ElMessage.warning('请先登录')
      router.push('/login')
    } else if (error.response && error.response.status === 403) {
      ElMessage.error('没有权限访问用户管理')
    }
  } finally {
    isLoading.value = false
  }
}

// 刷新用户列表
const refreshUsers = () => {
  fetchUsers()
  ElMessage.success('已刷新用户列表')
}
// 编辑用户
const handleEdit = (row) => {
  // 保存当前状态用于取消编辑（深拷贝确保原始数据不被修改）
  originalUsers.value = deep(users.value)
  row.isEditing = true
}

// 取消编辑
const handleCancel = (row) => {
  // 恢复原始数据
  users.value = deep(originalUsers.value)
  row.isEditing = false  // 关键：取消编辑后重置行的编辑状态
}

// 保存编辑
const handleSave = async (row) => {
  try {
    // 简单验证
    if (!row.username || !row.email) {
      return ElMessage.warning('用户名和邮箱不能为空')
    }
    
    // 准备请求数据
    const requestData = {
      username: row.username,
      email: row.email,
      role: row.role
    }
    
    // 请求URL（对应后端/users/:id路由）
    const apiUrl = `/api/update/${row.id}`;
    
    // 调用后端API更新用户（修正：使用PUT方法，GET无法携带请求体）
    const response = await fetch(apiUrl, {
      method: 'POST',  // 核心修正：更新操作必须用PUT（而非GET）
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'include', // 跨域携带cookie
      body: JSON.stringify(requestData)
    })
  
    const data = await response.json()
  
    // 兼容后端两种响应格式：{success:true} 或 {error:0}
    if (data.success || data.error === 0) {
      row.isEditing = false
      ElMessage.success('用户信息更新成功')
      fetchUsers() // 重新获取列表同步数据
    } else {
      ElMessage.error(data.message || '更新失败')
    }
  } catch (error) {
    console.error('更新用户失败:', error)
    ElMessage.error('网络异常，请稍后重试')
  }
}

// 删除用户
const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除用户「${row.username}」吗？此操作不可恢复。`,
      '删除确认',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning',
      }
    )
    
    // 调用后端API删除用户
    const response = await axios.get(`/api/del/${row.id}`, {
      withCredentials: true
    })
    
    // 兼容后端两种响应格式：{success:true} 或 {error:0}
    if (response.data.success || response.data.error === 0) {
      ElMessage.success('用户删除成功')
      // 从列表中移除
      users.value = users.value.filter(user => user.id !== row.id)
      // 更新统计数据
      fetchStats()
    } else {
      ElMessage.error('删除失败: ' + (response.data.message || '未知错误'))
    }
  } catch (error) {
    if (error.name !== 'Error') {
      // 用户取消删除
      return
    }
    console.error('删除用户失败:', error)
    ElMessage.error('删除用户失败，请稍后重试')
  }
}

// 显示添加用户弹窗
const handleAddUser = () => {
  newUser.value = {
    username: '',
    email: '',
    password: '',
    role: 'user'
  }
  showAddDialog.value = true
}

const saveNewUser = async () => {
  const { username, email, password, role } = newUser.value
  if (!username || !email || !password) {
    ElMessage.warning('请填写完整信息')
    return
  }

  try {
    const response = await axios.post('/api/user/regist', {
      username, email, password,
      role: role === 'admin' ? 'admin' : 'user'
    }, { withCredentials: true })

    const data = response.data
    if (data.success || data.error === 0) {
      ElMessage.success('用户添加成功')
      showAddDialog.value = false
      fetchUsers()
      fetchStats()
    } else {
      ElMessage.error(data.message || '添加失败')
    }
  } catch (error) {
    console.error('添加用户失败:', error)
    ElMessage.error(error.response?.data?.message || '添加用户失败')
  }
}

</script>

<style lang="scss" scoped>
.admin-container {
  padding: 20px;
  background-color: #121212;
  min-height: 100vh;
  
  .admin-title {
    text-align: center;
    margin-bottom: 30px;
    background: linear-gradient(90deg, #7B2CFF, #C76EFF);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }
  
  .stats-cards {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
    margin-bottom: 30px;
    
    .stat-card {
      border: none;
      cursor: pointer;
      transition: all 0.3s ease;

      &:hover {
        transform: translateY(-2px);
        box-shadow: 0 8px 24px rgba(124, 58, 237, 0.2);
      }
      
      .stat-content {
        display: flex;
        align-items: center;
        
        .stat-icon {
          font-size: 2.5rem;
          margin-right: 15px;
          color: #C76EFF;
        }
        
        .stat-info {
          h3 {
            margin: 0;
            font-size: 0.9rem;
            color: #aaa;
          }
          
          .stat-number {
            margin: 5px 0 0;
            font-size: 1.8rem;
            font-weight: bold;
            color: #fff;
          }
        }
      }
    }
  }
  
  .admin-content {
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      
      .header-actions {
        display: flex;
        gap: 10px;
      }
    }
    
    .glass-card {
      border: none;
      background: rgba(255, 255, 255, 0.03);
      backdrop-filter: blur(10px);
    }
    
    .error-alert {
      margin-bottom: 16px;
    }
  }
}

.gradient-btn {
  background: linear-gradient(90deg, #7B2CFF, #C76EFF);
  border: none;
  
  &:hover {
    background: linear-gradient(90deg, #6A1FFF, #B65EFF);
  }
}

// 表格样式优化
:deep(.el-table) {
  background-color: transparent;
  color: #e0e0e0;
  
  // 表格行样式
  .el-table__row {
    transition: background-color 0.2s;
    
    &:hover > td {
      background-color: rgba(123, 44, 255, 0.1) !important;
    }
  }
  
  // 隔行变色
  .table-row-even > td {
    background-color: rgba(18, 18, 18, 0.7) !important;
  }
  
  .table-row-odd > td {
    background-color: rgba(18, 18, 18, 0.9) !important;
  }
  
  // 表格边框
  .el-table__cell {
    border-right: 1px solid rgba(123, 44, 255, 0.1);
    
    &:last-child {
      border-right: none;
    }
  }
  
  .el-table__header-wrapper .el-table__header {
    .el-table__cell {
      background-color: rgba(123, 44, 255, 0.15);
      color: #C76EFF;
      font-weight: bold;
    }
  }
}

// 输入框样式
:deep(.el-input__wrapper) {
  background-color: rgba(255, 255, 255, 0.05);
  border-color: rgba(123, 44, 255, 0.3);
  
  .el-input__inner {
    color: #fff;
    font-size: 14px;
  }
}

// 下拉框样式
:deep(.el-select-v2__wrapper) {
  background-color: rgba(255, 255, 255, 0.05);
  border-color: rgba(123, 44, 255, 0.3);
  
  .el-select-v2__placeholder,
  .el-select-v2__input {
    color: #fff;
    font-size: 14px;
  }
}

// 弹窗样式
:deep(.el-dialog) {
  background-color: #1a1a1a;
  border: 1px solid rgba(123, 44, 255, 0.2);
  
  .el-dialog__header {
    border-bottom: 1px solid rgba(123, 44, 255, 0.2);
    .el-dialog__title {
      color: #e0e0e0;
    }
  }
  
  .el-dialog__body {
    background-color: #1a1a1a;
    color: #e0e0e0;
  }
  
  .el-dialog__footer {
    border-top: 1px solid rgba(123, 44, 255, 0.2);
  }
}

// 按钮样式优化
:deep(.el-button) {
  font-size: 13px;
  
  &.el-button--success {
    background-color: rgba(72, 187, 120, 0.2);
    border-color: rgba(72, 187, 120, 0.5);
    color: #48bb78;
    
    &:hover {
      background-color: rgba(72, 187, 120, 0.3);
    }
  }
  
  &.el-button--danger {
    background-color: rgba(239, 68, 68, 0.2);
    border-color: rgba(239, 68, 68, 0.5);
    color: #ef4444;
    
    &:hover {
      background-color: rgba(239, 68, 68, 0.3);
    }
  }
}
</style>
