<template>
  <div class="create-page">
    <section class="hero-panel">
      <div>
        <p class="eyebrow">AI Studio</p>
        <h1>创作中心</h1>
        <p class="hero-copy">
          支持文生图、图生图、文生视频，以及上传参考图生成对应视频。
        </p>
      </div>
      <div class="hero-actions">
        <el-button class="soft-btn" @click="$router.push('/gallery')">返回广场</el-button>
        <el-button class="soft-btn" @click="$router.push('/my-works')">我的作品</el-button>
      </div>
    </section>

    <section class="workspace">
      <div class="control-panel">
        <el-card class="panel-card" shadow="never">
          <template #header>
            <div class="panel-header">
              <span>创作模式</span>
              <el-segmented v-model="creationMode" :options="modeOptions" block />
            </div>
          </template>

          <div class="form-block">
            <label class="field-label">{{ creationMode === 'image' ? '图片提示词' : '视频提示词' }}</label>
            <el-input
              v-model="prompt"
              type="textarea"
              :rows="5"
              :maxlength="500"
              show-word-limit
              resize="none"
              :placeholder="modePlaceholder"
            />
          </div>

          <div class="form-block">
            <div class="field-row">
              <label class="field-label">作品标题</label>
              <span class="field-tip">保存作品时使用</span>
            </div>
            <el-input v-model="title" maxlength="80" placeholder="例如：北欧雪山晨雾短片" />
          </div>

          <div class="form-block">
            <div class="field-row">
              <label class="field-label">标签</label>
              <span class="field-tip">用逗号分隔</span>
            </div>
            <el-input
              v-model="tagsInput"
              maxlength="120"
              placeholder="例如：北欧, 雪山, 极简, 电影感"
            />
          </div>

          <div class="form-block">
            <div class="field-row">
              <label class="field-label">参考图</label>
              <span class="field-tip">
                {{ creationMode === 'image' ? '可选，支持图生图' : '可选，支持图生视频' }}
              </span>
            </div>

            <div class="upload-row">
              <label class="upload-trigger">
                <input
                  type="file"
                  class="file-input"
                  accept="image/*"
                  @change="handleReferenceUpload"
                />
                <span>{{ referenceImage ? '重新上传' : '上传图片' }}</span>
              </label>
              <el-button v-if="referenceImage" text type="danger" @click="removeReferenceImage">
                移除
              </el-button>
            </div>

            <div v-if="referenceImage" class="reference-preview">
              <img :src="referenceImage" alt="参考图" />
            </div>
          </div>

          <div class="form-block">
            <div class="field-row">
              <label class="field-label">灵感推荐</label>
              <span class="field-tip">点击即可填入</span>
            </div>
            <div class="suggestions">
              <button
                v-for="suggestion in suggestions"
                :key="suggestion"
                class="suggestion-chip"
                type="button"
                @click="applySuggestion(suggestion)"
              >
                {{ suggestion }}
              </button>
            </div>
          </div>

          <div class="form-block">
            <button class="advanced-toggle" type="button" @click="showAdvanced = !showAdvanced">
              <span>高级设置</span>
              <el-icon :class="{ rotated: showAdvanced }"><ArrowDown /></el-icon>
            </button>

            <div v-if="showAdvanced" class="advanced-body">
              <template v-if="creationMode === 'image'">
                <div class="field-row stack">
                  <label class="field-label">图片尺寸</label>
                  <el-radio-group v-model="imageOptions.size">
                    <el-radio-button label="512x512">512x512</el-radio-button>
                    <el-radio-button label="768x512">768x512</el-radio-button>
                    <el-radio-button label="1024x1024">1024x1024</el-radio-button>
                  </el-radio-group>
                </div>

                <div class="field-row stack">
                  <label class="field-label">生成数量</label>
                  <el-slider v-model="imageOptions.count" :min="1" :max="4" show-input />
                </div>
              </template>

              <template v-else>
                <div class="field-row stack">
                  <label class="field-label">视频尺寸</label>
                  <el-radio-group v-model="videoOptions.size">
                    <el-radio-button label="512x512">512x512</el-radio-button>
                    <el-radio-button label="1152x768">1152x768</el-radio-button>
                    <el-radio-button label="1280x720">1280x720</el-radio-button>
                    <el-radio-button label="720x1280">720x1280</el-radio-button>
                  </el-radio-group>
                </div>

                <div class="field-row stack">
                  <label class="field-label">视频时长</label>
                  <el-slider v-model="videoOptions.duration" :min="3" :max="18" show-input />
                </div>
              </template>
            </div>
          </div>

          <div class="action-row">
            <el-button
              class="primary-btn"
              :loading="isGenerating"
              :disabled="!prompt.trim()"
              @click="handleGenerate"
            >
              {{ creationMode === 'image' ? '生成图片' : '生成视频' }}
            </el-button>
          </div>
        </el-card>
      </div>

      <div class="preview-panel">
        <el-card class="panel-card result-card" shadow="never">
          <template #header>
            <div class="panel-header">
              <span>生成结果</span>
              <span class="field-tip">{{ statusText }}</span>
            </div>
          </template>

          <div v-if="isGenerating && creationMode === 'image'" class="loading-area">
            <el-skeleton animated :count="Math.max(imageOptions.count, 1)">
              <template #template>
                <div class="image-skeleton"></div>
              </template>
            </el-skeleton>
          </div>

          <div v-else-if="isGenerating && creationMode === 'video'" class="loading-area video-loading">
            <el-icon class="video-icon"><VideoPlay /></el-icon>
            <p>{{ videoStatusText }}</p>
            <el-progress :percentage="videoProgress" :stroke-width="10" />
            <div v-if="videoTaskId || supplierStatusText || supplierProgressText" class="video-meta">
              <span v-if="videoTaskId">Task ID: {{ videoTaskId }}</span>
              <span v-if="supplierStatusText">Supplier Status: {{ supplierStatusText }}</span>
              <span v-if="supplierProgressText">Supplier Progress: {{ supplierProgressText }}</span>
            </div>
            <p v-if="videoErrorText" class="video-error">{{ videoErrorText }}</p>
          </div>

          <div v-else-if="creationMode === 'image' && resultImages.length" class="image-grid">
            <article v-for="(image, index) in resultImages" :key="image + index" class="image-card">
              <img :src="image" :alt="`生成图片 ${index + 1}`" class="result-image" />
              <div class="result-actions">
                <el-button class="soft-btn" @click="downloadRemoteFile(image, imageFileName(index))">
                  下载图片
                </el-button>
                <el-button class="primary-btn small" @click="saveCurrentWork({ imageUrl: image, mediaType: 'image' })">
                  保存作品
                </el-button>
              </div>
            </article>
          </div>

          <div v-else-if="creationMode === 'video' && resultVideo" class="video-result">
            <video :src="resultVideo" controls playsinline preload="metadata"></video>
            <div class="result-actions single">
              <el-button class="soft-btn" @click="downloadRemoteFile(resultVideo, videoFileName)">
                下载视频
              </el-button>
              <el-button class="soft-btn" @click="copyVideoLink">复制链接</el-button>
              <el-button class="primary-btn small" @click="saveCurrentWork({ videoUrl: resultVideo, mediaType: 'video' })">
                保存作品
              </el-button>
            </div>
          </div>

          <div v-else class="empty-state">
            <el-empty
              :description="creationMode === 'image' ? '生成后的图片会显示在这里' : '生成后的视频会显示在这里'"
            />
          </div>
        </el-card>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowDown, VideoPlay } from '@element-plus/icons-vue'

