<template>
  <div class="my-works-page">
    <!-- 极简页头 -->
    <header class="page-header">
      <div class="header-text">
        <h1>我的作品</h1>
        <p class="subcopy" v-if="filteredWorks.length">{{ filteredWorks.length }} 件作品</p>
      </div>
      <div class="header-actions">
        <button class="text-btn" @click="$router.push('/gallery')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
          广场
        </button>
        <button class="accent-btn" @click="$router.push('/create')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          创作
        </button>
      </div>
    </header>

    <!-- 工具栏 -->
    <div class="toolbar">
      <div class="search-box">
        <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input
          v-model="searchQuery"
          type="text"
          placeholder="搜索作品..."
          class="search-input"
        />
        <button v-if="searchQuery" class="clear-search" @click="searchQuery = ''">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>

      <div class="filter-group">
        <button
          v-for="opt in filterOptions"
          :key="opt.value"
          class="filter-chip"
          :class="{ active: mediaFilter === opt.value }"
          @click="mediaFilter = opt.value"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- 内容区 -->
    <section v-loading="loading" class="content-area">
      <!-- 空状态 -->
      <div v-if="!loading && !filteredWorks.length" class="empty-state">
        <div class="empty-icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <circle cx="8.5" cy="8.5" r="1.5"/>
            <polyline points="21 15 16 10 5 21"/>
          </svg>
        </div>
        <p class="empty-title">还没有作品</p>
        <p class="empty-desc">去创作中心生成第一件作品吧</p>
        <button class="accent-btn" @click="$router.push('/create')">开始创作</button>
      </div>

      <!-- 瀑布流网格 -->
      <div v-else class="works-grid">
        <article
          v-for="work in filteredWorks"
          :key="work.id"
          class="work-card"
          @click="openDetail(work)"
        >
          <!-- 媒体区（上方） -->
          <div class="card-media">
            <img
              v-if="work.media_type !== 'video'"
              :src="work.image_url || work.image"
              :alt="work.title"
              loading="lazy"
            />
            <video
              v-else
              :src="work.video_url || work.video"
              muted
              preload="metadata"
              @mouseenter="$event.target.play()"
              @mouseleave="$event.target.pause(); $event.target.currentTime = 0"
            ></video>
            <!-- 悬浮遮罩 -->
            <div class="card-overlay">
              <span class="overlay-type">{{ work.media_type === 'video' ? 'VIDEO' : 'IMAGE' }}</span>
              <div class="overlay-visibility" :class="work.is_public ? 'public' : 'private'">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <path v-if="work.is_public" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                  <circle v-if="work.is_public" cx="12" cy="12" r="3"/>
                  <path v-if="!work.is_public" d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/>
                  <path v-if="!work.is_public" d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/>
                  <line v-if="!work.is_public" x1="1" y1="1" x2="23" y2="23"/>
                </svg>
              </div>
            </div>
          </div>

          <!-- 文字区（下方） -->
          <div class="card-info">
            <div class="info-top">
              <h3 class="card-title">{{ work.title }}</h3>
              <span class="card-date">{{ formatDate(work.created_at) }}</span>
            </div>
            <p class="card-prompt">{{ work.prompt }}</p>
            <div class="card-tags" v-if="work.tags.length">
              <span v-for="tag in work.tags.slice(0, 3)" :key="`${work.id}-${tag}`" class="tag">{{ tag }}</span>
              <span v-if="work.tags.length > 3" class="tag tag-more">+{{ work.tags.length - 3 }}</span>
            </div>
            <div class="card-footer">
              <div class="card-stats">
                <span>{{ work.views || 0 }}</span>
                <span>{{ work.downloads || 0 }}</span>
                <span>{{ work.likes || 0 }}</span>
              </div>
              <div class="card-actions" @click.stop>
                <button class="icon-btn" @click="downloadWork(work)" title="下载">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                </button>
                <button class="icon-btn" @click="openEdit(work)" title="编辑">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                </button>
                <button class="icon-btn danger" @click="deleteWork(work)" title="删除">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
                </button>
              </div>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- 作品详情弹窗 -->
    <el-dialog
      v-model="detailVisible"
      width="720px"
      top="4vh"
      class="work-detail-dialog"
      :show-close="false"
      :close-on-click-modal="true"
      destroy-on-close
    >
      <div v-if="selectedWork" class="detail-content">
        <!-- 媒体（上方） -->
        <div class="detail-media">
          <img
            v-if="selectedWork.media_type !== 'video'"
            :src="selectedWork.image_url || selectedWork.image"
            :alt="selectedWork.title"
          />
          <video
            v-else
            :src="selectedWork.video_url || selectedWork.video"
            controls
            playsinline
            preload="metadata"
          ></video>
        </div>

        <!-- 信息（下方） -->
        <div class="detail-body">
          <div class="detail-head">
            <div>
              <h2>{{ selectedWork.title }}</h2>
              <span class="detail-date">{{ formatDateTime(selectedWork.created_at) }}</span>
            </div>
            <div class="visibility-badge" :class="selectedWork.is_public ? 'public' : 'private'">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path v-if="selectedWork.is_public" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle v-if="selectedWork.is_public" cx="12" cy="12" r="3"/>
                <path v-if="!selectedWork.is_public" d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/>
                <line v-if="!selectedWork.is_public" x1="1" y1="1" x2="23" y2="23"/>
              </svg>
              {{ selectedWork.is_public ? '公开' : '私密' }}
            </div>
          </div>

          <div class="detail-section" v-if="selectedWork.prompt">
            <span class="section-label">提示词</span>
            <p>{{ selectedWork.prompt }}</p>
          </div>

          <div class="detail-section" v-if="selectedWork.description">
            <span class="section-label">说明</span>
            <p>{{ selectedWork.description }}</p>
          </div>

          <div class="detail-section" v-if="selectedWork.tags.length">
            <span class="section-label">标签</span>
            <div class="detail-tags">
              <span v-for="tag in selectedWork.tags" :key="tag" class="tag">{{ tag }}</span>
            </div>
          </div>

          <div class="detail-stats">
            <span>{{ selectedWork.views || 0 }} 浏览</span>
            <span>{{ selectedWork.downloads || 0 }} 下载</span>
            <span>{{ selectedWork.likes || 0 }} 收藏</span>
          </div>

          <div class="detail-actions">
            <button class="accent-btn" @click="downloadWork(selectedWork)">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              下载
            </button>
            <button class="text-btn" @click="openEdit(selectedWork)">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              编辑
            </button>
          </div>
        </div>
      </div>
    </el-dialog>

    <!-- 编辑弹窗 -->
    <el-dialog
      v-model="editVisible"
      title="编辑作品"
      width="540px"
      top="6vh"
      class="work-edit-dialog"
      :show-close="true"
      :close-on-click-modal="false"
      destroy-on-close
    >
      <div class="edit-form-wrapper">
        <el-form label-position="top" class="edit-form">
          <el-form-item label="标题">
            <el-input v-model="editForm.title" maxlength="80" placeholder="作品标题" />
          </el-form-item>

          <el-form-item label="提示词">
            <el-input v-model="editForm.prompt" type="textarea" :rows="3" maxlength="500" show-word-limit placeholder="生成提示词" />
          </el-form-item>

          <el-form-item label="说明">
            <el-input v-model="editForm.description" type="textarea" :rows="2" maxlength="300" show-word-limit placeholder="作品说明（可选）" />
          </el-form-item>

          <el-form-item label="标签">
            <el-input v-model="editForm.tagsInput" placeholder="逗号分隔，如：风景, 人像" />
          </el-form-item>

          <!-- 公开/隐私切换 -->
          <div class="visibility-toggle">
            <div class="toggle-left">
              <span class="toggle-label">作品可见性</span>
              <span class="toggle-hint">{{ editForm.is_public ? '公开 — 其他用户可在广场看到' : '私密 — 仅自己可见' }}</span>
            </div>
            <div class="custom-toggle" :class="{ active: editForm.is_public }" @click="editForm.is_public = !editForm.is_public">
              <div class="toggle-track"><div class="toggle-thumb"></div></div>
            </div>
          </div>
        </el-form>
      </div>

      <template #footer>
        <div class="edit-footer">
          <button class="text-btn" @click="editVisible = false">取消</button>
          <button class="accent-btn" :disabled="savingEdit" @click="saveEdit">
            {{ savingEdit ? '保存中...' : '保存' }}
          </button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

