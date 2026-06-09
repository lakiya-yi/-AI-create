<template>
  <main class="editor-workbench" v-loading="loading">
    <section class="editor-topbar">
      <div>
        <p class="kicker">Video Editor</p>
        <h2>{{ project?.title || 'AI 短剧剪辑台' }}</h2>
      </div>
      <div class="topbar-actions">
        <el-button @click="$router.push(`/short-drama/projects/${projectId}/workflow`)">工作流</el-button>
        <el-button @click="$router.push(`/short-drama/projects/${projectId}/results`)">结果页</el-button>
        <el-button :loading="loading" @click="loadProject">刷新</el-button>
        <el-button type="primary" :loading="exporting" :disabled="!timeline.length" @click="exportTimeline">
          导出视频
        </el-button>
      </div>
    </section>

    <section class="workspace-grid">
      <aside class="asset-panel glass-card">
        <div class="panel-head">
          <div>
            <h3>剪辑素材</h3>
            <span>{{ usableShots.length }} 个视频分镜</span>
          </div>
          <el-button size="small" :disabled="!usableShots.length" @click="addAllShots">全加入</el-button>
        </div>

        <div class="asset-tabs">
          <button
            v-for="tab in assetTabs"
            :key="tab.value"
            :class="{ active: activeAssetTab === tab.value }"
            @click="activeAssetTab = tab.value"
          >
            {{ tab.label }}
          </button>
        </div>

        <div class="asset-list">
          <article
            v-for="shot in filteredShots"
            :key="shot.id"
            class="asset-item"
            :class="{ selected: selectedClip?.storyboardId === shot.id }"
            draggable="true"
            @dragstart="handleSourceDragStart($event, shot)"
            @dblclick="addClip(shot)"
          >
            <div class="asset-thumb">
              <video v-if="isPlayableVideo(shot.video_url)" :src="shot.video_url" muted preload="metadata" />
              <div v-else class="asset-placeholder">TASK</div>
            </div>
            <div class="asset-copy">
              <strong>第 {{ shot.episode_no }} 集 / 镜头 {{ shot.shot_no }}</strong>
              <p>{{ shot.action || shot.scene || '未填写动作说明' }}</p>
              <span>{{ videoStateLabel(shot.video_url) }}</span>
            </div>
          </article>

          <el-empty v-if="!filteredShots.length" description="暂无可剪辑视频分镜" />
        </div>
      </aside>

      <section class="preview-panel glass-card">
        <div class="preview-stage" :class="ratioClass">
          <video
            v-if="playbackUrl"
            ref="previewVideoRef"
            :key="playbackUrl"
            :src="playbackUrl"
            controls
            playsinline
            preload="metadata"
          />
          <div v-else class="empty-preview">
            <strong>等待时间线素材</strong>
            <span>将工作流生成的视频分镜拖入下方主轨道</span>
          </div>
        </div>

        <div class="transport-row">
          <el-button circle @click="selectPreviousClip">
            <el-icon><ArrowLeft /></el-icon>
          </el-button>
          <el-button circle type="primary" @click="selectNextClip">
            <el-icon><ArrowRight /></el-icon>
          </el-button>
          <el-button class="quick-play-btn" type="primary" :disabled="!playbackUrl" @click="playEditedVideo">
            <el-icon><VideoPlay /></el-icon>
            <span>一键播放</span>
          </el-button>
          <div class="time-readout">
            <span>{{ formattedTimelineDuration }}</span>
            <small>{{ timeline.length }} 段</small>
          </div>
          <div class="zoom-control">
            <span>-</span>
            <el-slider v-model="timelineZoom" :min="70" :max="140" :show-tooltip="false" />
            <span>+</span>
          </div>
        </div>
      </section>

      <aside class="inspector-panel glass-card">
        <div class="panel-head">
          <div>
            <h3>属性面板</h3>
            <span>{{ selectedClip ? selectedClipTitle : '未选择片段' }}</span>
          </div>
        </div>

        <div v-if="selectedClip" class="inspector-form">
          <label>
            <span>开始</span>
            <el-input-number v-model="selectedClip.start" :min="0" :max="3600" :step="0.5" controls-position="right" />
          </label>
          <label>
            <span>时长</span>
            <el-input-number v-model="selectedClip.duration" :min="1" :max="600" :step="0.5" controls-position="right" />
          </label>
          <label>
            <span>速度</span>
            <el-input-number v-model="selectedClip.speed" :min="0.25" :max="4" :step="0.25" controls-position="right" />
          </label>
          <label>
            <span>音量</span>
            <el-slider v-model="selectedClip.volume" :min="0" :max="3" :step="0.1" />
          </label>
          <label>
            <span>裁切</span>
            <el-select v-model="selectedClip.crop">
              <el-option label="不裁切" value="none" />
              <el-option label="9:16" value="9:16" />
              <el-option label="16:9" value="16:9" />
              <el-option label="1:1" value="1:1" />
            </el-select>
          </label>
          <label>
            <span>字幕</span>
            <el-input v-model="selectedClip.caption" maxlength="80" placeholder="片段字幕" />
          </label>
          <el-checkbox v-model="selectedClip.mute">静音</el-checkbox>

          <div class="inspector-actions">
            <el-button @click="duplicateSelectedClip">复制</el-button>
            <el-button type="danger" plain @click="removeSelectedClip">删除</el-button>
          </div>
        </div>

        <div v-else class="empty-inspector">
          <p>选择时间线片段后可调整起止、速度、裁切、字幕和音量。</p>
        </div>

        <div class="export-box">
          <label>
            <span>作品标题</span>
            <el-input v-model="exportForm.title" maxlength="80" placeholder="导出到我的作品的标题" />
          </label>
          <label>
            <span>作品说明</span>
            <el-input v-model="exportForm.description" type="textarea" :rows="3" maxlength="300" resize="none" />
          </label>
          <el-checkbox v-model="exportForm.isPublic">公开到作品广场</el-checkbox>
          <el-button class="export-btn" type="primary" :loading="exporting" :disabled="!timeline.length" @click="exportTimeline">
            导出并保存
          </el-button>
          <el-button v-if="exportedVideoUrl" @click="router.push('/my-works')">查看我的作品</el-button>
        </div>
      </aside>
    </section>

    <section
      class="timeline-panel glass-card"
      :class="{ over: timelineDragOver }"
      @dragover.prevent="timelineDragOver = true"
      @dragleave="timelineDragOver = false"
      @drop="handleTimelineDrop"
    >
      <div class="timeline-toolbar">
        <div class="track-label">
          <strong>主轨道</strong>
          <span>{{ timeline.length ? '拖拽调整顺序' : '等待素材' }}</span>
        </div>
        <div class="timeline-actions">
          <el-button size="small" :disabled="!timeline.length" @click="selectFirstClip">定位首段</el-button>
          <el-button size="small" :disabled="!timeline.length" @click="clearTimeline">清空</el-button>
        </div>
      </div>

      <div class="ruler">
        <span v-for="tick in rulerTicks" :key="tick">{{ tick }}</span>
      </div>

      <div class="track-lane">
        <article
          v-for="(clip, index) in timeline"
          :key="clip.clipId"
          class="timeline-clip"
          :class="{ active: clip.clipId === selectedClipId }"
          :style="{ width: `${Math.max(110, clip.duration * timelineZoom)}px` }"
          draggable="true"
          @click="selectClip(clip.clipId)"
          @dragstart="handleTimelineDragStart($event, clip, index)"
          @dragover.prevent
          @drop.stop="handleClipDrop($event, index)"
        >
          <div class="clip-thumb">
            <video v-if="clip.videoUrl && isPlayableVideo(clip.videoUrl)" :src="clip.videoUrl" muted preload="metadata" />
          </div>
          <strong>{{ clipTitle(clip) }}</strong>
          <span>{{ clip.duration }}s · {{ clip.speed }}x</span>
        </article>

        <div v-if="!timeline.length" class="drop-empty">
          <strong>拖入分镜视频开始剪辑</strong>
          <span>导出后会自动保存到我的作品</span>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowLeft, ArrowRight, VideoPlay } from '@element-plus/icons-vue'