const router = useRouter()
const route = useRoute()

const modeOptions = [
  { label: '图片创作', value: 'image' },
  { label: '视频创作', value: 'video' },
]

const defaultSuggestions = {
  image: [
    '北欧极简风雪山，晨雾朦胧，8K超写实细节',
    '赛博朋克城市夜景，霓虹灯反射在雨夜街道上，电影质感',
    '梦幻森林中的荧光植物，晨曦穿过薄雾，数字艺术',
    '复古机械装置特写，黄铜质感，精密结构，微距摄影',
  ],
  video: [
    '雪山之巅的日出延时镜头，云海翻涌，镜头缓慢推进',
    '未来城市夜雨场景，镜头平稳穿过街区，霓虹倒影流动',
    '森林中萤火虫环绕古树，镜头环绕移动，梦幻氛围',
    '宇航员站在月球边缘望向地球，镜头缓慢拉近，史诗光影',
  ],
}

const creationMode = ref('image')
const prompt = ref('')
const title = ref('')
const tagsInput = ref('')
const referenceImage = ref('')
const showAdvanced = ref(false)
const suggestions = ref([...defaultSuggestions.image])
const resultImages = ref([])
const resultVideo = ref('')
const generatingImage = ref(false)
const generatingVideo = ref(false)
const analyzingPrompt = ref(false)
const videoTaskId = ref('')
const videoId = ref('')
const videoProgress = ref(0)
const MAX_REFERENCE_IMAGE_SIZE = 10 * 1024 * 1024
const VIDEO_POLL_INTERVAL_MS = 8000
const VIDEO_MAX_POLL_ATTEMPTS = 150
const VIDEO_MAX_QUERY_ERRORS = 5
const videoStatusText = ref('等待提交视频任务')
const supplierStatusText = ref('')
const supplierProgressText = ref('')
const videoErrorText = ref('')
let activeVideoPoll = null