const router = useRouter()

const loading = ref(false)
const savingEdit = ref(false)
const works = ref([])
const searchQuery = ref('')
const mediaFilter = ref('all')
const detailVisible = ref(false)
const editVisible = ref(false)
const selectedWork = ref(null)
const editingWorkId = ref(null)

const filterOptions = [
  { label: '全部', value: 'all' },
  { label: '图片', value: 'image' },
  { label: '视频', value: 'video' },
]

const editForm = reactive({
  title: '',
  prompt: '',
  description: '',
  tagsInput: '',
  is_public: true,
})

const filteredWorks = computed(() => {
  const keyword = searchQuery.value.trim().toLowerCase()

  return works.value.filter((work) => {
    const matchesMedia = mediaFilter.value === 'all' || work.media_type === mediaFilter.value
    if (!matchesMedia) return false

    if (!keyword) return true

    const haystack = [
      work.title,
      work.prompt,
      work.description,
      ...(Array.isArray(work.tags) ? work.tags : []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()

    return haystack.includes(keyword)
  })
})

onMounted(async () => {
  await ensureLoggedIn()
  await fetchWorks()
})

const ensureLoggedIn = async () => {
  try {
    const response = await fetch('/api/users/current', {
      credentials: 'include',
    })
    const result = await response.json()

    if (!response.ok || !result.isLoggedIn) {
      throw new Error('未登录')
    }
  } catch (error) {
    ElMessage.warning('请先登录后查看我的作品')
    router.push('/login?redirect=' + encodeURIComponent('/my-works'))
  }
}

const normalizeWork = (work) => {
  let tags = []

  if (Array.isArray(work.tags)) {
    tags = work.tags
  } else if (typeof work.tags === 'string') {
    try {
      const parsed = JSON.parse(work.tags)
      tags = Array.isArray(parsed) ? parsed : [work.tags]
    } catch (error) {
      tags = work.tags
        .split(/[,\n，]/)
        .map((item) => item.trim())
        .filter(Boolean)
    }
  }

  return {
    ...work,
    tags,
    media_type: work.media_type || (work.video_url ? 'video' : 'image'),
    image: work.image || work.image_url || '',
    video: work.video || work.video_url || '',
  }
}

const fetchWorks = async () => {
  loading.value = true

  try {
    const response = await fetch('/api/mywork', {
      credentials: 'include',
    })
    const result = await response.json()

    if (!response.ok || !result.success) {
      throw new Error(result.message || '获取作品失败')
    }

    works.value = Array.isArray(result.data) ? result.data.map(normalizeWork) : []
  } catch (error) {
    console.error(error)
    ElMessage.error(error.message || '获取作品失败')
    works.value = []
  } finally {
    loading.value = false
  }
}

const openDetail = (work) => {
  selectedWork.value = normalizeWork(JSON.parse(JSON.stringify(work)))
  detailVisible.value = true
}

const openEdit = (work) => {
  const normalized = normalizeWork(work)
  editingWorkId.value = normalized.id
  editForm.title = normalized.title || ''
  editForm.prompt = normalized.prompt || ''
  editForm.description = normalized.description || ''
  editForm.tagsInput = normalized.tags.join(', ')
  editForm.is_public = normalized.is_public !== undefined ? !!normalized.is_public : true
  editVisible.value = true
}

const parseTagsInput = () => {
  return editForm.tagsInput
    .split(/[,\n，]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

const saveEdit = async () => {
  if (!editingWorkId.value) return
  if (!editForm.title.trim() || !editForm.prompt.trim()) {
    ElMessage.warning('标题和提示词不能为空')
    return
  }

  savingEdit.value = true

  try {
    const response = await fetch(`/api/works/${editingWorkId.value}`, {
      method: 'PUT',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: editForm.title.trim(),
        prompt: editForm.prompt.trim(),
        description: editForm.description.trim(),
        tags: parseTagsInput(),
        is_public: editForm.is_public ? 1 : 0,
      }),
    })

    const result = await response.json()
    if (!response.ok || !result.success) {
      throw new Error(result.message || '更新作品失败')
    }

    ElMessage.success('作品已更新')
    editVisible.value = false
    await fetchWorks()

    if (selectedWork.value && selectedWork.value.id === editingWorkId.value) {
      selectedWork.value = normalizeWork(result.data)
    }
  } catch (error) {
    console.error(error)
    ElMessage.error(error.message || '更新作品失败')
  } finally {
    savingEdit.value = false
  }
}

const deleteWork = async (work) => {
  try {
    await ElMessageBox.confirm(`确定删除《${work.title}》吗？此操作不可恢复。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })

    const response = await fetch(`/api/work-del/${work.id}`, {
      credentials: 'include',
    })
    const result = await response.json()

    if (!response.ok || !result.success) {
      throw new Error(result.message || '删除作品失败')
    }

    works.value = works.value.filter((item) => item.id !== work.id)
    if (selectedWork.value?.id === work.id) {
      detailVisible.value = false
      selectedWork.value = null
    }

    ElMessage.success('作品已删除')
  } catch (error) {
    if (error === 'cancel') return
    console.error(error)
    ElMessage.error(error.message || '删除作品失败')
  }
}

const downloadWork = async (work) => {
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
    const matched = contentDisposition.match(/filename="(.+)"/)
    link.download = matched?.[1] || `${work.title}.${work.media_type === 'video' ? 'mp4' : 'jpg'}`

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(objectUrl)

    ElMessage.success('下载已开始')
    await fetchWorks()
  } catch (error) {
    console.error(error)
    ElMessage.error(error.message || '下载作品失败')
  }
}

const formatDate = (value) => {
  if (!value) return '--'
  return new Date(value).toLocaleDateString('zh-CN')
}

const formatDateTime = (value) => {
  if (!value) return '--'
  return new Date(value).toLocaleString('zh-CN')
}
</script>

<style lang="scss" scoped>
/* ====== 极简基础 ====== */
.my-works-page {
  min-height: 100vh;
  padding: 32px;
  color: var(--text-primary);
  max-width: 1440px;
  margin: 0 auto;
}

/* ====== 页头 ====== */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 28px;

  h1 {
    margin: 0;
    font-size: 1.75rem;
    font-weight: 700;
    letter-spacing: -0.03em;
    color: var(--text-primary);
  }
}

.subcopy {
  margin: 4px 0 0;
  font-size: 0.85rem;
  color: var(--text-muted);
}

.header-actions {
  display: flex;
  gap: 8px;
}

/* ====== 按钮体系 ====== */
.accent-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 18px;
  border-radius: 8px;
  border: none;
  background: var(--accent-primary);
  color: #fff;
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    background: #6D28D9;
    box-shadow: 0 4px 12px rgba(124, 58, 237, 0.3);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.text-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 18px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: transparent;
  color: var(--text-secondary);
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    border-color: var(--border-hover);
    color: var(--text-primary);
    background: var(--bg-card-hover);
  }
}

.icon-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;

  &:hover {
    background: var(--bg-card-hover);
    color: var(--text-primary);
  }

  &.danger:hover {
    background: var(--error-bg);
    color: var(--error);
  }
}

/* ====== 工具栏 ====== */
.toolbar {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 28px;
}

.search-box {
  flex: 1;
  max-width: 400px;
  position: relative;
  display: flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: 12px;
  color: var(--text-muted);
  pointer-events: none;
}

.search-input {
  width: 100%;
  padding: 9px 36px 9px 38px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 0.87rem;
  outline: none;
  transition: all 0.2s ease;

  &::placeholder {
    color: var(--text-muted);
  }

  &:focus {
    border-color: var(--accent-primary);
    box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.1);
  }
}

.clear-search {
  position: absolute;
  right: 8px;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;

  &:hover {
    background: var(--bg-card-hover);
    color: var(--text-primary);
  }
}

.filter-group {
  display: flex;
  gap: 4px;
  background: var(--bg-card);
  border-radius: 10px;
  padding: 3px;
  border: 1px solid var(--border-color);
}

.filter-chip {
  padding: 6px 14px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 0.82rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;

  &.active {
    background: var(--accent-primary);
    color: #fff;
  }

  &:not(.active):hover {
    color: var(--text-primary);
    background: var(--bg-card-hover);
  }
}

/* ====== 空状态 ====== */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 20px;
  text-align: center;
}

.empty-icon {
  color: var(--text-dim);
  margin-bottom: 16px;
}

.empty-title {
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 6px;
}

.empty-desc {
  font-size: 0.87rem;
  color: var(--text-muted);
  margin-bottom: 24px;
}

/* ====== 弹性网格 ====== */
.works-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 20px;
}

/* ====== 作品卡片 ====== */
.work-card {
  border-radius: 14px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  overflow: hidden;
  cursor: pointer;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:hover {
    border-color: var(--border-hover);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.25);

    .card-overlay {
      opacity: 1;
    }
  }
}

/* 媒体区 */
.card-media {
  position: relative;
  background: var(--bg-primary);
  overflow: hidden;

  img, video {
    display: block;
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
    transition: transform 0.35s ease;
  }

  .work-card:hover & img,
  .work-card:hover & video {
    transform: scale(1.03);
  }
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
  background: linear-gradient(180deg, rgba(0,0,0,0.4) 0%, transparent 50%);
  pointer-events: none;
}

.overlay-type {
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.06em;
}

.overlay-visibility {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;

  &.public {
    background: rgba(16, 185, 129, 0.7);
  }
  &.private {
    background: rgba(245, 158, 11, 0.7);
  }
}

/* 文字区 */
.card-info {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.info-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}

.card-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.card-date {
  font-size: 0.75rem;
  color: var(--text-dim);
  flex-shrink: 0;
}

.card-prompt {
  margin: 0;
  font-size: 0.82rem;
  color: var(--text-muted);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tag {
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(124, 58, 237, 0.08);
  color: var(--accent-secondary);
  font-size: 0.72rem;
  font-weight: 500;

  &.tag-more {
    background: var(--bg-card-hover);
    color: var(--text-muted);
  }
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 2px;
}

.card-stats {
  display: flex;
  gap: 12px;
  font-size: 0.75rem;
  color: var(--text-dim);
}

.card-actions {
  display: flex;
  gap: 2px;
}

/* ====== 详情弹窗 ====== */
:deep(.work-detail-dialog) {
  .el-dialog {
    background: var(--bg-secondary);
    border: 1px solid var(--border-color);
    border-radius: 16px;
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6);
    overflow: hidden;
  }

  .el-dialog__header {
    display: none;
  }

  .el-dialog__body {
    padding: 0;
  }
}

.detail-content {
  display: flex;
  flex-direction: column;
}

.detail-media {
  background: var(--bg-primary);
  overflow: hidden;

  img, video {
    display: block;
    width: 100%;
    max-height: 420px;
    object-fit: contain;
    background: var(--bg-primary);
  }
}

.detail-body {
  padding: 24px 28px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.detail-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;

  h2 {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 600;
    color: var(--text-primary);
    line-height: 1.3;
  }
}

.detail-date {
  font-size: 0.78rem;
  color: var(--text-dim);
  margin-top: 3px;
  display: block;
}

.visibility-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 500;
  flex-shrink: 0;

  &.public {
    background: rgba(16, 185, 129, 0.1);
    color: var(--success);
  }

  &.private {
    background: rgba(245, 158, 11, 0.1);
    color: var(--warning);
  }
}

.detail-section {
  .section-label {
    display: block;
    font-size: 0.72rem;
    color: var(--text-dim);
    font-weight: 500;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    margin-bottom: 6px;
  }

  p {
    margin: 0;
    font-size: 0.87rem;
    color: var(--text-secondary);
    line-height: 1.6;
  }
}

.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.detail-stats {
  display: flex;
  gap: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
  font-size: 0.82rem;
  color: var(--text-muted);
}

.detail-actions {
  display: flex;
  gap: 8px;
}

/* ====== 编辑弹窗 — 浅色背景 + 黑色字体 ====== */
:deep(.work-edit-dialog) {
  .el-dialog {
    background: #FFFFFF;
    border: 1px solid #E5E7EB;
    border-radius: 16px;
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.15);
    overflow: hidden;
  }

  .el-dialog__header {
    padding: 20px 28px 0;
    margin: 0;
    border: none;
  }

  .el-dialog__title {
    font-size: 1.05rem;
    font-weight: 600;
    color: #111827;
    letter-spacing: -0.01em;
  }

  .el-dialog__headerbtn .el-dialog__close {
    color: #9CA3AF;
    transition: color 0.15s ease;

    &:hover { color: #374151; }
  }

  .el-dialog__body {
    padding: 16px 28px 8px;
  }

  .el-dialog__footer {
    padding: 12px 28px 22px;
    border-top: 1px solid #F3F4F6;
  }
}

.edit-form-wrapper {
  max-height: 55vh;
  overflow-y: auto;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-thumb { background: #D1D5DB; border-radius: 4px; }
}

.edit-form {
  .el-form-item {
    margin-bottom: 18px;
    &:last-child { margin-bottom: 0; }
  }

  .el-form-item__label {
    color: #374151;
    font-size: 0.85rem;
    font-weight: 500;
    padding-bottom: 6px;
  }
}

.edit-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

/* 编辑弹窗内的按钮适配浅色背景 */
.edit-footer {
  .text-btn {
    color: #4B5563;
    border-color: #E5E7EB;
    background: transparent;

    &:hover {
      border-color: #9CA3AF;
      color: #1F2937;
      background: #F9FAFB;
    }
  }

  .accent-btn {
    background: #7C3AED;
    box-shadow: none;

    &:hover {
      background: #6D28D9;
      box-shadow: 0 4px 14px rgba(124, 58, 237, 0.35);
    }
  }
}

/* 公开/隐私切换 — 浅色版 */
.visibility-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 18px;
  border-radius: 12px;
  background: #F9FAFB;
  border: 1px solid #E5E7EB;
  margin-top: 4px;
  transition: all 0.15s ease;

  &:hover {
    border-color: #D1D5DB;
    background: #F3F4F6;
  }
}

.toggle-left {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.toggle-label {
  font-size: 0.88rem;
  font-weight: 550;
  color: #111827;
}

.toggle-hint {
  font-size: 0.78rem;
  color: #6B7280;
  line-height: 1.45;
}

.custom-toggle {
  cursor: pointer;
  user-select: none;
  flex-shrink: 0;

  .toggle-track {
    width: 44px;
    height: 24px;
    border-radius: 999px;
    background: #D1D5DB;
    position: relative;
    transition: background 0.2s ease;
  }

  .toggle-thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #FFFFFF;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
    transition: all 0.2s ease;
  }

  &.active {
    .toggle-track {
      background: #10B981;
      box-shadow: inset 0 0 0 1px rgba(16, 185, 129, 0.25);
    }

    .toggle-thumb {
      transform: translateX(20px);
      box-shadow: 0 1px 4px rgba(16, 185, 129, 0.3);
    }
  }
}

/* ====== Element Plus 全局覆盖 ====== */
:deep(.el-input__wrapper) {
  background: var(--bg-card) !important;
  box-shadow: 0 0 0 1px var(--border-color) !important;
  border-radius: 8px !important;
}

:deep(.el-input__inner) {
  color: var(--text-primary) !important;
  font-size: 0.87rem !important;
}

:deep(.el-textarea__inner) {
  background: var(--bg-card) !important;
  border-color: var(--border-color) !important;
  color: var(--text-primary) !important;
  border-radius: 8px !important;
}

:deep(.el-select .el-input__wrapper) {
  background: var(--bg-card) !important;
}

/* ====== 编辑弹窗内 Element Plus 浅色适配 ====== */
:deep(.work-edit-dialog) {
  .el-input__wrapper {
    background: #F9FAFB !important;
    box-shadow: 0 0 0 1px #E5E7EB !important;
    border-radius: 8px !important;
  }

  .el-input__wrapper:hover,
  .el-input__wrapper.is-focus {
    box-shadow: 0 0 0 1px #7C3AED !important;
  }

  .el-input__inner {
    color: #111827 !important;
    font-size: 0.87rem !important;

    &::placeholder {
      color: #9CA3AF !important;
    }
  }

  .el-textarea__inner {
    background: #F9FAFB !important;
    border-color: #E5E7EB !important;
    color: #111827 !important;
    border-radius: 8px !important;

    &::placeholder {
      color: #9CA3AF !important;
    }
  }

  .el-form-item__label {
    color: #374151 !important;
  }
}

/* ====== 响应式 ====== */
@media (max-width: 1024px) {
  .works-grid {
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 16px;
  }
}

@media (max-width: 768px) {
  .my-works-page {
    padding: 16px;
  }

  .page-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .search-box {
    max-width: none;
  }

  .filter-group {
    align-self: flex-start;
  }

  .works-grid {
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 12px;
  }

  .card-info {
    padding: 12px;
  }

  .card-title {
    font-size: 0.87rem;
  }

  .card-prompt {
    -webkit-line-clamp: 1;
  }

  .card-stats {
    display: none;
  }

  :deep(.work-detail-dialog) {
    .el-dialog {
      width: 95% !important;
      margin: 8px auto;
    }
  }

  .detail-body {
    padding: 16px;
  }
}

@media (max-width: 480px) {
  .works-grid {
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .card-tags {
    display: none;
  }

  .card-footer {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .card-actions {
    align-self: flex-end;
  }
}

/* 减少动画偏好 */
@media (prefers-reduced-motion: reduce) {
  .work-card,
  .card-media img,
  .card-media video {
    transition: none;
  }
}
</style>
