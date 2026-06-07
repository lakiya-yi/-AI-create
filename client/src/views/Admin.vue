<template>
  <div class="admin-container">
    <h1 class="admin-title">管理后台</h1>

    <section class="stats-cards">
      <el-card class="glass-card stat-card">
        <div class="stat-content">
          <div class="stat-icon">
            <el-icon><User /></el-icon>
          </div>
          <div class="stat-info">
            <h3>用户总数</h3>
            <p class="stat-number">{{ userCount ?? '--' }}</p>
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
            <p class="stat-number">{{ workCount ?? '--' }}</p>
          </div>
        </div>
      </el-card>

      <el-card class="glass-card stat-card">
        <div class="stat-content">
          <div class="stat-icon">
            <el-icon><TrendCharts /></el-icon>
          </div>
          <div class="stat-info">
            <h3>今日新增</h3>
            <p class="stat-number">{{ todayCount ?? '--' }}</p>
          </div>
        </div>
      </el-card>
    </section>

    <section class="admin-grid">
      <el-card class="glass-card panel-card">
        <template #header>
          <div class="card-header">
            <div>
              <h3>用户管理</h3>
              <p>查看、编辑和删除平台用户</p>
            </div>
            <div class="header-actions">
              <el-button class="gradient-btn" @click="handleAddUser">
                <el-icon><Plus /></el-icon>
                添加用户
              </el-button>
              <el-button @click="refreshUsers">
                <el-icon><Refresh /></el-icon>
                刷新
              </el-button>
            </div>
          </div>
        </template>

        <el-alert
          v-if="loadError"
          title="用户列表加载失败"
          type="error"
          show-icon
          class="panel-alert"
        />

        <el-table
          v-loading="isLoading"
          :data="users"
          border
          class="admin-table"
          empty-text="暂无用户数据"
        >
          <el-table-column prop="id" label="ID" width="72" />
          <el-table-column prop="username" label="用户名" min-width="140">
            <template #default="{ row }">
              <el-input v-if="row.isEditing" v-model="row.username" size="small" />
              <span v-else>{{ row.username }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="email" label="邮箱" min-width="180">
            <template #default="{ row }">
              <el-input v-if="row.isEditing" v-model="row.email" size="small" />
              <span v-else>{{ row.email || '--' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="role" label="角色" width="120">
            <template #default="{ row }">
              <el-select v-if="row.isEditing" v-model="row.role" size="small">
                <el-option label="管理员" value="admin" />
                <el-option label="用户" value="user" />
              </el-select>
              <el-tag v-else :type="row.role === 'admin' ? 'danger' : 'info'">
                {{ row.role === 'admin' ? '管理员' : '用户' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="created_at" label="注册时间" min-width="170" />
          <el-table-column label="操作" width="200" fixed="right">
            <template #default="{ row }">
              <div class="row-actions">
                <template v-if="row.isEditing">
                  <el-button size="small" type="success" @click="handleSave(row)">保存</el-button>
                  <el-button size="small" @click="handleCancel(row)">取消</el-button>
                </template>
                <template v-else>
                  <el-button size="small" @click="handleEdit(row)">编辑</el-button>
                  <el-button size="small" type="danger" @click="handleDelete(row)">删除</el-button>
                </template>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </el-card>

      <el-card class="glass-card panel-card">
        <template #header>
          <div class="card-header">
            <div>
              <h3>公开媒体管理</h3>
              <p>管理员可管理用户已公开的视频和图片</p>
            </div>
            <el-button @click="fetchPublicWorks">
              <el-icon><Refresh /></el-icon>
              刷新
            </el-button>
          </div>
        </template>

        <div class="toolbar">
          <el-input
            v-model="workKeyword"
            placeholder="搜索标题、描述、标签、作者"
            clearable
            class="toolbar-search"
            @keyup.enter="fetchPublicWorks"
          />
          <el-radio-group v-model="workMediaType" @change="fetchPublicWorks">
            <el-radio-button label="all">全部</el-radio-button>
            <el-radio-button label="image">图片</el-radio-button>
            <el-radio-button label="video">视频</el-radio-button>
          </el-radio-group>
          <el-button type="primary" plain @click="fetchPublicWorks">查询</el-button>
        </div>

        <el-table
          v-loading="worksLoading"
          :data="publicWorks"
          border
          class="admin-table"
          empty-text="暂无公开媒体"
        >
          <el-table-column label="预览" width="120">
            <template #default="{ row }">
              <div class="media-preview">
                <img
                  v-if="row.media_type !== 'video'"
                  :src="row.image || row.image_url"
                  :alt="row.title"
                />
                <video
                  v-else
                  :src="row.video || row.video_url"
                  muted
                  preload="metadata"
                ></video>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="title" label="作品信息" min-width="220">
            <template #default="{ row }">
              <div class="work-meta">
                <div class="work-title">{{ row.title || '未命名作品' }}</div>
                <div class="work-sub">
                  <span>{{ row.authorName || '未知作者' }}</span>
                  <span>{{ row.media_type === 'video' ? '视频' : '图片' }}</span>
                </div>
                <div class="work-desc">{{ row.description || row.prompt || '--' }}</div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="标签" min-width="180">
            <template #default="{ row }">
              <div class="tag-list">
                <el-tag v-for="tag in (row.tags || []).slice(0, 3)" :key="`${row.id}-${tag}`" size="small">
                  {{ tag }}
                </el-tag>
                <span v-if="!row.tags || !row.tags.length" class="muted">--</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="created_at" label="发布时间" min-width="170" />
          <el-table-column label="状态" width="110">
            <template #default="{ row }">
              <el-tag :type="row.is_public ? 'success' : 'info'">
                {{ row.is_public ? '公开中' : '已下架' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="220" fixed="right">
            <template #default="{ row }">
              <div class="row-actions">
                <el-button
                  size="small"
                  type="warning"
                  plain
                  @click="toggleVisibility(row)"
                >
                  {{ row.is_public ? '下架' : '公开' }}
                </el-button>
                <el-button
                  size="small"
                  type="danger"
                  plain
                  @click="removePublicWork(row)"
                >
                  删除
                </el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </section>

    <section class="charts-section">
      <div class="charts-grid">
        <el-card class="glass-card chart-card" v-loading="chartLoading">
          <template #header>
            <div class="card-header compact">
              <h3>用户注册趋势</h3>
              <span>近30天</span>
            </div>
          </template>
          <div ref="userTrendRef" class="chart-container"></div>
        </el-card>
        <el-card class="glass-card chart-card" v-loading="chartLoading">
          <template #header>
            <div class="card-header compact">
              <h3>作品创建趋势</h3>
              <span>近30天</span>
            </div>
          </template>
          <div ref="workTrendRef" class="chart-container"></div>
        </el-card>
        <el-card class="glass-card chart-card" v-loading="chartLoading">
          <template #header>
            <div class="card-header compact">
              <h3>媒体类型分布</h3>
            </div>
          </template>
          <div ref="mediaTypeRef" class="chart-container"></div>
        </el-card>
        <el-card class="glass-card chart-card" v-loading="chartLoading">
          <template #header>
            <div class="card-header compact">
              <h3>热门关键词</h3>
              <span>Top 10</span>
            </div>
          </template>
          <div ref="keywordRef" class="chart-container"></div>
        </el-card>
      </div>
    </section>

    <el-dialog v-model="showAddDialog" title="添加用户" width="420px">
      <el-form :model="newUser" label-width="72px">
        <el-form-item label="用户名">
          <el-input v-model="newUser.username" />
        </el-form-item>
        <el-form-item label="邮箱">
          <el-input v-model="newUser.email" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input v-model="newUser.password" type="password" show-password />
        </el-form-item>
        <el-form-item label="角色">
          <el-select v-model="newUser.role">
            <el-option label="管理员" value="admin" />
            <el-option label="用户" value="user" />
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
import { nextTick, onMounted, onUnmounted, reactive, ref, toRefs } from 'vue'
import { useRouter } from 'vue-router'
import { Check, Close, Delete, Edit, Picture, Plus, Refresh, TrendCharts, User } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import axios from 'axios'
import * as echarts from 'echarts'

const router = useRouter()

const state = reactive({
  users: [],
  userCount: null,
  workCount: null,
  todayCount: null,
  isLoading: false,
  loadError: false,
  showAddDialog: false,
  newUser: {
    username: '',
    email: '',
    password: '',
    role: 'user',
  },
})

const { users, userCount, workCount, todayCount, isLoading, loadError, showAddDialog, newUser } = toRefs(state)
const originalUsers = ref([])

const publicWorks = ref([])
const worksLoading = ref(false)
const workKeyword = ref('')
const workMediaType = ref('all')

const userTrendRef = ref(null)
const workTrendRef = ref(null)
const mediaTypeRef = ref(null)
const keywordRef = ref(null)
const chartLoading = ref(false)
let chartInstances = []
let resizeHandler = null

const deepClone = (value) => JSON.parse(JSON.stringify(value))

function disposeCharts() {
  chartInstances.forEach((chart) => chart.dispose())
  chartInstances = []
}

function createChart(el, option) {
  if (!el) return
  const chart = echarts.init(el)
  chart.setOption(option)
  chartInstances.push(chart)
}

function getChartTheme() {
  return {
    textColor: '#64748b',
    axisLineColor: 'rgba(148, 163, 184, 0.24)',
    splitLineColor: 'rgba(148, 163, 184, 0.14)',
    accent: '#0f766e',
    accentLight: '#14b8a6',
    cyan: '#0891b2',
    orange: '#ea580c',
    rose: '#e11d48',
  }
}

function buildTrendOption(dates, counts, label) {
  const t = getChartTheme()
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 36, right: 18, top: 20, bottom: 28 },
    xAxis: {
      type: 'category',
      data: dates,
      boundaryGap: false,
      axisLabel: { color: t.textColor, fontSize: 10, formatter: (value) => value.slice(5) },
      axisLine: { lineStyle: { color: t.axisLineColor } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: t.textColor, fontSize: 10 },
      splitLine: { lineStyle: { color: t.splitLineColor } },
    },
    series: [{
      name: label,
      type: 'line',
      smooth: true,
      symbol: 'none',
      data: counts,
      lineStyle: { color: t.accent, width: 2.5 },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(15, 118, 110, 0.28)' },
            { offset: 1, color: 'rgba(15, 118, 110, 0.03)' },
          ],
        },
      },
    }],
  }
}

function buildPieOption(data) {
  const t = getChartTheme()
  return {
    tooltip: { trigger: 'item' },
    legend: { bottom: 0, textStyle: { color: t.textColor } },
    series: [{
      type: 'pie',
      radius: ['42%', '68%'],
      center: ['50%', '42%'],
      data: data.map((item, index) => ({
        ...item,
        itemStyle: {
          color: [t.accent, t.cyan, t.orange, t.rose][index % 4],
        },
      })),
      label: { color: t.textColor, fontSize: 11 },
    }],
  }
}

function buildBarOption(names, values) {
  const t = getChartTheme()
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 10, right: 40, top: 12, bottom: 12 },
    xAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: t.textColor, fontSize: 10 },
      splitLine: { lineStyle: { color: t.splitLineColor } },
    },
    yAxis: {
      type: 'category',
      data: names,
      inverse: true,
      axisLabel: { color: t.textColor, fontSize: 11 },
      axisTick: { show: false },
      axisLine: { show: false },
    },
    series: [{
      type: 'bar',
      barMaxWidth: 18,
      data: values.map((value) => ({
        value,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: '#0f766e' },
            { offset: 1, color: '#14b8a6' },
          ]),
        },
      })),
      label: { show: true, position: 'right', color: t.textColor, fontSize: 10 },
    }],
  }
}