const imageOptions = reactive({
  size: '1024x1024',
  count: 1,
})

const videoOptions = reactive({
  size: '1152x768',
  duration: 5,
})

const isGenerating = computed(() => generatingImage.value || generatingVideo.value || analyzingPrompt.value)

const modePlaceholder = computed(() => {
  if (creationMode.value === 'image') {
    return '描述你想生成的画面内容、风格、光线和构图，越具体越好'
  }

  return '描述镜头运动、主体动作、场景氛围与运镜节奏，例如：云海上空慢慢推进到雪山山脊'
})

const statusText = computed(() => {
  if (isGenerating.value) {
    return creationMode.value === 'image' ? '图片生成中' : '视频生成中'
  }
  if (creationMode.value === 'image' && resultImages.value.length) {
    return `已生成 ${resultImages.value.length} 张图片`
  }
  if (creationMode.value === 'video' && resultVideo.value) {
    return '视频已生成，可保存到我的作品'
  }
  return '等待开始创作'
})

const imageFileName = (index) => {
  const base = (title.value || 'image-work').replace(/[^\w\u4e00-\u9fa5-]+/g, '-')
  return `${base}-${index + 1}.jpg`
}

const videoFileName = computed(() => {
  const base = (title.value || 'video-work').replace(/[^\w\u4e00-\u9fa5-]+/g, '-')
  return `${base}.mp4`
})

onMounted(async () => {
  await ensureLoggedIn()

  if (typeof route.query.prompt === 'string' && route.query.prompt) {
    prompt.value = decodeURIComponent(route.query.prompt)
    if (!title.value) {
      title.value = prompt.value.slice(0, 24)
    }
  }
})

onBeforeUnmount(() => {
  stopVideoPolling()
})

watch(creationMode, (mode) => {
  suggestions.value = [...defaultSuggestions[mode]]
  resultImages.value = []
  resultVideo.value = ''
  videoTaskId.value = ''
  videoId.value = ''
  videoProgress.value = 0
  videoStatusText.value = '等待提交视频任务'
  supplierStatusText.value = ''
  supplierProgressText.value = ''
  videoErrorText.value = ''
  stopVideoPolling()
})

const ensureLoggedIn = async () => {
  try {
    const response = await fetch('/api/users/current', {
      credentials: 'include',
    })
    const result = await parseJsonResponse(response)

    if (!response.ok || !result.isLoggedIn) {
      throw new Error('未登录')
    }
  } catch (error) {
    ElMessage.warning('请先登录后再进入创作中心')
    router.push(`/login?redirect=${encodeURIComponent(route.fullPath)}`)
  }
}