import { exportEditorTimeline, getProject } from './api'

const route = useRoute()
const router = useRouter()
const projectId = route.params.projectId

const project = ref(null)
const storyboards = ref([])
const timeline = ref([])
const selectedClipId = ref('')
const loading = ref(false)
const exporting = ref(false)
const timelineDragOver = ref(false)
const timelineZoom = ref(82)
const activeAssetTab = ref('all')
const exportedVideoUrl = ref('')
const draggedTimelineIndex = ref(-1)
const previewVideoRef = ref(null)

const exportForm = reactive({
  title: '',
  description: '',
  isPublic: false,
})

const assetTabs = [
  { label: '全部', value: 'all' },
  { label: '本地', value: 'local' },
  { label: '远程', value: 'remote' },
]

const usableShots = computed(() => storyboards.value.filter((shot) => String(shot.video_url || '').trim()))
const filteredShots = computed(() => {
  if (activeAssetTab.value === 'local') return usableShots.value.filter((shot) => isPlayableVideo(shot.video_url))
  if (activeAssetTab.value === 'remote') return usableShots.value.filter((shot) => !isPlayableVideo(shot.video_url))
  return usableShots.value
})

const selectedClip = computed(() => timeline.value.find((clip) => clip.clipId === selectedClipId.value) || null)
const previewUrl = computed(() => selectedClip.value?.videoUrl || timeline.value[0]?.videoUrl || '')
const playbackUrl = computed(() => exportedVideoUrl.value || previewUrl.value)
const selectedClipTitle = computed(() => (selectedClip.value ? clipTitle(selectedClip.value) : ''))
const ratioClass = computed(() => `ratio-${String(project.value?.video_ratio || '9:16').replace(':', '-')}`)
const totalDuration = computed(() => timeline.value.reduce((total, clip) => total + Number(clip.duration || 0), 0))
const formattedTimelineDuration = computed(() => formatDuration(totalDuration.value))
const rulerTicks = computed(() => {
  const seconds = Math.max(15, Math.ceil(totalDuration.value || 15))
  return Array.from({ length: Math.min(8, Math.ceil(seconds / 2) + 1) }, (_, index) => `${index * 2}s`)
})

