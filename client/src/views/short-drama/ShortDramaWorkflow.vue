<template>
  <main class="studio-page" v-loading="loading">
    <section class="studio-hero glass-card">
      <div class="hero-copy">
        <p class="hero-kicker">Toonflow Studio</p>
        <h2>{{ project?.title || 'AI 短剧工作台' }}</h2>
        <p class="hero-subtitle">
          把项目设定、原文、阶段稿、资产、分镜和视频生产集中在一个工作台里，按 Toonflow 的制作路径同步推进前后端能力。
        </p>
      </div>
      <div class="hero-actions">
        <el-button @click="$router.push(`/short-drama/projects/${projectId}/edit`)">项目表单</el-button>
        <el-button :loading="savingProject" type="primary" @click="saveProjectSettings">保存项目</el-button>
        <el-button
          type="success"
          :loading="runningPipeline"
          :disabled="Boolean(generatingStage) || !pendingStages.length"
          @click="runPendingStages"
        >
          一键补齐流程
        </el-button>
        <el-button @click="$router.push(`/short-drama/projects/${projectId}/editor`)">剪辑台</el-button>
        <el-button @click="$router.push(`/short-drama/projects/${projectId}/results`)">结果页</el-button>
      </div>
    </section>

    <section class="hero-metrics">
      <article class="metric-card glass-card">
        <span>完成阶段</span>
        <strong>{{ completedStageCount }}/{{ workflowStages.length }}</strong>
        <small>{{ pendingStages.length ? `待生成 ${pendingStages.length} 个阶段` : '全部阶段已完成' }}</small>
      </article>
      <article class="metric-card glass-card">
        <span>识别题材</span>
        <strong>{{ detectedStoryPack?.label || '待识别' }}</strong>
        <small>{{ detectedStoryPack?.summary || '完成任一阶段后将同步显示题材画像。' }}</small>
      </article>
      <article class="metric-card glass-card">
        <span>生产资产</span>
        <strong>{{ assets.length }} / {{ storyboards.length }}</strong>
        <small>资产数 / 分镜数</small>
      </article>
      <article class="metric-card glass-card">
        <span>出片准备</span>
        <strong>{{ readyVideoCount }}</strong>
        <small>具备视频提示词的镜头数量</small>
      </article>
    </section>

    <section class="studio-shell">
      <aside class="studio-sidebar glass-card">
        <div class="sidebar-group">
          <p class="sidebar-title">工作区</p>
          <button
            v-for="pane in studioPanes"
            :key="pane.key"
            class="pane-link"
            :class="{ active: activePane === pane.key }"
            @click="activePane = pane.key"
          >
            <span class="pane-dot" :class="{ done: paneDone(pane.key) }" />
            <span>{{ pane.label }}</span>
          </button>
        </div>
      </aside>

      <section class="studio-main">
        <article v-if="activePane === 'project'" class="editor-card glass-card">
          <div class="editor-head">
            <div>
              <p class="editor-kicker">Project</p>
              <h3>项目总览与原文输入</h3>
            </div>
            <div class="editor-actions">
              <el-button :loading="savingProject" type="primary" @click="saveProjectSettings">保存项目配置</el-button>
            </div>
          </div>

          <div class="project-grid">
            <div class="field field-span-2">
              <label>项目标题</label>
              <el-input v-model="projectForm.title" maxlength="80" placeholder="例如：重生后我成了剧组导演" />
            </div>
            <div class="field">
              <label>来源类型</label>
              <el-select v-model="projectForm.sourceType">
                <el-option label="原创创意" value="original" />
                <el-option label="小说改编" value="novel" />
                <el-option label="漫画改编" value="comic" />
              </el-select>
            </div>
            <div class="field">
              <label>视频画幅</label>
              <el-select v-model="projectForm.videoRatio">
                <el-option label="9:16 竖屏" value="9:16" />
                <el-option label="16:9 横屏" value="16:9" />
                <el-option label="1:1 方形" value="1:1" />
              </el-select>
            </div>
            <div class="field">
              <label>目标集数</label>
              <el-input-number v-model="projectForm.targetEpisodeCount" :min="1" :max="24" controls-position="right" />
            </div>
            <div class="field">
              <label>单集时长</label>
              <el-input-number v-model="projectForm.episodeDuration" :min="15" :max="180" controls-position="right" />
            </div>
            <div class="field field-span-2">
              <label>视觉风格</label>
              <el-input
                v-model="projectForm.style"
                maxlength="160"
                placeholder="例如：都市悬疑，冷色影调，写实镜头语言"
              />
            </div>
            <div class="field field-span-2">
              <label>剧情简介</label>
              <el-input
                v-model="projectForm.synopsis"
                type="textarea"
                :rows="3"
                resize="none"
                maxlength="600"
                show-word-limit
              />
            </div>
            <div class="field field-span-2">
              <label>原文 / 创意输入</label>
              <el-input
                v-model="projectForm.sourceText"
                type="textarea"
                :rows="16"
                resize="vertical"
                maxlength="30000"
                show-word-limit
                placeholder="粘贴小说章节、故事梗概或短剧创意。这里会作为 Toonflow 式的项目原始上下文。"
              />
            </div>
          </div>
        </article>

        <article v-else-if="isTextStage(activePane)" class="editor-card glass-card">
          <div class="editor-head">
            <div>
              <p class="editor-kicker">Stage</p>
              <h3>{{ stageMeta(activePane)?.label }}</h3>
              <p class="editor-note">{{ stageMeta(activePane)?.desc }}</p>
            </div>
            <div class="editor-actions">
              <el-button
                type="primary"
                :loading="generatingStage === activePane"
                :disabled="Boolean(generatingStage)"
                @click="runStage(activePane)"
              >
                AI 生成
              </el-button>
              <el-button
                :loading="savingStage === activePane"
                :disabled="!stageDrafts[activePane]?.trim()"
                @click="saveCurrentStage(activePane)"
              >
                保存稿件
              </el-button>
            </div>
          </div>

          <div class="stage-meta-bar">
            <span>最近更新：{{ outputs[activePane]?.updated_at ? formatDate(outputs[activePane].updated_at) : '未生成' }}</span>
            <span v-if="outputs[activePane]?.meta?.storyPack?.label">题材：{{ outputs[activePane].meta.storyPack.label }}</span>
            <span>{{ stageDrafts[activePane]?.length || 0 }} 字符</span>
          </div>

          <el-input
            v-model="stageDrafts[activePane]"
            type="textarea"
            :rows="28"
            resize="vertical"
            placeholder="生成后可在此直接微调，再保存回系统。"
          />
        </article>

        <article v-else-if="activePane === 'assets'" class="editor-card glass-card">
          <div class="editor-head">
            <div>
              <p class="editor-kicker">Assets</p>
              <h3>资产工作台</h3>
              <p class="editor-note">统一维护角色、场景、道具，作为后续分镜和图像生成的稳定依赖。</p>
            </div>
            <div class="editor-actions">
              <el-button :loading="generatingStage === 'assets'" :disabled="Boolean(generatingStage)" type="primary" @click="runStage('assets')">
                AI 重建资产
              </el-button>
              <el-button :loading="savingAssets" @click="persistAssets">保存资产表</el-button>
              <el-button @click="addAsset">新增资产</el-button>
            </div>
          </div>

          <div class="asset-list">
            <article v-for="(asset, index) in assetDrafts" :key="`asset-${index}`" class="asset-card">
              <div class="asset-card-head">
                <strong>资产 {{ index + 1 }}</strong>
                <el-button text type="danger" @click="removeAsset(index)">删除</el-button>
              </div>
              <div class="asset-grid">
                <div class="field">
                  <label>名称</label>
                  <el-input v-model="asset.name" placeholder="主角、会议室、金属手环" />
                </div>
                <div class="field">
                  <label>类型</label>
                  <el-select v-model="asset.type">
                    <el-option label="角色" value="role" />
                    <el-option label="场景" value="scene" />
                    <el-option label="道具" value="tool" />
                  </el-select>
                </div>
                <div class="field field-span-2">
                  <label>中文描述</label>
                  <el-input v-model="asset.description" type="textarea" :rows="3" resize="none" />
                </div>
                <div class="field field-span-2">
                  <label>英文 Prompt</label>
                  <el-input v-model="asset.prompt" type="textarea" :rows="3" resize="none" />
                </div>
              </div>
            </article>

            <el-empty v-if="!assetDrafts.length" description="暂无资产，先运行资产阶段或手动新增。" />
          </div>
        </article>

        <article v-else-if="activePane === 'storyboard'" class="editor-card glass-card">
          <div class="editor-head">
            <div>
              <p class="editor-kicker">Storyboard</p>
              <h3>分镜工作台</h3>
              <p class="editor-note">镜头作为出片最小生产单元，保持场景、动作、镜头、提示词同步可编辑。</p>
            </div>
            <div class="editor-actions">
              <el-button :loading="generatingStage === 'storyboard'" :disabled="Boolean(generatingStage)" type="primary" @click="runStage('storyboard')">
                AI 重建分镜
              </el-button>
              <el-button :loading="savingStoryboards" @click="persistStoryboards">保存分镜表</el-button>
              <el-button @click="addStoryboard">新增镜头</el-button>
            </div>
          </div>

          <div class="storyboard-list">
            <article
              v-for="(shot, index) in storyboardDrafts"
              :key="`shot-${index}`"
              class="storyboard-card"
              @click="openShotDetail(shot)"
            >
              <div class="storyboard-head">
                <div class="storyboard-title">
                  <strong>第 {{ shot.episode_no }} 集 / 镜头 {{ shot.shot_no }}</strong>
                  <span>{{ shot.camera || '未填写镜头语言' }}</span>
                </div>
                <el-button text type="danger" @click.stop="removeStoryboard(index)">删除</el-button>
              </div>
              <div class="storyboard-grid">
                <div class="field">
                  <label>集数</label>
                  <el-input-number v-model="shot.episode_no" :min="1" :max="999" controls-position="right" />
                </div>
                <div class="field">
                  <label>镜号</label>
                  <el-input-number v-model="shot.shot_no" :min="1" :max="999" controls-position="right" />
                </div>
                <div class="field field-span-2">
                  <label>场景</label>
                  <el-input v-model="shot.scene" />
                </div>
                <div class="field field-span-2">
                  <label>动作</label>
                  <el-input v-model="shot.action" type="textarea" :rows="3" resize="none" />
                </div>
                <div class="field field-span-2">
                  <label>对白</label>
                  <el-input v-model="shot.dialogue" type="textarea" :rows="2" resize="none" />
                </div>
                <div class="field field-span-2">
                  <label>镜头语言</label>
                  <el-input v-model="shot.camera" />
                </div>
                <div class="field field-span-2">
                  <label>图像 Prompt</label>
                  <el-input v-model="shot.image_prompt" type="textarea" :rows="3" resize="none" />
                </div>
                <div class="field field-span-2">
                  <label>视频 Prompt</label>
                  <el-input v-model="shot.video_prompt" type="textarea" :rows="3" resize="none" />
                </div>
              </div>
            </article>

            <el-empty v-if="!storyboardDrafts.length" description="暂无分镜，先运行分镜阶段或手动新增。" />
          </div>
        </article>

        <article v-else-if="activePane === 'production'" class="editor-card glass-card">
          <div class="editor-head">
            <div>
              <p class="editor-kicker">Production</p>
              <h3>出片工作台</h3>
              <p class="editor-note">选择具备视频提示词的分镜，直接提交生成、轮询状态、保存到本地和二次剪辑。</p>
            </div>
            <div class="editor-actions">
              <el-button @click="selectAllStoryboards">全选可出片镜头</el-button>
              <el-button @click="selectedStoryboardIds = []">清空选择</el-button>
              <el-button
                type="primary"
                :loading="generatingVideos"
                :disabled="!selectedStoryboardIds.length"
                @click="runVideoGeneration"
              >
                提交视频任务
              </el-button>
            </div>
          </div>

          <div class="production-summary">
            <div class="production-pill">
              <span>可出片镜头</span>
              <strong>{{ readyVideoCount }}</strong>
            </div>
            <div class="production-pill">
              <span>已生成视频</span>
              <strong>{{ finishedVideoCount }}</strong>
            </div>
            <div class="production-pill">
              <span>当前选择</span>
              <strong>{{ selectedStoryboardIds.length }}</strong>
            </div>
          </div>

          <div class="production-grid">
            <article
              v-for="shot in storyboards"
              :key="shot.id"
              class="production-card"
              :class="{ disabled: !shot.video_prompt, ready: shot.video_url }"
              @click="openShotDetail(shot)"
            >
              <div class="production-card-head">
                <el-checkbox
                  v-model="selectedStoryboardIds"
                  :label="shot.id"
                  :disabled="!shot.video_prompt || generatingVideos"
                  @click.stop
                />
                <div class="production-card-title">
                  <strong>第 {{ shot.episode_no }} 集 / 镜头 {{ shot.shot_no }}</strong>
                  <span>{{ videoStateLabel(shot.video_url) }}</span>
                </div>
              </div>
              <p>{{ shot.action || shot.scene || '未填写镜头说明' }}</p>
            </article>
          </div>

          <el-empty v-if="!storyboards.length" description="暂无分镜，请先生成或保存分镜表。" />
        </article>
      </section>
    </section>

    <el-dialog
      v-model="shotDetailVisible"
      width="920px"
      class="shot-detail-dialog"
      :title="selectedShot ? `第 ${selectedShot.episode_no} 集 / 镜头 ${selectedShot.shot_no}` : '镜头详情'"
    >
      <div v-if="selectedShot" class="shot-detail">
        <section class="shot-meta-grid">
          <div>
            <span>场景</span>
            <p>{{ selectedShot.scene || '未填写' }}</p>
          </div>
          <div>
            <span>镜头</span>
            <p>{{ selectedShot.camera || '未填写' }}</p>
          </div>
          <div>
            <span>动作</span>
            <p>{{ selectedShot.action || '未填写' }}</p>
          </div>
          <div>
            <span>对白</span>
            <p>{{ selectedShot.dialogue || '无对白' }}</p>
          </div>
        </section>

        <section class="prompt-panel">
          <span>视频 Prompt</span>
          <p>{{ selectedShot.video_prompt || '该镜头还没有视频提示词。' }}</p>
        </section>

        <section class="video-preview-panel">
          <video
            v-if="isPlayableVideo(selectedShot.video_url)"
            :src="selectedShot.video_url"
            controls
            playsinline
          />
          <div v-else class="video-placeholder">
            <strong>{{ selectedShot.video_url ? '视频任务尚未转成本地可预览文件' : '该镜头还没有视频' }}</strong>
            <p>{{ selectedShot.video_url || '请先为该镜头生成视频。' }}</p>
          </div>

          <div v-if="regeneratingVideo || videoTaskStatusText" class="video-task-monitor">
            <div class="video-task-monitor-head">
              <span>{{ videoTaskStatusText || '等待视频任务状态' }}</span>
              <span>{{ videoTaskProgress }}%</span>
            </div>
            <el-progress :percentage="videoTaskProgress" :stroke-width="8" />
          </div>

          <div class="video-tool-row">
            <el-tag size="small" :type="videoStateType(selectedShot.video_url)">
              {{ videoStateLabel(selectedShot.video_url) }}
            </el-tag>
            <el-button
              :disabled="!selectedShot.video_url || isPlayableVideo(selectedShot.video_url)"
              :loading="refreshingVideo"
              @click="refreshSelectedVideoStatus"
            >
              刷新状态
            </el-button>
            <el-button
              :disabled="!selectedShot.video_prompt"
              :loading="regeneratingVideo"
              @click="regenerateSelectedVideoWithMonitor"
            >
              重新生成
            </el-button>
            <el-button
              type="primary"
              :disabled="!selectedShot.video_url"
              :loading="savingVideo"
              @click="saveSelectedVideo"
            >
              保存到本地
            </el-button>
            <el-button :disabled="!isPlayableVideo(selectedShot.video_url)" @click="downloadSelectedVideo">
              下载视频
            </el-button>
          </div>
        </section>

        <section class="edit-panel">
          <h4>AI + ffmpeg 二次剪辑</h4>
          <el-input
            v-model="editInstruction"
            type="textarea"
            :rows="3"
            maxlength="300"
            show-word-limit
            placeholder="例如：裁掉前 1 秒，保留 4 秒，字幕写“命运开始反转”，音量降低到一半。"
          />
          <div class="video-tool-row">
            <el-button
              type="primary"
              :disabled="!selectedShot.video_url || !editInstruction.trim()"
              :loading="editingVideo"
              @click="editSelectedVideo"
            >
              执行剪辑
            </el-button>
            <span v-if="lastEditPlan" class="edit-plan-text">已应用：{{ formatEditPlan(lastEditPlan) }}</span>
          </div>
        </section>
      </div>
    </el-dialog>
  </main>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  editableTextStages,
  editStoryboardVideo,
  emptyShortDramaForm,
  formatDate,
  generateStage,
  generateVideos,
  getCompletedStageKeys,
  getDetectedStoryPack,
  getPendingStages,
  getWorkflow,
  refreshStoryboardVideoStatus,
  regenerateStoryboardVideo,
  saveAssets,
  saveProject,
  saveStageOutput,
  saveStoryboardVideo,
  saveStoryboards,
  workflowStages,
} from './api'