const applySuggestion = (suggestion) => {
  prompt.value = suggestion
  fillPromptMetadata({ force: false })
}

const parseJsonResponse = async (response) => {
  const rawText = await response.text()

  if (!rawText) {
    return {}
  }

  try {
    return JSON.parse(rawText)
  } catch (error) {
    if (!response.ok) {
      throw new Error(
        response.status === 413
          ? '上传内容过大，请压缩图片后重试'
          : `请求失败（${response.status}）`
      )
    }

    throw new Error('服务器返回了无法解析的数据')
  }
}

const handleReferenceUpload = (event) => {
  const file = event.target.files?.[0]
  if (!file) return

  if (!file.type.startsWith('image/')) {
    ElMessage.error('请上传图片文件')
    event.target.value = ''
    return
  }

  if (file.size > MAX_REFERENCE_IMAGE_SIZE) {
    ElMessage.error('参考图不能超过 10MB，请压缩后重试')
    event.target.value = ''
    return
  }

  const reader = new FileReader()
  reader.onload = () => {
    referenceImage.value = typeof reader.result === 'string' ? reader.result : ''
    ElMessage.success('参考图已加载')
  }
  reader.onerror = () => {
    ElMessage.error('参考图读取失败，请重试')
  }
  reader.readAsDataURL(file)
}

const removeReferenceImage = () => {
  referenceImage.value = ''
  ElMessage.info('已移除参考图')
}

const normalizeMetadataTags = (tags) => {
  if (Array.isArray(tags)) {
    return tags.map((item) => String(item || '').trim()).filter(Boolean)
  }

  return String(tags || '')
    .split(/[,\n，、]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

const fillPromptMetadata = async ({ force = false } = {}) => {
  const cleanPrompt = prompt.value.trim()
  if (!cleanPrompt) return

  const shouldFillTitle = force || !title.value.trim()
  const shouldFillTags = force || !tagsInput.value.trim()
  if (!shouldFillTitle && !shouldFillTags) return

  analyzingPrompt.value = true
  try {
    const response = await fetch('/ai/prompt-metadata', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: cleanPrompt,
        mediaType: creationMode.value,
      }),
    })

    const result = await parseJsonResponse(response)
    if (!response.ok || !result.success) {
      throw new Error(result.message || '提示词解析失败')
    }

    const metadata = result.data || {}
    if (shouldFillTitle && metadata.title) {
      title.value = String(metadata.title).trim().slice(0, 80)
    }

    const tags = normalizeMetadataTags(metadata.tags).slice(0, 6)
    if (shouldFillTags && tags.length) {
      tagsInput.value = tags.join(', ')
    }
  } catch (error) {
    console.warn('Prompt metadata fill failed:', error)
    if (shouldFillTitle && !title.value.trim()) {
      title.value = cleanPrompt.slice(0, 24)
    }
  } finally {
    analyzingPrompt.value = false
  }
}

const handleGenerate = async () => {
  if (!prompt.value.trim()) {
    ElMessage.warning('请先输入提示词')
    return
  }

  await fillPromptMetadata({ force: false })

  if (!title.value.trim()) {
    title.value = prompt.value.trim().slice(0, 24)
  }

  if (creationMode.value === 'image') {
    await generateImages()
    return
  }

  await generateVideo()
}

