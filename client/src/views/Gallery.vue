<template>
  <div class="gallery-page">
    <!-- ====== 左侧边栏（筛选+搜索） ====== -->
    <aside class="sidebar" :class="{ collapsed: isSidebarCollapsed }">
      <!-- 折叠按钮 -->
      <button
        class="sidebar-toggle"
        :title="isSidebarCollapsed ? '展开侧栏' : '收起侧栏'"
        @click="isSidebarCollapsed = !isSidebarCollapsed"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
      </button>

      <!-- 侧栏内容 -->
      <div class="sidebar-inner">
        <!-- 品牌区 -->
        <div class="sidebar-brand">
          <h2>作品广场</h2>
          <span class="work-count">{{ filteredWorks.length }} 件作品</span>
        </div>

        <!-- 搜索 -->
        <div class="sidebar-section">
          <label class="section-label">搜索</label>
          <div class="search-box">
            <svg class="search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input v-model="searchQuery" type="text" placeholder="搜索标题、标签..." />
            <button v-if="searchQuery" class="clear-btn" @click="searchQuery = ''">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        </div>

        <!-- 排序 -->
        <div class="sidebar-section">
          <label class="section-label">排序</label>
          <div class="sort-options">
            <button
              v-for="opt in sortOptions"
              :key="opt.value"
              class="sort-item"
              :class="{ active: sortBy === opt.value }"
              @click="sortBy = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <!-- 风格筛选 -->
        <div class="sidebar-section">
          <label class="section-label">风格</label>
          <div class="tag-cloud">
            <button
              v-for="tag in styleTags"
              :key="tag"
              class="tag-chip"
              :class="{ active: selectedStyle === tag }"
              @click="selectedStyle = selectedStyle === tag ? '' : tag"
            >{{ tag }}</button>
          </div>
        </div>

        <!-- 快捷统计 -->
        <div class="sidebar-stats">
          <div class="mini-stat">
            <span class="mini-stat-value">{{ totalViews }}</span>
            <span class="mini-stat-label">总浏览</span>
          </div>
          <div class="mini-stat">
            <span class="mini-stat-value">{{ totalLikes }}</span>
            <span class="mini-stat-label">总收藏</span>
          </div>
          <div class="mini-stat">
            <span class="mini-stat-value">{{ totalDownloads }}</span>
            <span class="mini-stat-label">总下载</span>
          </div>
        </div>

        <!-- 操作按钮 -->
        <div class="sidebar-actions">
          <button
            v-if="isAuthenticated"
            class="accent-btn full-width"
            @click="$router.push('/create')"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            开始创作
          </button>
          <button
            v-else
            class="accent-btn full-width"
            @click="$router.push('/login')"
          >
            登录创作
          </button>
        </div>
      </div>
    </aside>

    <!-- ====== 右侧主内容区 ====== -->
    <main class="main-content">
      <!-- 状态提示条 -->
      <div v-if="showAdminHint && isAdmin" class="status-bar success">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        <span>管理员权限已激活，可访问管理后台</span>
        <button class="status-close" @click="showAdminHint = false">&times;</button>
      </div>

      <div v-if="isLoading" class="status-bar info">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        <span>正在加载作品...</span>
      </div>

      <div v-if="loadError && !isLoading" class="status-bar warning">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        <span>加载失败，请稍后重试</span>
      </div>

      <!-- 作品网格 -->
      <section v-loading="isLoading" class="works-grid-wrapper">
        <!-- 空状态 -->
        <div v-if="!isLoading && !filteredWorks.length" class="empty-state">
          <div class="empty-icon">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
          </div>
          <p class="empty-title">暂无作品</p>
          <p class="empty-desc">换个关键词试试吧</p>
        </div>

        <!-- 卡片网格 -->
        <div v-else class="works-grid">
          <article
            v-for="work in paginatedWorks"
            :key="work.id"
            class="work-card"
            @click="openWorkDetail(work)"
          >
            <!-- 媒体区 -->
            <div class="card-media">
              <img
                v-if="work.media_type !== 'video'"
                :src="work.image || work.image_url"
                :alt="work.title"
                loading="lazy"
              />
              <video
                v-else-if="work.video || work.video_url"
                :src="work.video || work.video_url"
                muted
                playsinline
                preload="metadata"
                @mouseenter="$event.target.play()"
                @mouseleave="$event.target.pause(); $event.target.currentTime = 0"
              ></video>
              <div v-else class="media-placeholder">VIDEO</div>
              <div class="card-overlay">
                <div class="overlay-left">
                  <span class="overlay-type">{{ work.media_type === 'video' ? 'VIDEO' : 'IMAGE' }}</span>
                </div>
                <div class="overlay-right">
                  <button class="icon-sm" @click.stop="toggleLike(work)" title="收藏">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" :stroke="work.liked ? 'currentColor' : 'currentColor'" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                  </button>
                  <button class="icon-sm" @click.stop="downloadWork(work)" title="下载">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                  </button>
                </div>
              </div>
              <!-- 底部数据条 -->
              <div class="media-footer">
                <span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>{{ work.views || 0 }}</span>
                <span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>{{ work.likes || 0 }}</span>
                <span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>{{ work.downloads || 0 }}</span>
              </div>
            </div>

            <!-- 文字信息 -->
            <div class="card-info">
              <h3 class="card-title">{{ work.title }}</h3>
              <p class="card-author">by {{ work.author || '匿名创作者' }}</p>
              <div class="card-tags" v-if="work.tags?.length">
                <span v-for="(tag, i) in work.tags.slice(0, 3)" :key="i" class="tag" @click.stop="selectTag(tag)">{{ tag }}</span>
                <span v-if="work.tags.length > 3" class="tag tag-more">+{{ work.tags.length - 3 }}</span>
              </div>
            </div>
          </article>
        </div>
      </section>

      <!-- 分页 -->
      <div v-if="filteredWorks.length > pageSize" class="pagination-row">
        <el-pagination
          background
          layout="prev, pager, next, sizes, total"
          :total="filteredWorks.length"
          :page-size="pageSize"
          :current-page="currentPage"
          :page-sizes="[12, 24, 48]"
          small
          @current-change="handlePageChange"
          @size-change="handleSizeChange"
        />
      </div>
    </main>

    <!-- ====== 作品详情弹窗 ====== -->
    <el-dialog
      v-model="detailDialogVisible"
      width="720px"
      top="4vh"
      class="detail-dialog"
      :show-close="true"
      destroy-on-close
      @close="closeDetailDialog"
    >
      <template #header>
        <div class="dialog-header">
          <h3>{{ selectedWork?.title }}</h3>
          <span class="dialog-sub">{{ selectedWork?.author }} · {{ formatDate(selectedWork?.createdAt) }}</span>
        </div>
      </template>

      <div v-if="selectedWork" class="detail-body">
        <!-- 媒体 -->
        <div class="detail-media">
          <img
            v-if="selectedWork.media_type !== 'video'"
            :src="selectedWork.image || selectedWork.image_url"
            :alt="selectedWork.title"
          />
          <video
            v-else-if="selectedWork.video || selectedWork.video_url"
            :src="selectedWork.video || selectedWork.video_url"
            controls
            playsinline
            preload="metadata"
          ></video>
          <div v-else class="media-placeholder">VIDEO</div>
        </div>

        <!-- 信息 -->
        <div class="detail-info">
          <!-- 统计 -->
          <div class="info-stats">
            <div class="stat">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              <span>{{ selectedWork.views || 0 }} 浏览</span>
            </div>
            <div class="stat">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
              <span>{{ selectedWork.likes || 0 }} 收藏</span>
            </div>
            <div class="stat">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              <span>{{ selectedWork.downloads || 0 }} 下载</span>
            </div>
          </div>

          <!-- 标签 -->
          <div v-if="selectedWork.tags?.length" class="info-block">
            <span class="block-label">标签</span>
            <div class="block-tags">
              <span v-for="(tag, i) in selectedWork.tags" :key="i" class="tag" @click="selectTag(tag)">{{ tag }}</span>
            </div>
          </div>

          <!-- 描述 -->
          <div v-if="selectedWork.description" class="info-block">
            <span class="block-label">描述</span>
            <p>{{ selectedWork.description }}</p>
          </div>

          <!-- 提示词 -->
          <div v-if="selectedWork.prompt" class="info-block">
            <span class="block-label">生成提示词</span>
            <pre class="prompt-text">{{ selectedWork.prompt }}</pre>
            <button class="copy-btn" @click="copyPrompt(selectedWork.prompt)">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
              复制
            </button>
          </div>

          <!-- 操作 -->
          <div class="detail-actions">
            <button class="accent-btn" @click="downloadWork(selectedWork)">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              {{ selectedWork.media_type === 'video' ? '下载视频' : '下载原图' }}
            </button>
            <button
              class="action-btn"
              :class="{ liked: selectedWork.liked }"
              @click="toggleLike(selectedWork)"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
              {{ selectedWork.liked ? '已收藏' : '收藏' }}
            </button>
          </div>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'
