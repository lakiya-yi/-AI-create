<template>
  <div class="my-works-page">
    <section class="page-header">
      <div>
        <p class="eyebrow">My Library</p>
        <h1>我的作品</h1>
        <p class="subcopy">图片和视频作品都会保存在这里，可继续管理、下载和编辑。</p>
      </div>

      <div class="header-actions">
        <el-button class="ghost-btn" @click="$router.push('/gallery')">返回广场</el-button>
        <el-button class="primary-btn" @click="$router.push('/create')">继续创作</el-button>
      </div>
    </section>

    <section class="toolbar">
      <el-input
        v-model="searchQuery"
        placeholder="搜索标题、提示词或标签"
        clearable
        class="search-input"
      />

      <div class="toolbar-actions">
        <el-select v-model="mediaFilter" class="filter-select">
          <el-option label="全部作品" value="all" />
          <el-option label="图片作品" value="image" />
          <el-option label="视频作品" value="video" />
        </el-select>
        <el-button class="ghost-btn" @click="fetchWorks" :loading="loading">刷新</el-button>
      </div>
    </section>

    <section v-loading="loading" class="content-area">
      <div v-if="!loading && !filteredWorks.length" class="empty-wrap">
        <el-empty description="还没有作品，去创作中心生成第一件作品吧" />
      </div>

      <div v-else class="works-grid">
        <article
          v-for="work in filteredWorks"
          :key="work.id"
          class="work-card"
          @click="openDetail(work)"
        >
          <div class="media-shell">
            <img
              v-if="work.media_type !== 'video'"
              :src="work.image_url || work.image"
              :alt="work.title"
              class="cover-image"
            />
            <video
              v-else
              :src="work.video_url || work.video"
              class="cover-video"
              muted
              preload="metadata"
            ></video>
            <span class="media-badge">{{ work.media_type === 'video' ? 'VIDEO' : 'IMAGE' }}</span>
          </div>

          <div class="card-body">
            <div class="title-row">
              <h3>{{ work.title }}</h3>
              <span class="created-at">{{ formatDate(work.created_at) }}</span>
            </div>

            <p class="prompt-line">{{ work.prompt }}</p>

            <div class="tags-row">
              <el-tag v-for="tag in work.tags" :key="`${work.id}-${tag}`" size="small" effect="plain">
                {{ tag }}
              </el-tag>
            </div>

            <div class="stat-row">
              <span>下载 {{ work.downloads || 0 }}</span>
              <span>浏览 {{ work.views || 0 }}</span>
              <span>点赞 {{ work.likes || 0 }}</span>
            </div>

            <div class="action-row" @click.stop>
              <el-button class="ghost-btn mini" @click="downloadWork(work)">下载</el-button>
              <el-button class="ghost-btn mini" @click="openEdit(work)">编辑</el-button>
              <el-button class="danger-btn mini" @click="deleteWork(work)">删除</el-button>
            </div>
          </div>
        </article>
      </div>
    </section>

    <el-dialog v-model="detailVisible" :title="selectedWork?.title || '作品详情'" width="860px">
      <div v-if="selectedWork" class="detail-layout">
        <div class="detail-preview">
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

        <div class="detail-meta">
          <div class="meta-group">
            <span class="meta-label">提示词</span>
            <p>{{ selectedWork.prompt }}</p>
          </div>

          <div class="meta-group">
            <span class="meta-label">标签</span>
            <div class="tags-row">
              <el-tag v-for="tag in selectedWork.tags" :key="tag" effect="plain">{{ tag }}</el-tag>
            </div>
          </div>

          <div class="meta-group">
            <span class="meta-label">创建时间</span>
            <p>{{ formatDateTime(selectedWork.created_at) }}</p>
          </div>

          <div class="meta-group">
            <span class="meta-label">作品说明</span>
            <p>{{ selectedWork.description || '暂无说明' }}</p>
          </div>

          <div class="detail-actions">
            <el-button class="ghost-btn" @click="downloadWork(selectedWork)">下载作品</el-button>
            <el-button class="primary-btn" @click="openEdit(selectedWork)">编辑作品</el-button>
          </div>
        </div>
      </div>
    </el-dialog>

    <el-dialog v-model="editVisible" title="编辑作品" width="680px">
      <el-form label-position="top">
        <el-form-item label="标题">
          <el-input v-model="editForm.title" maxlength="80" />
        </el-form-item>

        <el-form-item label="提示词">
          <el-input v-model="editForm.prompt" type="textarea" :rows="4" maxlength="500" show-word-limit />
        </el-form-item>

        <el-form-item label="作品说明">
          <el-input v-model="editForm.description" type="textarea" :rows="3" maxlength="300" show-word-limit />
        </el-form-item>

        <el-form-item label="标签">
          <el-input v-model="editForm.tagsInput" placeholder="多个标签请用逗号分隔" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button class="primary-btn" :loading="savingEdit" @click="saveEdit">保存修改</el-button>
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