const generateImages = async () => {
  generatingImage.value = true
  resultImages.value = []
  resultVideo.value = ''

  try {
    let response

    if (referenceImage.value) {
      response = await fetch('/ai/generate-from-image', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          imageUrl: referenceImage.value,
          prompt: prompt.value.trim(),
          size: imageOptions.size,
        }),
      })
    } else {
      response = await fetch(`/ai/make/${encodeURIComponent(prompt.value.trim())}`, {
        credentials: 'include',
      })
    }

    const result = await parseJsonResponse(response)
    if (!response.ok || !result.success) {
      throw new Error(result.message || result.error || '图片生成失败')
    }

    const images = Array.isArray(result.images) && result.images.length
      ? result.images
      : result.imageUrl
        ? [result.imageUrl]
        : []

    if (!images.length) {
      throw new Error('服务端没有返回图片结果')
    }

    resultImages.value = images.slice(0, imageOptions.count)
    ElMessage.success(referenceImage.value ? '图生图完成' : '图片生成完成')
  } catch (error) {
    console.error(error)
    ElMessage.error(error.message || '图片生成失败')
  } finally {
    generatingImage.value = false
  }
}

const generateVideo = async () => {
  generatingVideo.value = true
  resultImages.value = []
  resultVideo.value = ''
  videoTaskId.value = ''
  videoId.value = ''
  videoProgress.value = 10
  videoStatusText.value = '正在提交视频任务'
  supplierStatusText.value = ''
  supplierProgressText.value = ''
  videoErrorText.value = ''

  try {
    const response = await fetch('/ai/generate-video', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: prompt.value.trim(),
        size: videoOptions.size,
        duration: videoOptions.duration,
        imageUrl: referenceImage.value || '',
      }),
    })

    const result = await parseJsonResponse(response)
    if (!response.ok || !result.success) {
      throw new Error(result.message || result.error || '视频生成失败')
    }

    videoTaskId.value = result.taskId
    videoId.value = result.videoId || ''
    syncVideoTaskState(result, { fallbackStatus: 'submitted' })
    videoStatusText.value = result.message || formatVideoStatus(String(result.status || 'submitted'))

    if (result.videoUrl || result.done) {
      ElMessage.success('视频生成完成')
      generatingVideo.value = false
      return
    }

    await pollVideoTask(result.taskId, result.videoId)
  } catch (error) {
    console.error(error)
    ElMessage.error(error.message || '视频生成失败')
    generatingVideo.value = false
  }
}

const pollVideoTask = async (taskId, currentVideoId = '') => {
  stopVideoPolling()

  await new Promise((resolve, reject) => {
    let attempts = 0
    let queryErrors = 0

    const runPoll = async () => {
      attempts += 1

      try {
        const query = new URLSearchParams()
        const queryVideoId = String(videoId.value || currentVideoId || '').trim()
        if (queryVideoId) {
          query.set('videoId', queryVideoId)
        }

        const requestUrl = `/ai/generate-video/${encodeURIComponent(taskId)}${query.toString() ? `?${query.toString()}` : ''}`
        const response = await fetch(requestUrl, {
          credentials: 'include',
        })
        const result = await parseJsonResponse(response)

        if (!response.ok || !result.success) {
          throw new Error(result.message || result.error || '视频任务查询失败')
        }

        queryErrors = 0
        syncVideoTaskState(result, { fallbackStatus: 'processing', attempts })

        if (result.videoUrl || result.done) {
          stopVideoPolling()
          generatingVideo.value = false
          ElMessage.success('视频生成完成')
          resolve()
          return
        }

        const status = String(result.status || '').toLowerCase()
        if (['failed', 'error', 'cancelled', 'canceled'].includes(status)) {
          throw new Error(result.errorMessage || result.error || '视频任务失败')
        }

        if (attempts >= VIDEO_MAX_POLL_ATTEMPTS) {
          throw new Error('视频生成超时，请稍后重试')
        }

        activeVideoPoll = window.setTimeout(runPoll, VIDEO_POLL_INTERVAL_MS)
      } catch (error) {
        queryErrors += 1
        if (queryErrors < VIDEO_MAX_QUERY_ERRORS && attempts < VIDEO_MAX_POLL_ATTEMPTS) {
          videoStatusText.value = '视频服务繁忙，正在继续等待'
          videoProgress.value = Math.min(97, Math.max(videoProgress.value || 0, 15))
          supplierStatusText.value = supplierStatusText.value || 'query_error'
          supplierProgressText.value = supplierProgressText.value || 'unknown'
          activeVideoPoll = window.setTimeout(runPoll, VIDEO_POLL_INTERVAL_MS)
          return
        }

        stopVideoPolling()
        generatingVideo.value = false
        videoErrorText.value = error.message || '视频生成失败'
        reject(error)
      }
    }

    activeVideoPoll = window.setTimeout(runPoll, 0)
  }).catch((error) => {
    ElMessage.error(error.message || '视频生成失败')
  })
}