onMounted(loadProject)

async function loadProject() {
  loading.value = true
  try {
    const data = await getProject(projectId)
    project.value = data.project
    storyboards.value = data.storyboards || []
    exportForm.title = exportForm.title || `${data.project?.title || 'AI短剧'} 剪辑版`
    exportForm.description = exportForm.description || data.project?.synopsis || ''
  } catch (error) {
    ElMessage.error(error.message || '获取短剧项目失败')
  } finally {
    loading.value = false
  }
}

function isPlayableVideo(value = '') {
  return /^\/uploads\//i.test(String(value || '')) || /^https?:\/\//i.test(String(value || ''))
}

function videoStateLabel(value = '') {
  const text = String(value || '').trim()
  if (!text) return '未生成'
  if (/^\/uploads\//i.test(text)) return '本地视频'
  if (/^https?:\/\//i.test(text)) return '远程视频'
  return '任务视频'
}

function createClip(shot) {
  return {
    clipId: `${shot.id}-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    storyboardId: shot.id,
    episodeNo: shot.episode_no,
    shotNo: shot.shot_no,
    action: shot.action || shot.scene || '',
    videoUrl: shot.video_url || '',
    start: 0,
    duration: 6,
    speed: 1,
    volume: 1,
    mute: false,
    crop: 'none',
    caption: '',
  }
}

function addClip(shot) {
  if (!shot?.video_url) {
    ElMessage.warning('该分镜还没有视频')
    return
  }
  const clip = createClip(shot)
  timeline.value.push(clip)
  selectedClipId.value = clip.clipId
}

function addAllShots() {
  usableShots.value.forEach(addClip)
}

function handleSourceDragStart(event, shot) {
  event.dataTransfer.effectAllowed = 'copy'
  event.dataTransfer.setData('application/x-short-drama-shot', JSON.stringify({ id: shot.id }))
}

function handleTimelineDragStart(event, clip, index) {
  draggedTimelineIndex.value = index
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('application/x-short-drama-clip', JSON.stringify({ clipId: clip.clipId, index }))
}

function handleTimelineDrop(event) {
  timelineDragOver.value = false
  const shotPayload = event.dataTransfer.getData('application/x-short-drama-shot')
  if (shotPayload) {
    const { id } = JSON.parse(shotPayload)
    const shot = storyboards.value.find((item) => Number(item.id) === Number(id))
    addClip(shot)
  }
}

function handleClipDrop(event, targetIndex) {
  const clipPayload = event.dataTransfer.getData('application/x-short-drama-clip')
  if (!clipPayload) return

  const { index } = JSON.parse(clipPayload)
  if (index === targetIndex || index < 0) return
  const next = [...timeline.value]
  const [clip] = next.splice(index, 1)
  next.splice(targetIndex, 0, clip)
  timeline.value = next
  draggedTimelineIndex.value = -1
}

function selectClip(clipId) {
  selectedClipId.value = clipId
}

function selectFirstClip() {
  if (timeline.value[0]) selectedClipId.value = timeline.value[0].clipId
}

function selectPreviousClip() {
  if (!timeline.value.length) return
  const index = Math.max(0, timeline.value.findIndex((clip) => clip.clipId === selectedClipId.value))
  selectedClipId.value = timeline.value[Math.max(0, index - 1)].clipId
}

function selectNextClip() {
  if (!timeline.value.length) return
  const index = timeline.value.findIndex((clip) => clip.clipId === selectedClipId.value)
  selectedClipId.value = timeline.value[Math.min(timeline.value.length - 1, index + 1)].clipId
}

function duplicateSelectedClip() {
  if (!selectedClip.value) return
  const copy = {
    ...selectedClip.value,
    clipId: `${selectedClip.value.storyboardId}-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
  }
  const index = timeline.value.findIndex((clip) => clip.clipId === selectedClipId.value)
  timeline.value.splice(index + 1, 0, copy)
  selectedClipId.value = copy.clipId
}

function removeSelectedClip() {
  const index = timeline.value.findIndex((clip) => clip.clipId === selectedClipId.value)
  if (index < 0) return
  timeline.value.splice(index, 1)
  selectedClipId.value = timeline.value[Math.min(index, timeline.value.length - 1)]?.clipId || ''
}

async function clearTimeline() {
  if (!timeline.value.length) return
  await ElMessageBox.confirm('确认清空当前剪辑台时间线？', '清空时间线', { type: 'warning' })
  timeline.value = []
  selectedClipId.value = ''
}

function clipTitle(clip) {
  return `第 ${clip.episodeNo} 集 / 镜头 ${clip.shotNo}`
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0))
  const minutes = Math.floor(total / 60)
  const remain = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(remain).padStart(2, '0')}`
}

async function playEditedVideo() {
  if (!playbackUrl.value) {
    ElMessage.warning('当前没有可播放的视频')
    return
  }

  await nextTick()
  const video = previewVideoRef.value
  if (!video) return

  try {
    video.currentTime = 0
    await video.play()
  } catch (error) {
    ElMessage.warning('浏览器阻止了自动播放，请手动点击视频播放')
  }
}

function buildTimelinePayload() {
  return timeline.value.map((clip) => ({
    clipId: clip.clipId,
    storyboardId: clip.storyboardId,
    start: clip.start,
    duration: clip.duration,
    speed: clip.speed,
    mute: clip.mute,
    volume: clip.volume,
    crop: clip.crop,
    caption: clip.caption,
  }))
}

async function exportTimeline() {
  if (!timeline.value.length) {
    ElMessage.warning('请先把分镜视频拖入剪辑台')
    return
  }

  exporting.value = true
  try {
    const result = await exportEditorTimeline(projectId, {
      title: exportForm.title,
      description: exportForm.description,
      isPublic: exportForm.isPublic,
      tags: ['AI短剧', '剪辑台', project.value?.title].filter(Boolean),
      timeline: buildTimelinePayload(),
    })
    exportedVideoUrl.value = result.data?.videoUrl || ''
    ElMessage.success(result.message || '剪辑成片已保存到我的作品')
  } catch (error) {
    ElMessage.error(error.message || '导出视频失败')
  } finally {
    exporting.value = false
  }
}
</script>

<style lang="scss" scoped>
.editor-workbench {
  display: grid;
  gap: 16px;
  max-width: 1600px;
  margin: 0 auto;
}

.editor-topbar,
.workspace-grid,
.timeline-panel {
  min-width: 0;
}

.editor-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;

  h2 {
    margin: 2px 0 0;
    font-size: 1.35rem;
    line-height: 1.25;
  }
}

.kicker {
  margin: 0;
  color: var(--accent-secondary);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.topbar-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.workspace-grid {
  display: grid;
  grid-template-columns: 300px minmax(360px, 1fr) 320px;
  gap: 14px;
  align-items: stretch;
}

.asset-panel,
.preview-panel,
.inspector-panel,
.timeline-panel {
  padding: 14px;
  border-radius: var(--radius-sm);
}

.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;

  h3 {
    margin: 0;
    font-size: 0.98rem;
  }

  span {
    display: block;
    margin-top: 2px;
    color: var(--text-muted);
    font-size: 0.78rem;
  }
}

.asset-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  margin-bottom: 12px;

  button {
    min-height: 34px;
    border: 1px solid var(--border-color);
    border-radius: var(--radius-xs);
    background: var(--bg-secondary);
    color: var(--text-secondary);
    cursor: pointer;
  }

  .active {
    border-color: var(--border-accent);
    color: var(--accent-light);
    background: var(--accent-gradient-subtle);
  }
}

.asset-list {
  display: grid;
  gap: 10px;
  max-height: 560px;
  overflow: auto;
  padding-right: 4px;
}

.asset-item {
  display: grid;
  grid-template-columns: 82px minmax(0, 1fr);
  gap: 10px;
  padding: 9px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: var(--bg-secondary);
  cursor: grab;
  transition: border-color var(--duration-fast), background var(--duration-fast);

  &:hover,
  &.selected {
    border-color: var(--border-accent);
    background: var(--bg-card-hover);
  }
}

.asset-thumb,
.clip-thumb {
  overflow: hidden;
  border-radius: var(--radius-xs);
  background: #050508;

  video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
}

.asset-thumb {
  height: 58px;
}

.asset-placeholder {
  display: grid;
  place-items: center;
  height: 100%;
  color: var(--text-muted);
  font-size: 0.72rem;
  font-weight: 700;
}

.asset-copy {
  min-width: 0;

  strong,
  p,
  span {
    display: block;
  }

  strong {
    font-size: 0.82rem;
  }

  p {
    margin: 3px 0;
    color: var(--text-secondary);
    font-size: 0.78rem;
    line-height: 1.35;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  span {
    color: var(--accent-secondary);
    font-size: 0.72rem;
  }
}

.preview-panel {
  display: grid;
  grid-template-rows: minmax(360px, 1fr) auto;
  gap: 12px;
}

.preview-stage {
  display: grid;
  place-items: center;
  min-height: 420px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: #020204;
  overflow: hidden;

  video {
    width: 100%;
    height: 100%;
    max-height: 620px;
    object-fit: contain;
    display: block;
  }
}

.ratio-9-16 video {
  max-width: 46%;
}

.ratio-1-1 video {
  max-width: 72%;
}

.empty-preview,
.drop-empty,
.empty-inspector {
  display: grid;
  place-items: center;
  gap: 6px;
  min-height: 140px;
  color: var(--text-secondary);
  text-align: center;

  strong {
    color: var(--text-primary);
  }

  span,
  p {
    margin: 0;
    font-size: 0.86rem;
  }
}

.transport-row {
  display: grid;
  grid-template-columns: 44px 44px minmax(128px, auto) minmax(120px, auto) minmax(160px, 1fr);
  gap: 10px;
  align-items: center;
}

.quick-play-btn {
  min-height: 44px;
  padding: 0 16px;

  .el-icon {
    margin-right: 6px;
  }
}

.time-readout {
  display: grid;
  padding: 8px 12px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xs);
  background: var(--bg-secondary);

  span {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  small {
    color: var(--text-muted);
  }
}

.zoom-control {
  display: grid;
  grid-template-columns: 16px 1fr 16px;
  gap: 8px;
  align-items: center;
  color: var(--text-muted);
}

.inspector-panel {
  display: grid;
  align-content: start;
  gap: 14px;
}

.inspector-form,
.export-box {
  display: grid;
  gap: 12px;

  label {
    display: grid;
    gap: 6px;

    > span {
      color: var(--text-muted);
      font-size: 0.78rem;
    }
  }
}

.inspector-actions,
.timeline-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.export-box {
  padding-top: 14px;
  border-top: 1px solid var(--border-color);
}

.export-btn {
  width: 100%;
}

.timeline-panel {
  display: grid;
  gap: 10px;

  &.over {
    border-color: var(--border-accent);
  }
}

.timeline-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.track-label {
  display: grid;

  span {
    color: var(--text-muted);
    font-size: 0.78rem;
  }
}

.ruler {
  display: grid;
  grid-template-columns: repeat(8, minmax(60px, 1fr));
  gap: 8px;
  overflow: hidden;
  color: var(--text-dim);
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
}

.track-lane {
  display: flex;
  gap: 10px;
  min-height: 126px;
  overflow-x: auto;
  padding: 10px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: rgba(2, 2, 6, 0.38);
}

.timeline-clip {
  display: grid;
  grid-template-rows: 58px auto auto;
  flex: 0 0 auto;
  gap: 6px;
  min-width: 110px;
  padding: 8px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: #15151d;
  cursor: grab;

  &.active {
    border-color: var(--accent-secondary);
    box-shadow: 0 0 0 1px rgba(167, 139, 250, 0.24);
  }

  strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.8rem;
  }

  span {
    color: var(--text-muted);
    font-size: 0.72rem;
  }
}

.clip-thumb {
  height: 58px;
}

@media (max-width: 1180px) {
  .workspace-grid {
    grid-template-columns: 1fr;
  }

  .asset-list {
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    max-height: none;
  }

  .preview-panel {
    grid-template-rows: auto auto;
  }
}

@media (max-width: 720px) {
  .editor-topbar,
  .timeline-toolbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .topbar-actions {
    justify-content: flex-start;
  }

  .transport-row {
    grid-template-columns: 44px 44px 1fr;

    .zoom-control {
      grid-column: 1 / -1;
    }

    .quick-play-btn {
      grid-column: 1 / -1;
    }
  }
}
</style>