import { ElMessage, ElNotification } from 'element-plus'

const router = useRouter()
const userStore = useUserStore()

// 状态
const searchQuery = ref('')
const selectedStyle = ref('')
const sortBy = ref('latest')
const works = ref([])
const currentPage = ref(1)
const pageSize = ref(12)
const isLoading = ref(true)
const loadError = ref(false)
const detailDialogVisible = ref(false)
const selectedWork = ref(null)
const showAdminHint = ref(false)
const isSidebarCollapsed = ref(false)

// 排序选项
const sortOptions = [
  { label: '最新发布', value: 'latest' },
  { label: '最受欢迎', value: 'popular' },
  { label: '热门趋势', value: 'trending' },
]

// 计算属性
const isAuthenticated = computed(() => userStore.isLoggedIn)
const isAdmin = computed(() => userStore.isAdmin)
const styleTags = computed(() => {
  const tagSet = new Set()
  works.value.forEach((work) => {
    ;(work.tags || []).forEach((tag) => {
      const normalizedTag = String(tag || '').trim()
      if (normalizedTag) tagSet.add(normalizedTag)
    })
  })
  return Array.from(tagSet).sort((left, right) => left.localeCompare(right, 'zh-CN'))
})

// 统计汇总
const totalViews = computed(() => works.value.reduce((sum, w) => sum + (w.views || 0), 0))
const totalLikes = computed(() => works.value.reduce((sum, w) => sum + (w.likes || 0), 0))
const totalDownloads = computed(() => works.value.reduce((sum, w) => sum + (w.downloads || 0), 0))