const stopVideoPolling = () => {
  if (activeVideoPoll) {
    window.clearTimeout(activeVideoPoll)
    activeVideoPoll = null
  }
}

const syncVideoTaskState = (result = {}, options = {}) => {
  const normalizedStatus = String(result.status || options.fallbackStatus || '').toLowerCase()
  const providerStatus = String(result.providerStatus || result.status || options.fallbackStatus || '').trim()
  const providerProgress = result.providerProgress
  const progressValue = Number(result.progress)

  if (result.taskId) {
    videoTaskId.value = String(result.taskId)
  }

  if (result.videoId) {
    videoId.value = String(result.videoId)
  }

  videoStatusText.value = formatVideoStatus(normalizedStatus)
  supplierStatusText.value = providerStatus || ''
  supplierProgressText.value = formatSupplierProgress(providerProgress)
  videoErrorText.value = result.errorMessage || ''

  if (result.videoUrl) {
    resultVideo.value = result.videoUrl
  }

  if (result.done || result.videoUrl) {
    videoProgress.value = 100
    videoStatusText.value = '视频生成完成'
    return
  }

  if (normalizedStatus.includes('succeed') || normalizedStatus.includes('complete')) {
    videoProgress.value = Math.max(videoProgress.value || 0, 99)
    videoStatusText.value = '供应商已完成，等待视频链接回传'
    return
  }

  if (Number.isFinite(progressValue) && progressValue > 0) {
    videoProgress.value = Math.max(videoProgress.value || 0, Math.min(99, progressValue))
    return
  }

  const attempts = Number(options.attempts || 0)
  const fallbackProgress = normalizedStatus.includes('queue')
    ? 8 + Math.min(20, attempts * 2)
    : normalizedStatus.includes('submit')
      ? 12 + Math.min(18, attempts * 2)
      : 24 + Math.min(70, Math.floor(attempts * 1.8))

  videoProgress.value = Math.max(videoProgress.value || 0, Math.min(97, fallbackProgress))
}

const formatSupplierProgress = (value) => {
  if (value == null || value === '') return ''

  const numericValue = Number(value)
  if (Number.isFinite(numericValue)) {
    return `${Math.max(0, Math.min(100, Math.round(numericValue)))}%`
  }

  return String(value)
}

const formatVideoStatus = (status) => {
  if (status.includes('queue')) return '任务排队中'
  if (status.includes('process') || status.includes('running')) return '视频渲染中'
  if (status.includes('submit')) return '任务已提交'
  if (status.includes('succeed') || status.includes('complete')) return '视频生成完成'
  return '视频任务处理中'
}

const parseTags = () => {
  return tagsInput.value
    .split(/[,\n，]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

const saveCurrentWork = async ({ imageUrl = '', videoUrl = '', mediaType }) => {
  if (!title.value.trim()) {
    ElMessage.warning('请先填写作品标题')
    return
  }

  try {
    const response = await fetch('/ai/save', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: title.value.trim(),
        description: prompt.value.trim(),
        prompt: prompt.value.trim(),
        tags: parseTags(),
        mediaType,
        imageUrl,
        videoUrl,
        createTime: new Date().toISOString(),
      }),
    })

    const result = await parseJsonResponse(response)
    if (!response.ok || !(result.success || result.code === 200)) {
      throw new Error(result.message || '保存作品失败')
    }

    ElMessage.success('作品已保存到我的作品')
  } catch (error) {
    console.error(error)
    ElMessage.error(error.message || '保存作品失败')
  }
}

