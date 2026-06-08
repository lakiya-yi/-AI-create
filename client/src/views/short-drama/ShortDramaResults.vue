<template>
  <main class="page-shell" v-loading="loading">
    <section class="section-title">
      <div class="section-title-text">
        <h2>{{ project?.title || '阶段产物' }}</h2>
        <p>当前项目的所有生成结果集中查看，页面之间通过路由跳转。</p>
      </div>
      <div class="title-actions">
        <el-button @click="$router.push(`/short-drama/projects/${projectId}/workflow`)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          返回工作流
        </el-button>
        <el-button @click="$router.push(`/short-drama/projects/${projectId}/edit`)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          编辑项目
        </el-button>
      </div>
    </section>

    <section class="result-layout">
      <nav class="result-nav glass-card">
        <div class="nav-title">目录</div>
        <a v-for="stage in workflowStages" :key="stage.key" :href="`#${stage.key}`">
          <span class="nav-dot" :class="{ 'nav-dot-done': outputs[stage.key] }" />
          {{ stage.label }}
        </a>
        <a href="#assets">
          <span class="nav-dot" :class="{ 'nav-dot-done': assets.length }" />
          资产表
        </a>
        <a href="#storyboards">
          <span class="nav-dot" :class="{ 'nav-dot-done': storyboards.length }" />
          分镜表
        </a>
      </nav>

      <div class="result-stack">
        <article v-for="(stage, index) in workflowStages" :id="stage.key" :key="stage.key" class="result-card glass-card">
          <div class="card-index">{{ String(index + 1).padStart(2, '0') }}</div>
          <div class="card-title">
            <h3>{{ stage.label }}</h3>
            <small>{{ outputs[stage.key]?.updated_at ? formatDate(outputs[stage.key].updated_at) : '未生成' }}</small>
          </div>
          <pre v-if="outputs[stage.key]?.content" class="result-text">{{ outputs[stage.key].content }}</pre>
          <el-empty v-else description="该阶段还没有结果" />
        </article>

        <article id="assets" class="result-card glass-card">
          <div class="card-index"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg></div>
          <div class="card-title">
            <h3>资产表</h3>
            <small>{{ assets.length }} 条</small>
          </div>
          <div v-if="assets.length" class="data-list">
            <div v-for="asset in assets" :key="asset.id" class="data-row">
              <div class="data-row-head">
                <strong>{{ asset.name }}</strong>
                <span class="data-type">{{ asset.type }}</span>
              </div>
              <p>{{ asset.description }}</p>
            </div>
          </div>
          <el-empty v-else description="暂无资产" />
        </article>

        <article id="storyboards" class="result-card glass-card">
          <div class="card-index"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg></div>
          <div class="card-title">
            <h3>分镜表</h3>
            <small>{{ storyboards.length }} 条</small>
          </div>
          <div v-if="storyboards.length" class="data-list">
            <div v-for="shot in storyboards" :key="shot.id" class="data-row">
              <div class="data-row-head">
                <strong>第 {{ shot.episode_no }} 集 / 镜头 {{ shot.shot_no }}</strong>
                <span class="data-type">{{ shot.camera }}</span>
              </div>
              <p>{{ shot.action }}</p>
            </div>
          </div>
          <el-empty v-else description="暂无分镜" />
        </article>
      </div>
    </section>
  </main>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { formatDate, getProject, workflowStages } from './api'

const route = useRoute()
const projectId = route.params.projectId
const project = ref(null)
const outputs = ref({})
const assets = ref([])
const storyboards = ref([])
const loading = ref(false)

onMounted(loadResults)

async function loadResults() {
  loading.value = true
  try {
    const data = await getProject(projectId)
    project.value = data.project
    outputs.value = data.outputs || {}
    assets.value = data.assets || []
    storyboards.value = data.storyboards || []
  } catch (error) {
    ElMessage.error(error.message || '获取阶段产物失败')
  } finally {
    loading.value = false
  }
}
</script>

<style lang="scss" scoped>
.page-shell {
  max-width: 1280px;
  margin: 0 auto;
  min-height: 260px;
}

.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;

  h2 {
    margin: 0 0 4px;
    overflow-wrap: anywhere;
    font-size: 1.3rem;
  }

  p {
    margin: 0;
    color: var(--text-secondary);
    font-size: 0.9rem;
  }

  .el-button svg {
    margin-right: 4px;
    vertical-align: middle;
  }
}

.title-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  flex-shrink: 0;
}

.result-layout {
  display: grid;
  grid-template-columns: 190px minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}

.result-nav {
  position: sticky;
  top: 16px;
  display: grid;
  gap: 2px;
  align-self: start;
  padding: 12px;
  border-radius: var(--radius-lg);

  .nav-title {
    padding: 6px 10px 10px;
    color: var(--text-muted);
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    font-weight: 600;
    border-bottom: 1px solid var(--border-color);
    margin-bottom: 6px;
  }

  a {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border-radius: var(--radius-sm);
    color: var(--text-secondary);
    text-decoration: none;
    font-size: 0.85rem;
    transition: all var(--duration-fast) var(--ease-out);

    &:hover {
      background: var(--bg-card-hover);
      color: var(--accent-secondary);
    }
  }
}

.nav-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--text-dim);
  flex-shrink: 0;
  transition: background var(--duration-fast);

  &.nav-dot-done {
    background: var(--success);
    box-shadow: 0 0 6px rgba(16, 185, 129, 0.4);
  }
}

.result-stack {
  display: grid;
  gap: 16px;
}

.result-card {
  scroll-margin-top: 18px;
  padding: 20px;
  border-radius: var(--radius-lg);
  position: relative;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 3px;
    height: 100%;
    background: var(--accent-gradient);
    opacity: 0.3;
  }
}

.card-index {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-sm);
  background: var(--accent-gradient-subtle);
  color: var(--accent-secondary);
  font-size: 0.8rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  margin-bottom: 12px;

  svg {
    display: block;
  }
}

.card-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;

  h3 {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 600;
  }

  small {
    color: var(--text-muted);
    font-size: 0.8rem;
    flex-shrink: 0;
  }
}

.result-text {
  max-height: 560px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  padding: 16px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: var(--bg-secondary);
  color: var(--text-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.85rem;
  line-height: 1.65;
}

.data-list {
  display: grid;
  gap: 10px;
}

.data-row {
  display: grid;
  gap: 6px;
  padding: 14px 16px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: var(--bg-secondary);
  transition: border-color var(--duration-fast) var(--ease-out);

  &:hover {
    border-color: var(--border-hover);
  }

  p {
    margin: 0;
    color: var(--text-secondary);
    font-size: 0.88rem;
    line-height: 1.5;
  }
}

.data-row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.data-type {
  color: var(--accent-secondary) !important;
  font-size: 0.78rem;
  font-weight: 500;
  background: var(--accent-gradient-subtle);
  padding: 2px 8px;
  border-radius: var(--radius-xs);
}

@media (max-width: 860px) {
  .section-title {
    flex-direction: column;
    align-items: flex-start;
  }

  .result-layout {
    grid-template-columns: 1fr;
  }

  .title-actions {
    margin-top: 8px;
  }

  .result-nav {
    position: static;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin-bottom: 16px;
  }
}
</style>