// 筛选排序
const filteredWorks = computed(() => {
  let result = [...works.value]
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.trim().toLowerCase()
    result = result.filter(w =>
      (w.title || '').toLowerCase().includes(q) ||
      (w.tags || []).some(t => t.toLowerCase().includes(q)) ||
      (w.author || '').toLowerCase().includes(q)
    )
  }
  if (selectedStyle.value) {
    result = result.filter(w => (w.tags || []).includes(selectedStyle.value))
  }
  return result.sort((a, b) => {
    const da = new Date(a.createdAt || a.created_at || 0)
    const db = new Date(b.createdAt || b.created_at || 0)
    if (sortBy.value === 'latest') return db - da
    if (sortBy.value === 'popular') return (b.likes || 0) - (a.likes || 0)
    const daysA = Math.max(1, (Date.now() - da.getTime()) / 86400000)
    const daysB = Math.max(1, (Date.now() - db.getTime()) / 86400000)
    return (b.likes || 0) / daysB - (a.likes || 0) / daysA
  })
})

const paginatedWorks = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return filteredWorks.value.slice(start, start + pageSize.value)
})

// 初始化
onMounted(async () => {
  await userStore.checkAuth()
  fetchWorks()
  if (userStore.isAdmin && !localStorage.getItem('adminHintShown')) {
    showAdminHint.value = true
    localStorage.setItem('adminHintShown', 'true')
  }
})