const route = useRoute()
const projectId = route.params.projectId

const loading = ref(false)
const savingProject = ref(false)
const runningPipeline = ref(false)
const generatingStage = ref('')
const savingStage = ref('')
const savingAssets = ref(false)
const savingStoryboards = ref(false)
const generatingVideos = ref(false)

const project = ref(null)
const outputs = ref({})
const assets = ref([])
const storyboards = ref([])
const projectForm = reactive(emptyShortDramaForm())
const stageDrafts = reactive({})
const assetDrafts = ref([])
const storyboardDrafts = ref([])

const activePane = ref('project')
const selectedStoryboardIds = ref([])

const shotDetailVisible = ref(false)
const selectedShot = ref(null)
const savingVideo = ref(false)
const refreshingVideo = ref(false)
const regeneratingVideo = ref(false)
const editingVideo = ref(false)
const editInstruction = ref('')
const lastEditPlan = ref(null)
const videoTaskStatusText = ref('')
const videoTaskProgress = ref(0)

const VIDEO_POLL_INTERVAL_MS = 6000
const VIDEO_MAX_POLL_ATTEMPTS = 150
const VIDEO_MAX_QUERY_ERRORS = 5
let activeVideoPoll = null

const studioPanes = computed(() => [
  { key: 'project', label: '项目总览' },
  ...workflowStages.map((stage) => ({ key: stage.key, label: stage.label })),
  { key: 'production', label: '出片工作台' },
])