const editForm = reactive({
  title: '',
  prompt: '',
  description: '',
  tagsInput: '',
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
.my-works-page {
  min-height: 100vh;
  padding: 24px;
  color: var(--text-primary);
}

.page-header,
.toolbar,
.content-area {
  max-width: 1380px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: end;
  gap: 24px;
  margin-bottom: 20px;
  padding: 28px 30px;
  border-radius: var(--radius-xl);
  background: var(--bg-card);
  backdrop-filter: blur(16px);
  border: 1px solid var(--border-color);

  h1 {
    margin: 8px 0 6px;
    font-size: clamp(2rem, 4vw, 3.3rem);
    line-height: 1;
    letter-spacing: -0.04em;
    background: var(--accent-gradient);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }
}

.eyebrow {
  margin: 0;
  color: var(--accent-secondary);
  font-size: 0.82rem;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.subcopy {
  margin: 0;
  color: var(--text-secondary);
}

.header-actions,
.toolbar-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 22px;
}

.search-input {
  max-width: 460px;
}

.filter-select {
  width: 150px;
}

.content-area {
  min-height: 420px;
}

.empty-wrap {
  padding: 60px 20px;
  border-radius: var(--radius-xl);
  background: var(--bg-card);
}

.works-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 20px;
}

.work-card {
  overflow: hidden;
  border-radius: var(--radius-xl);
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  cursor: pointer;
  transition: all 0.3s ease;

  &:hover {
    transform: translateY(-3px);
    border-color: var(--border-accent);
    box-shadow: 0 8px 24px rgba(124, 58, 237, 0.15);
  }
}

.media-shell {
  position: relative;
  background: var(--bg-secondary);
}

.cover-image,
.cover-video {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
}

.media-badge {
  position: absolute;
  top: 14px;
  left: 14px;
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-size: 0.75rem;
  letter-spacing: 0.08em;
}

.card-body {
  padding: 18px;
}

.title-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;

  h3 {
    margin: 0;
    font-size: 1.05rem;
    color: var(--text-primary);
  }
}

.created-at,
.stat-row {
  color: var(--text-muted);
  font-size: 0.85rem;
}

.prompt-line {
  margin: 10px 0 14px;
  color: var(--text-secondary);
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.tags-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.stat-row {
  display: flex;
  gap: 14px;
  margin-top: 16px;
}

.action-row {
  display: flex;
  gap: 10px;
  margin-top: 16px;
}

.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(260px, 0.8fr);
  gap: 24px;
}

.detail-preview {
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--bg-secondary);

  img,
  video {
    display: block;
    width: 100%;
    object-fit: cover;
  }
}

.detail-meta {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.meta-group {
  p {
    margin: 8px 0 0;
    color: var(--text-secondary);
    line-height: 1.6;
  }
}

.meta-label {
  font-size: 0.85rem;
  color: var(--accent-secondary);
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.detail-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.primary-btn,
.ghost-btn,
.danger-btn {
  border-radius: 999px;
}

.primary-btn {
  border: none;
  background: linear-gradient(90deg, #7C3AED, #A78BFA);
  color: #fff;

  &:hover {
    background: linear-gradient(90deg, #6D28D9, #8B5CF6);
    box-shadow: 0 4px 15px rgba(124, 58, 237, 0.4);
  }
}

.ghost-btn {
  border: 1px solid var(--border-color);
  background: var(--bg-card-hover);
  color: var(--text-primary);

  &:hover {
    border-color: var(--accent-primary);
    background: rgba(124, 58, 237, 0.1);
  }
}

.danger-btn {
  border: 1px solid rgba(239, 68, 68, 0.3);
  background: rgba(239, 68, 68, 0.1);
  color: var(--error);

  &:hover {
    background: rgba(239, 68, 68, 0.2);
  }
}

.mini {
  padding-inline: 14px;
}

@media (max-width: 900px) {
  .toolbar,
  .page-header,
  .detail-layout {
    display: block;
  }

  .header-actions,
  .toolbar-actions {
    margin-top: 16px;
  }

  .search-input {
    max-width: none;
    margin-bottom: 12px;
  }

  .detail-meta {
    margin-top: 20px;
  }
}

:deep(.el-input__wrapper) {
  background: var(--bg-secondary) !important;
  box-shadow: 0 0 0 1px var(--border-color) !important;
}

:deep(.el-input__inner) {
  color: var(--text-primary) !important;
}

:deep(.el-textarea__inner) {
  background: var(--bg-secondary) !important;
  border-color: var(--border-color) !important;
  color: var(--text-primary) !important;
}

:deep(.el-select .el-input__wrapper) {
  background: var(--bg-secondary) !important;
}

@media (max-width: 640px) {
  .my-works-page {
    padding: 16px;
  }

  .action-row,
  .detail-actions {
    flex-direction: column;
  }
}
</style>