const fetchWorks = async () => {
  isLoading.value = true
  try {
    const res = await fetch('/api/works', { credentials: 'include' })
    const data = await res.json()
    if (data.success && Array.isArray(data.data)) {
      works.value = data.data.map(work => {
        let parsed = []
        try {
          parsed = typeof work.tags === 'string' ? JSON.parse(work.tags) : (Array.isArray(work.tags) ? work.tags : [])
        } catch { parsed = [work.tags] }
        return {
          ...work,
          image: work.image || work.image_url,
          image_url: work.image_url || work.image,
          video: work.video || work.video_url,
          video_url: work.video_url || work.video,
          tags: parsed,
          author: work.author || '匿名创作者',
          liked: localStorage.getItem(`liked_${work.id}`) === 'true',
          createdAt: work.createdAt || work.created_at || new Date(),
          media_type: work.media_type || (work.video_url || work.video ? 'video' : 'image'),
        }
      })
      loadError.value = false
    } else throw new Error('格式错误')
  } catch (e) {
    console.error(e)
    loadError.value = true
    works.value = []
    ElMessage.warning('作品加载失败，请稍后重试')
  } finally {
    isLoading.value = false
  }
}

// 交互方法
const handlePageChange = (page) => {
  if (page >= 1 && page <= Math.ceil(filteredWorks.value.length / pageSize.value)) {
    currentPage.value = page
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const handleSizeChange = (size) => {
  pageSize.value = size
  currentPage.value = 1
}

const openWorkDetail = (work) => {
  if (!work) return
  selectedWork.value = JSON.parse(JSON.stringify(work))
  detailDialogVisible.value = true
  // 浏览量自增
  if (selectedWork.value.views !== undefined) selectedWork.value.views++
}

const closeDetailDialog = () => {
  detailDialogVisible.value = false
  selectedWork.value = null
}

const toggleLike = (work) => {
  if (!isAuthenticated.value) { ElMessage.warning('请先登录'); router.push('/login'); return }
  if (!work?.id) return
  work.liked = !work.liked
  work.likes = work.liked ? (work.likes || 0) + 1 : Math.max(0, (work.likes || 1) - 1)
  ElMessage.success(work.liked ? '已收藏' : '已取消收藏')
  localStorage.setItem(`liked_${work.id}`, work.liked)
  const idx = works.value.findIndex(i => i.id === work.id)
  if (idx !== -1) works.value[idx] = { ...works.value[idx], ...work }
}

const downloadWork = async (work) => {
  if (!isAuthenticated.value) { ElMessage.warning('请先登录'); router.push('/login'); return }
  try {
    const response = await fetch(`/api/works/${work.id}/download`, {
      method: 'POST',
      credentials: 'include',
    })

    if (!response.ok) {
      let message = '下载失败'
      try {
        const payload = await response.json()
        message = payload.message || message
      } catch (error) {
        // ignore json parse issue
      }
      throw new Error(message)
    }

    const blob = await response.blob()
    const objectUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl

    const contentDisposition = response.headers.get('content-disposition') || ''
    const utf8Filename = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i)
    const asciiFilename = contentDisposition.match(/filename="([^"]+)"/i)
    link.download = utf8Filename
      ? decodeURIComponent(utf8Filename[1])
      : (asciiFilename?.[1] || `${work.title || 'AI作品'}.${work.media_type === 'video' ? 'mp4' : 'jpg'}`)

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(objectUrl)

    ElNotification.success({ title: '下载成功', message: `「${work.title || '作品'}」已开始下载` })
    await fetchWorks()
  } catch (e) { ElMessage.error(e.message || '下载失败'); console.error(e) }
}

const selectTag = (tag) => {
  if (typeof tag === 'string') { selectedStyle.value = tag; currentPage.value = 1 }
}

const formatDate = (date) => {
  if (!date) return '--'
  try { return new Date(date).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }) }
  catch { return String(date).slice(0, 10) }
}

const copyPrompt = (prompt) => {
  if (!prompt) return ElMessage.warning('无提示词可复制')
  navigator.clipboard.writeText(prompt).then(() => ElMessage.success('已复制')).catch(() => ElMessage.error('复制失败'))
}

watch([searchQuery, selectedStyle, sortBy], () => { currentPage.value = 1 })
</script>

<style lang="scss" scoped>
/* ====== 页面容器：左右分栏 ====== */
.gallery-page {
  display: flex;
  min-height: 100vh;
  max-height: 100vh;
  overflow: hidden;
  color: var(--text-primary);
}