const completedStageCount = computed(() => getCompletedStageKeys(outputs.value).length)
const pendingStages = computed(() => getPendingStages(outputs.value))
const detectedStoryPack = computed(() => getDetectedStoryPack(outputs.value))
const readyVideoCount = computed(() => storyboards.value.filter((shot) => shot.video_prompt).length)
const finishedVideoCount = computed(() => storyboards.value.filter((shot) => isPlayableVideo(shot.video_url)).length)

onMounted(loadWorkflow)
onUnmounted(stopVideoPolling)

function isTextStage(stage) {
  return editableTextStages.includes(stage)
}

function stageMeta(stage) {
  return workflowStages.find((item) => item.key === stage)
}

function paneDone(key) {
  if (key === 'project') return Boolean(projectForm.title && projectForm.sourceText)
  if (key === 'assets') return assets.value.length > 0
  if (key === 'storyboard') return storyboards.value.length > 0
  if (key === 'production') return finishedVideoCount.value > 0
  return Boolean(outputs.value[key]?.content)
}

function cloneAssets(list = []) {
  return list.map((item) => ({
    name: item.name || '',
    type: item.type || 'role',
    description: item.description || '',
    prompt: item.prompt || '',
  }))
}

function cloneStoryboards(list = []) {
  return list.map((item) => ({
    id: item.id,
    episode_no: Number(item.episode_no || 1),
    shot_no: Number(item.shot_no || 1),
    scene: item.scene || '',
    action: item.action || '',
    dialogue: item.dialogue || '',
    camera: item.camera || '',
    image_prompt: item.image_prompt || '',
    video_prompt: item.video_prompt || '',
    image_url: item.image_url || '',
    video_url: item.video_url || '',
  }))
}