const downloadRemoteFile = async (url, fileName) => {
  try {
    const proxyUrl = `/ai/download-media?url=${encodeURIComponent(url)}&fileName=${encodeURIComponent(fileName)}`
    const response = await fetch(proxyUrl, {
      credentials: 'include',
    })
    if (!response.ok) {
      throw new Error('资源下载失败')
    }

    const blob = await response.blob()
    const objectUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(objectUrl)
    ElMessage.success('下载已开始')
  } catch (error) {
    console.error(error)
    ElMessage.error(error.message || '下载失败')
  }
}

const copyVideoLink = async () => {
  if (!resultVideo.value) {
    ElMessage.warning('当前没有可复制的视频链接')
    return
  }

  try {
    await navigator.clipboard.writeText(resultVideo.value)
    ElMessage.success('视频链接已复制')
  } catch (error) {
    console.error(error)
    ElMessage.error('复制失败，请手动复制')
  }
}
</script>

<style lang="scss" scoped>
.create-page {
  min-height: 100vh;
  padding: 24px;
  color: var(--text-primary);
}

.hero-panel,
.workspace {
  max-width: 1380px;
  margin: 0 auto;
}

.hero-panel {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  align-items: flex-end;
  margin-bottom: 24px;
  padding: 28px 32px;
  border-radius: var(--radius-xl);
  background: var(--bg-card);
  backdrop-filter: blur(18px);
  border: 1px solid var(--border-color);

  h1 {
    margin: 6px 0 10px;
    font-size: clamp(2rem, 4vw, 3.4rem);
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
  letter-spacing: 0.22em;
  text-transform: uppercase;
}

.hero-copy {
  max-width: 700px;
  margin: 0;
  color: var(--text-secondary);
  font-size: 1rem;
}

.hero-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.workspace {
  display: grid;
  grid-template-columns: minmax(360px, 460px) minmax(0, 1fr);
  gap: 24px;
}

.panel-card {
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  background: var(--bg-card);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--text-primary);
}

:deep(.el-card__header) {
  border-bottom: 1px solid var(--border-color);
}

.form-block + .form-block {
  margin-top: 22px;
}

.field-label {
  display: inline-block;
  font-weight: 600;
  margin-bottom: 10px;
  color: var(--text-primary);
}

.field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 10px;
}

.field-row.stack {
  display: block;
}

.field-tip {
  color: var(--text-muted);
  font-size: 0.9rem;
}

.upload-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.upload-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 128px;
  padding: 12px 18px;
  border-radius: 999px;
  background: var(--accent-primary);
  color: #fff;
  cursor: pointer;
  font-size: 0.9rem;
  transition: all 0.2s ease;

  &:hover {
    background: #6D28D9;
    box-shadow: 0 4px 15px rgba(124, 58, 237, 0.4);
  }
}

.file-input {
  display: none;
}

.reference-preview {
  margin-top: 14px;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--bg-secondary);

  img {
    display: block;
    width: 100%;
    height: 220px;
    object-fit: cover;
  }
}

.suggestions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.suggestion-chip {
  padding: 10px 14px;
  border: 1px solid var(--border-color);
  border-radius: 999px;
  background: var(--bg-card-hover);
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s ease;
  font-size: 0.85rem;

  &:hover {
    border-color: var(--accent-primary);
    background: rgba(124, 58, 237, 0.1);
    color: var(--accent-secondary);
  }
}

.advanced-toggle {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font: inherit;
  cursor: pointer;

  .rotated {
    transform: rotate(180deg);
  }
}

.advanced-body {
  margin-top: 16px;
}

.action-row {
  margin-top: 28px;
}

.primary-btn,
.soft-btn {
  border-radius: 999px;
  padding-inline: 20px;
}