/* ====== 左侧边栏 ====== */
.sidebar {
  width: 270px;
  flex-shrink: 0;
  background: var(--bg-secondary);
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  transition: width 0.28s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;

  &.collapsed {
    width: 52px;

    .sidebar-inner { opacity: 0; pointer-events: none; }
    .sidebar-toggle svg { transform: rotate(180deg); }
  }

  .sidebar-toggle {
    position: absolute;
    right: -13px;
    top: 50%;
    transform: translateY(-50%);
    z-index: 10;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    border: 1px solid var(--border-color);
    background: var(--bg-secondary);
    color: var(--text-muted);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 2px 8px rgba(0,0,0,0.2);

    &:hover { color: var(--text-primary); border-color: var(--accent-primary); }

    svg { transition: transform 0.25s ease; }
  }
}

.sidebar-inner {
  padding: 24px 20px;
  display: flex;
  flex-direction: column;
  gap: 22px;
  overflow-y: auto;
  flex: 1;
  transition: opacity 0.2s ease;

  &::-webkit-scrollbar { width: 3px; }
  &::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.06); border-radius: 3px; }
}

.sidebar-brand {
  h2 {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 700;
    letter-spacing: -0.03em;
    color: var(--text-primary);
  }
  .work-count {
    margin-top: 3px;
    font-size: 0.78rem;
    color: var(--text-muted);
  }
}

.sidebar-section {
  .section-label {
    display: block;
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--accent-secondary);
    margin-bottom: 8px;
  }
}

/* 搜索框 */
.search-box {
  position: relative;
  display: flex;
  align-items: center;
}
.search-icon {
  position: absolute;
  left: 10px;
  color: var(--text-muted);
  pointer-events: none;
}
.search-box input {
  width: 100%;
  padding: 8px 32px 8px 34px;
  border-radius: 9px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 0.84rem;
  outline: none;
  transition: all 0.2s ease;
  &::placeholder { color: var(--text-dim); }
  &:focus { border-color: var(--accent-primary); box-shadow: 0 0 0 3px rgba(124,58,237,0.1); }
}
.clear-btn {
  position: absolute;
  right: 6px;
  width: 22px; height: 22px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  &:hover { background: var(--bg-card-hover); color: var(--text-primary); }
}

/* 排序 */
.sort-options {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.sort-item {
  padding: 7px 12px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 0.85rem;
  text-align: left;
  cursor: pointer;
  transition: all 0.15s ease;
  &:hover { color: var(--text-primary); background: var(--bg-card-hover); }
  &.active {
    color: var(--accent-primary);
    background: rgba(124, 58, 237, 0.08);
    font-weight: 550;
  }
}

/* 风格标签云 */
.tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.tag-chip {
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: var(--bg-card);
  color: var(--text-muted);
  font-size: 0.75rem;
  cursor: pointer;
  transition: all 0.15s ease;
  &:hover { color: var(--text-primary); border-color: var(--border-hover); }
  &.active {
    background: var(--accent-primary);
    color: #fff;
    border-color: var(--accent-primary);
  }
}

/* 侧栏统计 */
.sidebar-stats {
  display: flex;
  gap: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--border-color);
}
.mini-stat {
  flex: 1;
  text-align: center;
  padding: 10px 6px;
  border-radius: 10px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
}
.mini-stat-value {
  display: block;
  font-size: 1rem;
  font-weight: 700;
  color: var(--text-primary);
}
.mini-stat-label {
  display: block;
  font-size: 0.68rem;
  color: var(--text-dim);
  margin-top: 2px;
}

/* 侧栏操作 */
.sidebar-actions {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
}

/* 按钮体系 */
.accent-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 18px;
  border-radius: 9px;
  border: none;
  background: var(--accent-primary);
  color: #fff;
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  &:hover { background: #6D28D9; box-shadow: 0 4px 12px rgba(124,58,237,0.3); }
  &.full-width { width: 100%; justify-content: center; }
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 18px;
  border-radius: 9px;
  border: 1px solid var(--border-color);
  background: transparent;
  color: var(--text-secondary);
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  &:hover { border-color: var(--border-hover); color: var(--text-primary); background: var(--bg-card-hover); }
  &.liked { border-color: #F59E0B; color: #F59E0B; background: rgba(245,158,11,0.06); }
}

/* ====== 右侧主内容 ====== */
.main-content {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding: 24px 28px;
  display: flex;
  flex-direction: column;
  gap: 20px;

  &::-webkit-scrollbar { width: 5px; }
  &::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.07); border-radius: 5px; }
}