function syncDraftsFromOutputs() {
  for (const stage of editableTextStages) {
    stageDrafts[stage] = outputs.value[stage]?.content || ''
  }
}

function refreshAutoSelection() {
  selectedStoryboardIds.value = storyboards.value
    .filter((shot) => shot.video_prompt)
    .map((shot) => shot.id)
}

function applyWorkflowData(data) {
  project.value = data.project
  Object.assign(projectForm, {
    title: data.project?.title || '',
    sourceType: data.project?.source_type || 'original',
    synopsis: data.project?.synopsis || '',
    style: data.project?.style || '',
    targetEpisodeCount: data.project?.target_episode_count || 3,
    episodeDuration: data.project?.episode_duration || 60,
    videoRatio: data.project?.video_ratio || '9:16',
    sourceText: data.chapters?.[0]?.content || '',
  })
  outputs.value = data.outputs || {}
  assets.value = data.assets || []
  storyboards.value = data.storyboards || []
  assetDrafts.value = cloneAssets(assets.value)
  storyboardDrafts.value = cloneStoryboards(storyboards.value)
  syncDraftsFromOutputs()
  refreshAutoSelection()
}

async function loadWorkflow(showError = true) {
  loading.value = true
  try {
    const data = await getWorkflow(projectId)
    applyWorkflowData(data)
  } catch (error) {
    if (showError) {
      ElMessage.error(error.message || '获取短剧工作台失败')
    }
  } finally {
    loading.value = false
  }
}