async function fetchStats() {
  try {
    const response = await axios.get('/api/stats', { withCredentials: true })
    if (response.data.success) {
      userCount.value = response.data.data.userCount
      workCount.value = response.data.data.workCount
      todayCount.value = response.data.data.todayCount
    }
  } catch (error) {
    ElMessage.error('统计数据加载失败')
  }
}

async function fetchUsers() {
  try {
    isLoading.value = true
    loadError.value = false
    const response = await axios.get('/api/users', { withCredentials: true })
    users.value = (response.data.data || []).map((user) => ({
      ...user,
      isEditing: false,
    }))
    originalUsers.value = deepClone(users.value)
  } catch (error) {
    loadError.value = true
    users.value = []
    if (error.response?.status === 401) {
      ElMessage.warning('请先登录')
      router.push('/login')
    } else if (error.response?.status === 403) {
      ElMessage.error('没有管理员权限')
      router.push('/gallery')
    } else {
      ElMessage.error('用户数据加载失败')
    }
  } finally {
    isLoading.value = false
  }
}

async function fetchPublicWorks() {
  try {
    worksLoading.value = true
    const response = await axios.get('/api/admin/works', {
      withCredentials: true,
      params: {
        media_type: workMediaType.value,
        keyword: workKeyword.value.trim(),
      },
    })
    publicWorks.value = response.data.data || []
  } catch (error) {
    ElMessage.error('公开媒体加载失败')
  } finally {
    worksLoading.value = false
  }
}