/* 状态条 */
.status-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-radius: 10px;
  font-size: 0.84rem;
  animation: slideDown 0.25s ease;
  &.success { background: rgba(16,185,129,0.08); color: #34D399; border: 1px solid rgba(16,185,129,0.15); }
  &.info { background: rgba(124,58,237,0.08); color: #A78BFA; border: 1px solid rgba(124,58,237,0.15); }
  &.warning { background: rgba(245,158,11,0.08); color: #FBBF24; border: 1px solid rgba(245,158,11,0.15); }
  span { flex: 1; }
}
.status-close {
  background: none; border: none; color: inherit; font-size: 1.1rem; cursor: pointer; opacity: 0.6;
  &:hover { opacity: 1; }
}

@keyframes slideDown {
  from { opacity: 0; transform: translateY(-8px); }
  to { opacity: 1; transform: translateY(0); }
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  text-align: center;
}
.empty-icon { color: var(--text-dim); margin-bottom: 14px; }
.empty-title { font-size: 1.05rem; font-weight: 600; color: var(--text-primary); margin-bottom: 4px; }
.empty-desc { font-size: 0.85rem; color: var(--text-muted); }

/* ====== 作品网格 ====== */
.works-grid-wrapper { flex: 1; }

.works-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 18px;
}

/* 卡片 */
.work-card {
  border-radius: 14px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  overflow: hidden;
  cursor: pointer;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:hover {
    border-color: var(--border-hover);
    box-shadow: 0 8px 28px rgba(0,0,0,0.2);

    .card-overlay { opacity: 1; }
    .card-media img,
    .card-media video,
    .card-media .media-placeholder { transform: scale(1.04); }
  }
}

.card-media {
  position: relative;
  background: var(--bg-primary);
  overflow: hidden;

  img,
  video,
  .media-placeholder {
    display: block;
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
    transition: transform 0.35s ease;
  }

  video {
    background: #000;
  }
}

.media-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 180px;
  background: var(--bg-card-hover);
  color: var(--text-muted);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.08em;
}

.card-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 10px 12px;
  opacity: 0;
  transition: opacity 0.2s ease;
  background: linear-gradient(180deg, rgba(0,0,0,0.45) 0%, transparent 55%);
  pointer-events: none;
}

.overlay-type {
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(0,0,0,0.5);
  color: #fff;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.06em;
}

.overlay-right {
  display: flex;
  gap: 5px;
  pointer-events: auto;
}

.icon-sm {
  width: 28px; height: 28px;
  border-radius: 8px;
  border: none;
  background: rgba(255,255,255,0.15);
  backdrop-filter: blur(4px);
  color: #fff;
  cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  transition: all 0.15s ease;
  &:hover { background: var(--accent-primary); }
}

.media-footer {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  gap: 14px;
  padding: 8px 12px;
  background: linear-gradient(transparent, rgba(0,0,0,0.65));
  color: rgba(255,255,255,0.85);
  font-size: 0.72rem;
  pointer-events: none;
  span { display: flex; align-items: center; gap: 3px; }
}