async function saveProjectSettings() {
  savingProject.value = true
  try {
    await saveProject(projectForm, projectId)
    await loadWorkflow(false)
    ElMessage.success('项目配置已保存')
  } catch (error) {
    ElMessage.error(error.message || '保存项目配置失败')
  } finally {
    savingProject.value = false
  }
}

async function runStage(stage) {
  generatingStage.value = stage
  try {
    const result = await generateStage(projectId, stage)
    if (!outputs.value[stage]) outputs.value[stage] = {}
    outputs.value = {
      ...outputs.value,
      [stage]: {
        ...outputs.value[stage],
        content: result.data?.content || '',
        meta: result.data?.meta || outputs.value[stage]?.meta || {},
        updated_at: new Date().toISOString(),
      },
    }

    if (isTextStage(stage)) {
      stageDrafts[stage] = result.data?.content || ''
    }

    if (result.data?.assets) {
      assets.value = result.data.assets
      assetDrafts.value = cloneAssets(assets.value)
    }

    if (result.data?.storyboards) {
      storyboards.value = result.data.storyboards
      storyboardDrafts.value = cloneStoryboards(storyboards.value)
      refreshAutoSelection()
    }

    await loadWorkflow(false)
    ElMessage.success(`${stageMeta(stage)?.label || '阶段'}生成完成`)
  } catch (error) {
    ElMessage.error(error.message || '阶段生成失败')
  } finally {
    generatingStage.value = ''
  }
}

async function runPendingStages() {
  if (!pendingStages.value.length) {
    ElMessage.success('当前工作流已全部完成')
    return
  }

  runningPipeline.value = true
  try {
    for (const stage of pendingStages.value) {
      await runStage(stage.key)
    }
    ElMessage.success('未完成阶段已顺序执行完成')
  } finally {
    runningPipeline.value = false
  }
}

async function saveCurrentStage(stage) {
  savingStage.value = stage
  try {
    const result = await saveStageOutput(projectId, stage, stageDrafts[stage] || '')
    outputs.value = {
      ...outputs.value,
      [stage]: result.data?.output || outputs.value[stage],
    }
    ElMessage.success('阶段稿件已保存')
  } catch (error) {
    ElMessage.error(error.message || '保存阶段稿件失败')
  } finally {
    savingStage.value = ''
  }
}

function addAsset() {
  assetDrafts.value.push({
    name: '',
    type: 'role',
    description: '',
    prompt: '',
  })
}

function removeAsset(index) {
  assetDrafts.value.splice(index, 1)
}

async function persistAssets() {
  savingAssets.value = true
  try {
    const result = await saveAssets(projectId, assetDrafts.value)
    assets.value = result.data?.assets || []
    assetDrafts.value = cloneAssets(assets.value)
    outputs.value = {
      ...outputs.value,
      assets: result.data?.output || outputs.value.assets,
    }
    ElMessage.success('资产表已保存')
  } catch (error) {
    ElMessage.error(error.message || '保存资产表失败')
  } finally {
    savingAssets.value = false
  }
}

function addStoryboard() {
  storyboardDrafts.value.push({
    episode_no: 1,
    shot_no: storyboardDrafts.value.length + 1,
    scene: '',
    action: '',
    dialogue: '',
    camera: '',
    image_prompt: '',
    video_prompt: '',
    image_url: '',
    video_url: '',
  })
}

function removeStoryboard(index) {
  storyboardDrafts.value.splice(index, 1)
}

async function persistStoryboards() {
  savingStoryboards.value = true
  try {
    const result = await saveStoryboards(projectId, storyboardDrafts.value)
    storyboards.value = result.data?.storyboards || []
    storyboardDrafts.value = cloneStoryboards(storyboards.value)
    outputs.value = {
      ...outputs.value,
      storyboard: result.data?.output || outputs.value.storyboard,
    }
    refreshAutoSelection()
    ElMessage.success('分镜表已保存')
  } catch (error) {
    ElMessage.error(error.message || '保存分镜表失败')
  } finally {
    savingStoryboards.value = false
  }
}

function selectAllStoryboards() {
  selectedStoryboardIds.value = storyboards.value.filter((shot) => shot.video_prompt).map((shot) => shot.id)
}

function updateStoryboards(nextStoryboards) {
  if (nextStoryboards?.length) {
    storyboards.value = nextStoryboards
    storyboardDrafts.value = cloneStoryboards(nextStoryboards)
  }
  if (selectedShot.value) {
    selectedShot.value = storyboards.value.find((shot) => shot.id === selectedShot.value.id) || selectedShot.value
  }
}

function openShotDetail(shot) {
  selectedShot.value = shot
  shotDetailVisible.value = true
  editInstruction.value = ''
  lastEditPlan.value = null
}

function isPlayableVideo(url) {
  return /^\/uploads\//i.test(String(url || '')) || /\.mp4(\?|$)/i.test(String(url || ''))
}