.primary-btn {
  width: 100%;
  border: none;
  background: linear-gradient(90deg, #7C3AED, #A78BFA);
  color: #fff;

  &:hover {
    background: linear-gradient(90deg, #6D28D9, #8B5CF6);
    box-shadow: 0 4px 15px rgba(124, 58, 237, 0.4);
  }

  &.small {
    width: auto;
  }
}

.soft-btn {
  border: 1px solid var(--border-color);
  background: var(--bg-card-hover);
  color: var(--text-primary);

  &:hover {
    background: rgba(124, 58, 237, 0.1);
    border-color: var(--accent-primary);
  }
}

.result-card {
  min-height: 720px;
}

.loading-area,
.empty-state {
  min-height: 620px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.image-skeleton {
  width: 100%;
  height: 280px;
  border-radius: var(--radius-xl);
  background: linear-gradient(120deg, rgba(124, 58, 237, 0.1), rgba(167, 139, 250, 0.05), rgba(124, 58, 237, 0.1));
}

.image-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 18px;
}

.image-card,
.video-result {
  overflow: hidden;
  border-radius: var(--radius-xl);
  background: var(--bg-card);
  border: 1px solid var(--border-color);
}

.result-image,
.video-result video {
  display: block;
  width: 100%;
  aspect-ratio: 1 / 1;
  object-fit: cover;
}

.video-result video {
  aspect-ratio: 16 / 9;
  background: #111;
}

.result-actions {
  display: flex;
  gap: 12px;
  padding: 16px;

  &.single {
    flex-wrap: wrap;
  }
}

.video-loading {
  flex-direction: column;
  gap: 16px;
}

.video-meta {
  width: min(100%, 520px);
  display: grid;
  gap: 8px;
  padding: 14px 16px;
  border-radius: 16px;
  background: rgba(15, 23, 42, 0.06);
  border: 1px solid rgba(148, 163, 184, 0.2);
  color: var(--text-secondary);
  font-size: 0.9rem;
}

.video-error {
  width: min(100%, 520px);
  margin: 0;
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.24);
  color: #b91c1c;
  font-size: 0.9rem;
  line-height: 1.5;
}

.video-icon {
  font-size: 42px;
  color: var(--accent-secondary);
  animation: pulse 1.2s ease-in-out infinite;
}

@keyframes pulse {
  0%,
  100% {
    transform: scale(1);
    opacity: 0.7;
  }
  50% {
    transform: scale(1.08);
    opacity: 1;
  }
}

:deep(.el-textarea__inner) {
  background: var(--bg-secondary) !important;
  border-color: var(--border-color) !important;
  color: var(--text-primary) !important;
}

:deep(.el-input__wrapper) {
  background: var(--bg-secondary) !important;
  box-shadow: 0 0 0 1px var(--border-color) !important;
}

:deep(.el-input__inner) {
  color: var(--text-primary) !important;
}

:deep(.el-segmented) {
  --el-segmented-bg-color: var(--bg-secondary);
  --el-segmented-item-selected-color: #fff;
}

:deep(.el-radio-button__inner) {
  background: var(--bg-secondary);
  color: var(--text-secondary);
  border-color: var(--border-color);
}

:deep(.el-radio-button__original-radio:checked + .el-radio-button__inner) {
  background: var(--accent-primary);
  color: #fff;
  border-color: var(--accent-primary);
}

:deep(.el-slider__runway) {
  background: var(--bg-secondary);
}

:deep(.el-slider__bar) {
  background: var(--accent-primary);
}

:deep(.el-progress-bar__outer) {
  background: var(--bg-secondary);
}

:deep(.el-progress-bar__inner) {
  background: var(--accent-gradient);
}

@media (max-width: 1100px) {
  .workspace {
    grid-template-columns: 1fr;
  }

  .result-card {
    min-height: auto;
  }

  .loading-area,
  .empty-state {
    min-height: 360px;
  }
}

@media (max-width: 720px) {
  .create-page {
    padding: 16px;
  }

  .hero-panel {
    display: block;
    padding: 24px;
  }

  .hero-actions {
    margin-top: 18px;
  }

  .field-row {
    display: block;
  }

  .upload-row,
  .result-actions {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