async function fetchChartData() {
  chartLoading.value = true
  try {
    const response = await axios.get('/api/stats/charts', { withCredentials: true })
    if (!response.data.success) return
    const { userTrend, workTrend, mediaTypeDistribution, keywords } = response.data.data
    await nextTick()
    disposeCharts()
    const dates = userTrend.map((item) => item.date)
    createChart(userTrendRef.value, buildTrendOption(dates, userTrend.map((item) => item.count), '用户'))
    createChart(workTrendRef.value, buildTrendOption(dates, workTrend.map((item) => item.count), '作品'))
    createChart(mediaTypeRef.value, buildPieOption(mediaTypeDistribution.length ? mediaTypeDistribution : [{ name: '图片', value: 0 }]))
    createChart(keywordRef.value, buildBarOption(
      keywords.map((item) => item.name).reverse(),
      keywords.map((item) => item.value).reverse(),
    ))
  } catch (error) {
    ElMessage.error('图表数据加载失败')
  } finally {
    chartLoading.value = false
  }
}

function refreshUsers() {
  fetchUsers()
}

function handleEdit(row) {
  originalUsers.value = deepClone(users.value)
  row.isEditing = true
}

function handleCancel() {
  users.value = deepClone(originalUsers.value)
}

async function handleSave(row) {
  if (!row.username?.trim()) {
    ElMessage.warning('请输入用户名')
    return
  }

  try {
    const response = await fetch(`/api/update/${row.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        username: row.username,
        email: row.email,
        role: row.role,
      }),
    })
    const data = await response.json()
    if (data.success || data.error === 0) {
      ElMessage.success('用户信息更新成功')
      fetchUsers()
    } else {
      ElMessage.error(data.message || '更新失败')
    }
  } catch (error) {
    ElMessage.error('更新用户失败')
  }
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(`确定删除用户「${row.username}」吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    })
    const response = await axios.get(`/api/del/${row.id}`, { withCredentials: true })
    if (response.data.success || response.data.error === 0) {
      ElMessage.success('用户删除成功')
      fetchUsers()
      fetchStats()
    } else {
      ElMessage.error(response.data.message || '删除失败')
    }
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('删除用户失败')
    }
  }
}