function isTaskVideo(url) {
  return /^(task|video)[_-]/i.test(String(url || ''))
}

function videoStateType(url) {
  if (!url) return 'info'
  if (/^\/uploads\//i.test(String(url))) return 'success'
  if (isPlayableVideo(url)) return 'warning'
  if (isTaskVideo(url)) return 'info'
  return 'warning'
}

function videoStateLabel(url) {
  if (!url) return '未生成视频'
  if (/^\/uploads\//i.test(String(url))) return '本地视频'
  if (isPlayableVideo(url)) return '远程视频'
  if (isTaskVideo(url)) return '视频任务'
  return '未知状态'
}

async function runVideoGeneration() {
  if (selectedStoryboardIds.value.length > 12) {
    ElMessage.warning('一次最多提交 12 个分镜')
    return
  }

  generatingVideos.value = true
  try {
    const result = await generateVideos(projectId, selectedStoryboardIds.value)
    updateStoryboards(result.data?.storyboards)
    refreshAutoSelection()

    const failedItems = (result.data?.results || []).filter((item) => !item.success)
    if (failedItems.length) {
      const firstReason = failedItems[0]?.message ? `：${failedItems[0].message}` : ''
      ElMessage.warning(`视频任务已提交，${failedItems.length} 个分镜提交失败${firstReason}`)
    } else {
      ElMessage.success('视频生成任务已提交')
    }
  } catch (error) {
    ElMessage.error(error.message || '视频生成任务提交失败')
  } finally {
    generatingVideos.value = false
  }
}

async function refreshSelectedVideoStatus() {
  if (!selectedShot.value?.id) return

  refreshingVideo.value = true
  try {
    const result = await refreshStoryboardVideoStatus(projectId, selectedShot.value.id)
    updateStoryboards(result.data?.storyboards)
    if (result.data?.videoUrl) {
      ElMessage.success('视频已生成，可以保存到本地')
    } else {
      ElMessage.info(`视频任务状态：${result.data?.status || '处理中'}`)
    }
  } catch (error) {
    ElMessage.error(error.message || '刷新视频状态失败')
  } finally {
    refreshingVideo.value = false
  }
}

function stopVideoPolling() {
  if (activeVideoPoll) {
    window.clearInterval(activeVideoPoll)
    activeVideoPoll = null
  }
}

function formatSupplierVideoStatus(status) {
  const value = String(status || '').toLowerCase()
  if (value.includes('queue') || value.includes('pending')) return '任务排队中'
  if (value.includes('process') || value.includes('running') || value.includes('generat')) return '视频生成中'
  if (value.includes('submit')) return '任务已提交'
  if (value.includes('succeed') || value.includes('success') || value.includes('complete') || value.includes('done')) return '视频生成完成'
  if (value.includes('fail') || value.includes('error')) return '视频生成失败'
  return status ? `供应商状态：${status}` : '视频任务处理中'
}

function resolveVideoTaskProgress(status, supplierProgress, attempts) {
  const value = String(status || '').toLowerCase()
  const remoteProgress = Number(supplierProgress)
  if (Number.isFinite(remoteProgress) && remoteProgress > 0) {
    return Math.min(99, Math.max(1, Math.round(remoteProgress)))
  }
  if (value.includes('queue') || value.includes('pending') || value.includes('submit')) {
    return Math.min(20, 10 + Math.floor(attempts / 6))
  }
  if (value.includes('process') || value.includes('running') || value.includes('generat')) {
    return Math.min(90, 25 + Math.floor(attempts * 0.5))
  }
  return Math.min(40, 15 + Math.floor(attempts / 4))
}

async function pollSelectedVideoTask() {
  if (!selectedShot.value?.id) return

  stopVideoPolling()
  regeneratingVideo.value = true
  videoTaskProgress.value = Math.max(videoTaskProgress.value, 10)

  await new Promise((resolve, reject) => {
    let attempts = 0
    let queryErrors = 0

    activeVideoPoll = window.setInterval(async () => {
      attempts += 1

      try {
        const result = await refreshStoryboardVideoStatus(projectId, selectedShot.value.id)
        updateStoryboards(result.data?.storyboards)

        queryErrors = 0
        const status = result.data?.status || ''
        videoTaskStatusText.value = formatSupplierVideoStatus(status)
        videoTaskProgress.value = resolveVideoTaskProgress(status, result.data?.progress, attempts)

        if (result.data?.videoUrl) {
          videoTaskProgress.value = 100
          videoTaskStatusText.value = '视频生成完成，可以保存到本地'
          stopVideoPolling()
          regeneratingVideo.value = false
          ElMessage.success('视频生成完成')
          resolve()
          return
        }

        const normalizedStatus = String(status).toLowerCase()
        const supplierProgress = Number(result.data?.progress || 0)
        if (
          supplierProgress >= 100 &&
          ['completed', 'complete', 'succeeded', 'success', 'done'].some((item) => normalizedStatus.includes(item))
        ) {
          videoTaskProgress.value = 100
          videoTaskStatusText.value = '供应商显示已完成，但没有返回可预览的视频地址，请重新生成视频'
          stopVideoPolling()
          regeneratingVideo.value = false
          reject(new Error('供应商已完成任务，但未返回可预览的视频地址'))
          return
        }

        if (['failed', 'error', 'cancelled', 'canceled'].some((item) => normalizedStatus.includes(item))) {
          throw new Error('供应商视频任务失败，请重新提交')
        }

        if (attempts >= VIDEO_MAX_POLL_ATTEMPTS) {
          throw new Error('视频生成超时，请重新提交该镜头')
        }
      } catch (error) {
        queryErrors += 1
        if (queryErrors < VIDEO_MAX_QUERY_ERRORS && attempts < VIDEO_MAX_POLL_ATTEMPTS) {
          videoTaskStatusText.value = '供应商视频服务繁忙，正在继续等待'
          videoTaskProgress.value = Math.min(95, videoTaskProgress.value || 20)
          return
        }

        stopVideoPolling()
        regeneratingVideo.value = false
        reject(error)
      }
    }, VIDEO_POLL_INTERVAL_MS)
  }).catch((error) => {
    ElMessage.error(error.message || '视频生成失败')
  })
}

async function regenerateSelectedVideoWithMonitor() {
  if (!selectedShot.value?.id) return

  try {
    await ElMessageBox.confirm(
      '将使用当前镜头的视频提示词重新提交任务，并持续跟踪供应商状态。是否继续？',
      '重新生成视频',
      {
        confirmButtonText: '重新提交',
        cancelButtonText: '取消',
        type: 'warning',
      }
    )
  } catch {
    return
  }

  regeneratingVideo.value = true
  stopVideoPolling()
  videoTaskStatusText.value = '正在重新提交视频任务'
  videoTaskProgress.value = 10

  try {
    const result = await regenerateStoryboardVideo(projectId, selectedShot.value.id)
    updateStoryboards(result.data?.storyboards)
    videoTaskStatusText.value = result.data?.videoUrl ? '视频生成完成，可以保存到本地' : '视频任务已提交，正在跟踪生成流程'
    videoTaskProgress.value = result.data?.videoUrl ? 100 : 15
    ElMessage.success(result.message || '视频任务已重新提交')

    if (!result.data?.videoUrl) {
      await pollSelectedVideoTask()
    }
  } catch (error) {
    stopVideoPolling()
    ElMessage.error(error.message || '重新生成视频失败')
  } finally {
    if (!activeVideoPoll) {
      regeneratingVideo.value = false
    }
  }
}

async function saveSelectedVideo() {
  if (!selectedShot.value?.id) return

  savingVideo.value = true
  try {
    const result = await saveStoryboardVideo(projectId, selectedShot.value.id)
    updateStoryboards(result.data?.storyboards)
    ElMessage.success(result.message || '视频已保存到本地')
  } catch (error) {
    ElMessage.error(error.message || '保存视频失败')
  } finally {
    savingVideo.value = false
  }
}

async function editSelectedVideo() {
  if (!selectedShot.value?.id || !editInstruction.value.trim()) return

  editingVideo.value = true
  try {
    const result = await editStoryboardVideo(projectId, selectedShot.value.id, editInstruction.value.trim())
    updateStoryboards(result.data?.storyboards)
    lastEditPlan.value = result.data?.editPlan || null
    ElMessage.success(result.message || '视频剪辑完成')
  } catch (error) {
    ElMessage.error(error.message || '视频剪辑失败')
  } finally {
    editingVideo.value = false
  }
}

async function downloadSelectedVideo() {
  if (!selectedShot.value?.video_url) return

  try {
    const response = await fetch(selectedShot.value.video_url, { credentials: 'include' })
    if (!response.ok) throw new Error('下载视频失败')
    const blob = await response.blob()
    const objectUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = `short-drama-${projectId}-shot-${selectedShot.value.id}.mp4`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(objectUrl)
    ElMessage.success('下载已开始')
  } catch (error) {
    ElMessage.error(error.message || '下载视频失败')
  }
}

function formatEditPlan(plan) {
  if (!plan) return ''
  const parts = [
    plan.start ? `从 ${plan.start}s 开始` : '',
    plan.duration ? `保留 ${plan.duration}s` : '',
    plan.speed && plan.speed !== 1 ? `${plan.speed}x` : '',
    plan.mute ? '静音' : '',
    plan.volume !== 1 ? `音量 ${plan.volume}` : '',
    plan.crop && plan.crop !== 'none' ? `裁切 ${plan.crop}` : '',
    plan.caption ? `字幕“${plan.caption}”` : '',
  ].filter(Boolean)
  return parts.join('，') || '基础转码'
}
</script>

<style lang="scss" scoped>
.studio-page {
  max-width: 1420px;
  margin: 0 auto;
  padding: 24px;
  display: grid;
  gap: 18px;
}

.studio-hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  padding: 24px 28px;
  background:
    radial-gradient(circle at top right, rgba(236, 72, 153, 0.16), transparent 28%),
    radial-gradient(circle at top left, rgba(6, 182, 212, 0.12), transparent 24%),
    var(--glass-bg);
}

.hero-copy {
  max-width: 760px;
}

.hero-kicker,
.editor-kicker {
  margin: 0 0 8px;
  color: var(--accent-secondary);
  font-size: 0.76rem;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  font-weight: 700;
}

.studio-hero h2,
.editor-head h3 {
  margin: 0;
  font-size: clamp(1.5rem, 2vw, 2.2rem);
  line-height: 1.1;
}

.hero-subtitle,
.editor-note {
  margin: 10px 0 0;
  color: var(--text-secondary);
  line-height: 1.65;
}

.hero-actions,
.editor-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.hero-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.metric-card {
  padding: 18px;
  display: grid;
  gap: 6px;
  min-width: 0;
}

.metric-card span,
.sidebar-title,
.field label,
.shot-meta-grid span,
.prompt-panel span {
  color: var(--text-muted);
  font-size: 0.76rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  font-weight: 600;
}

.metric-card strong,
.production-pill strong {
  font-size: 1.35rem;
  color: var(--text-primary);
}

.metric-card small {
  color: var(--text-secondary);
  line-height: 1.5;
}

.studio-shell {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}

.studio-sidebar {
  position: sticky;
  top: 18px;
  padding: 16px;
}

.sidebar-group {
  display: grid;
  gap: 8px;
}

.sidebar-title {
  margin-bottom: 4px;
}

.pane-link {
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-secondary);
  text-align: left;
  cursor: pointer;
  transition: all var(--duration-fast) var(--ease-out);

  &:hover,
  &.active {
    color: var(--text-primary);
    background: rgba(255, 255, 255, 0.04);
    border-color: rgba(255, 255, 255, 0.08);
  }

  &.active {
    box-shadow: inset 0 0 0 1px rgba(124, 58, 237, 0.25);
  }
}