/* 卡片文字 */
.card-info {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.card-title {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.card-author {
  margin: 0;
  font-size: 0.78rem;
  color: var(--text-muted);
}
.card-tags { display: flex; flex-wrap: wrap; gap: 5px; }
.tag {
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(124,58,237,0.08);
  color: var(--accent-secondary);
  font-size: 0.7rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
  &:hover { background: rgba(124,58,237,0.16); }
  &.tag-more { background: var(--bg-card-hover); color: var(--text-muted); cursor: default; }
}

/* ====== 详情弹窗 ====== */
:deep(.detail-dialog) {
  .el-dialog {
    background: var(--bg-secondary);
    border: 1px solid var(--border-color);
    border-radius: 16px;
    box-shadow: 0 24px 64px rgba(0,0,0,0.6);
    overflow: hidden;
  }
  .el-dialog__header { padding: 18px 24px 0; margin: 0; border: none; }
  .el-dialog__headerbtn .el-dialog__close { color: var(--text-muted); transition: color 0.15s; &:hover{color:var(--text-primary)} }
  .el-dialog__body { padding: 16px 24px 24px; }
}

.dialog-header h3 { margin: 0; font-size: 1.1rem; font-weight: 600; color: var(--text-primary); }
.dialog-sub { font-size: 0.78rem; color: var(--text-muted); margin-top: 3px; display: block; }

.detail-body { display: flex; flex-direction: column; gap: 18px; }
.detail-media {
  border-radius: 12px; overflow: hidden; background: var(--bg-primary);
  img,
  video,
  .media-placeholder { display: block; width: 100%; max-height: 380px; object-fit: contain; }
  video { background: #000; }
  .media-placeholder { min-height: 260px; display: flex; align-items: center; justify-content: center; }
}

.detail-info { display: flex; flex-direction: column; gap: 16px; }

.info-stats {
  display: flex; gap: 20px;
  .stat { display: flex; align-items: center; gap: 6px; font-size: 0.83rem; color: var(--text-muted); svg { color: var(--accent-secondary); } }
}

.info-block { .block-label { display: block; font-size: 0.72rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-dim); margin-bottom: 6px; } p { margin: 0; font-size: 0.87rem; color: var(--text-secondary); line-height: 1.6; } }
.block-tags { display: flex; flex-wrap: wrap; gap: 6px; }

.prompt-text {
  margin: 0;
  padding: 12px 14px;
  border-radius: 9px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  font-family: inherit;
  font-size: 0.84rem;
  color: var(--text-secondary);
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
}

.copy-btn {
  display: inline-flex; align-items: center; gap: 5px;
  margin-top: 8px; padding: 6px 14px;
  border-radius: 8px; border: 1px solid var(--border-color);
  background: transparent; color: var(--text-muted);
  font-size: 0.8rem; cursor: pointer;
  transition: all 0.15s ease;
  &:hover { border-color: var(--border-hover); color: var(--text-primary); background: var(--bg-card-hover); }
}

.detail-actions { display: flex; gap: 8px; padding-top: 8px; border-top: 1px solid var(--border-color); }

/* ====== 分页 ====== */
.pagination-row { display: flex; justify-content: center; padding: 8px 0 4px; }

/* Element Plus 覆盖 */
:deep(.el-pagination.is-background .el-pager li:not(.is-disabled)) {
  background: var(--bg-card); color: var(--text-secondary);
  &.is-active { background: var(--accent-primary); color: #fff; }
  &:hover:not(.is-active) { color: var(--accent-primary); }
}
:deep(.el-pagination .btn-prev),
:deep(.el-pagination .btn-next) { background: var(--bg-card); color: var(--text-secondary); }

/* ====== 响应式 ====== */
@media (max-width: 1024px) {
  .gallery-page { flex-direction: column; max-height: none; overflow-y: auto; }
  .sidebar { width: 100%; border-right: none; border-bottom: 1px solid var(--border-color); }
  .sidebar.collapsed { width: 100%; .sidebar-inner { display: none; } .sidebar-toggle { display: none; } }
  .main-content { overflow-y: visible; padding: 20px; }
  .works-grid { grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
  .sidebar-stats { display: grid; grid-template-columns: repeat(3, 1fr); }
  .sidebar-actions { margin-top: 0; padding-top: 0; border-top: none; }
}

@media (max-width: 768px) {
  .gallery-page { padding: 0; }
  .main-content { padding: 16px; }
  .works-grid { grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 12px; }
  .card-info { padding: 10px 12px; }
  .card-title { font-size: 0.85rem; }
  .card-author { font-size: 0.73rem; }
  .media-footer { display: none; }
  .tag-cloud { max-height: 120px; overflow-y: auto; }
  :deep(.detail-dialog) .el-dialog { width: 96% !important; margin: 8px auto; }
}

@media (max-width: 480px) {
  .works-grid { grid-template-columns: 1fr 1fr; gap: 10px; }
  .card-tags { display: none; }
  .card-footer { flex-direction: column; align-items: flex-start; gap: 6px; }
  .card-actions { align-self: flex-end; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
}
</style>