function handleAddUser() {
  newUser.value = {
    username: '',
    email: '',
    password: '',
    role: 'user',
  }
  showAddDialog.value = true
}

async function saveNewUser() {
  const { username, email, password, role } = newUser.value
  if (!username || !email || !password) {
    ElMessage.warning('请填写完整信息')
    return
  }

  try {
    const response = await axios.post('/api/user/regist', {
      username,
      email,
      password,
      role,
    }, { withCredentials: true })

    if (response.data.success || response.data.error === 0) {
      ElMessage.success('用户添加成功')
      showAddDialog.value = false
      fetchUsers()
      fetchStats()
    } else {
      ElMessage.error(response.data.message || '添加失败')
    }
  } catch (error) {
    ElMessage.error(error.response?.data?.message || '添加用户失败')
  }
}

async function toggleVisibility(row) {
  const nextValue = row.is_public ? 0 : 1
  try {
    const actionText = nextValue ? '公开' : '下架'
    await ElMessageBox.confirm(`确定要${actionText}作品「${row.title || '未命名作品'}」吗？`, '操作确认', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    })

    const response = await axios.patch(`/api/admin/works/${row.id}/visibility`, {
      is_public: nextValue,
    }, { withCredentials: true })

    if (response.data.success) {
      ElMessage.success(response.data.message || '操作成功')
      fetchPublicWorks()
    } else {
      ElMessage.error(response.data.message || '操作失败')
    }
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('更新作品状态失败')
    }
  }
}