.pane-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--text-dim);
  flex-shrink: 0;

  &.done {
    background: var(--success);
    box-shadow: 0 0 8px rgba(16, 185, 129, 0.45);
  }
}

.studio-main {
  min-width: 0;
}

.editor-card {
  padding: 24px;
  display: grid;
  gap: 20px;
}

.editor-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
}

.project-grid,
.asset-grid,
.storyboard-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.field {
  display: grid;
  gap: 8px;
}

.field-span-2 {
  grid-column: 1 / -1;
}

.stage-meta-bar,
.production-summary,
.video-tool-row,
.video-task-monitor-head {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.stage-meta-bar {
  color: var(--text-secondary);
  font-size: 0.84rem;
}

.asset-list,
.storyboard-list,
.production-grid {
  display: grid;
  gap: 14px;
}

.asset-card,
.storyboard-card,
.production-card,
.production-pill,
.prompt-panel,
.video-task-monitor,
.shot-meta-grid div,
.video-placeholder {
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-secondary);
}

.asset-card,
.storyboard-card {
  padding: 16px;
}

.asset-card-head,
.storyboard-head,
.production-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.storyboard-card {
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-out), transform var(--duration-fast) var(--ease-out);

  &:hover {
    border-color: var(--border-hover);
    transform: translateY(-1px);
  }
}

.storyboard-title,
.production-card-title {
  display: grid;
  gap: 4px;
}

.storyboard-title span,
.production-card-title span {
  color: var(--text-secondary);
  font-size: 0.84rem;
}

.production-summary {
  gap: 14px;
}

.production-pill {
  padding: 12px 14px;
  display: grid;
  gap: 4px;
  min-width: 140px;
}

.production-pill span {
  color: var(--text-secondary);
  font-size: 0.8rem;
}

.production-grid {
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
}

.production-card {
  padding: 14px;
  cursor: pointer;
  transition: all var(--duration-fast) var(--ease-out);

  &:hover {
    border-color: var(--border-hover);
    background: var(--bg-card-hover);
  }

  &.disabled {
    opacity: 0.68;
  }

  &.ready {
    border-color: rgba(16, 185, 129, 0.2);
  }

  p {
    margin: 0;
    color: var(--text-secondary);
    line-height: 1.55;
  }
}

.shot-detail {
  display: grid;
  gap: 16px;
}

.shot-meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;

  div {
    padding: 14px;
  }

  p {
    margin: 8px 0 0;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }
}

.prompt-panel {
  padding: 14px;

  p {
    margin: 8px 0 0;
    color: var(--text-primary);
    white-space: pre-wrap;
    line-height: 1.6;
  }
}

.video-preview-panel,
.edit-panel {
  display: grid;
  gap: 12px;
}

.video-preview-panel video,
.video-placeholder {
  width: 100%;
  min-height: 280px;
  max-height: 520px;
  background: #0f172a;
}

.video-preview-panel video {
  display: block;
}

.video-placeholder {
  display: grid;
  place-items: center;
  align-content: center;
  padding: 22px;
  text-align: center;
  color: #fff;

  p {
    margin: 8px 0 0;
    color: rgba(255, 255, 255, 0.72);
    overflow-wrap: anywhere;
  }
}

.video-task-monitor {
  padding: 12px;
}

.video-task-monitor-head {
  color: var(--text-secondary);
  font-size: 0.84rem;
  justify-content: space-between;
}

.edit-panel h4 {
  margin: 0;
  font-size: 1rem;
}

.edit-plan-text {
  color: var(--text-secondary);
  font-size: 0.84rem;
}

:deep(.shot-detail-dialog .el-dialog__body) {
  padding-top: 8px;
}

@media (max-width: 1180px) {
  .hero-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .studio-shell {
    grid-template-columns: 1fr;
  }

  .studio-sidebar {
    position: static;
  }

  .sidebar-group {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .studio-page {
    padding: 16px;
  }

  .studio-hero,
  .editor-head {
    flex-direction: column;
  }

  .hero-actions,
  .editor-actions {
    justify-content: flex-start;
  }

  .project-grid,
  .asset-grid,
  .storyboard-grid,
  .shot-meta-grid,
  .hero-metrics {
    grid-template-columns: 1fr;
  }

  .sidebar-group {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .video-preview-panel video,
  .video-placeholder {
    min-height: 220px;
  }
}
</style>