async function removePublicWork(row) {
  try {
    await ElMessageBox.confirm(`确定删除作品「${row.title || '未命名作品'}」吗？该操作不可恢复。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    })

    const response = await axios.delete(`/api/admin/works/${row.id}`, {
      withCredentials: true,
    })

    if (response.data.success) {
      ElMessage.success('作品删除成功')
      fetchPublicWorks()
      fetchStats()
      fetchChartData()
    } else {
      ElMessage.error(response.data.message || '删除失败')
    }
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('删除作品失败')
    }
  }
}

onMounted(async () => {
  await Promise.all([
    fetchStats(),
    fetchUsers(),
    fetchPublicWorks(),
    fetchChartData(),
  ])

  resizeHandler = () => chartInstances.forEach((chart) => chart.resize())
  window.addEventListener('resize', resizeHandler)
})

onUnmounted(() => {
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler)
  }
  disposeCharts()
})
</script>

<style scoped lang="scss">
.admin-container {
  min-height: 100vh;
  padding: 24px 28px 40px;
  background:
    radial-gradient(circle at top left, rgba(20, 184, 166, 0.12), transparent 28%),
    radial-gradient(circle at top right, rgba(14, 165, 233, 0.12), transparent 24%),
    var(--bg-primary);
}

.admin-title {
  margin: 0 0 24px;
  font-size: 1.9rem;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--text-primary);
}

.stats-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  margin-bottom: 24px;
}

.glass-card {
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  background: var(--glass-bg);
  backdrop-filter: blur(18px);
}

.stat-card {
  transition: transform 180ms ease, box-shadow 180ms ease;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-lg);
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-icon {
  width: 54px;
  height: 54px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 18px;
  font-size: 1.6rem;
  color: #0f766e;
  background: linear-gradient(135deg, rgba(20, 184, 166, 0.18), rgba(8, 145, 178, 0.16));
}

.stat-info h3 {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-muted);
}

.stat-number {
  margin: 6px 0 0;
  font-size: 1.9rem;
  font-weight: 700;
  color: var(--text-primary);
}

.admin-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
}

.panel-card :deep(.el-card__header),
.chart-card :deep(.el-card__header) {
  border-bottom: 1px solid var(--border-color);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.card-header h3 {
  margin: 0;
  font-size: 1.02rem;
  color: var(--text-primary);
}

.card-header p,
.card-header span {
  margin: 4px 0 0;
  font-size: 0.82rem;
  color: var(--text-muted);
}

.card-header.compact {
  align-items: baseline;
}

.header-actions,
.row-actions,
.toolbar,
.tag-list {
  display: flex;
  align-items: center;
  gap: 10px;
}

.toolbar {
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.toolbar-search {
  width: min(320px, 100%);
}

.panel-alert {
  margin-bottom: 14px;
}

.admin-table {
  width: 100%;
}

.media-preview {
  width: 88px;
  height: 60px;
  overflow: hidden;
  border-radius: 12px;
  background: rgba(148, 163, 184, 0.12);
}

.media-preview img,
.media-preview video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.work-meta {
  display: grid;
  gap: 6px;
}

.work-title {
  font-weight: 600;
  color: var(--text-primary);
}

.work-sub {
  display: flex;
  gap: 12px;
  font-size: 0.78rem;
  color: var(--text-muted);
}

.work-desc {
  font-size: 0.82rem;
  line-height: 1.5;
  color: var(--text-secondary);
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.muted {
  color: var(--text-muted);
}

.charts-section {
  margin-top: 24px;
}

.charts-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.chart-container {
  width: 100%;
  height: 260px;
}

.gradient-btn {
  color: #fff;
  border-color: transparent;
  background: linear-gradient(135deg, #0f766e, #0891b2);
}

:deep(.el-table) {
  --el-table-bg-color: transparent;
  --el-table-tr-bg-color: transparent;
  --el-table-header-bg-color: rgba(15, 23, 42, 0.03);
  --el-table-border-color: var(--border-color);
  --el-table-text-color: var(--text-primary);
  --el-table-header-text-color: var(--text-secondary);
}

:deep(.el-input__wrapper),
:deep(.el-textarea__inner),
:deep(.el-select__wrapper) {
  background: rgba(255, 255, 255, 0.04);
}

@media (max-width: 1024px) {
  .stats-cards,
  .charts-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .admin-container {
    padding: 16px;
  }

  .card-header,
  .toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .header-actions,
  .row-actions {
    flex-wrap: wrap;
  }
}
</style>
