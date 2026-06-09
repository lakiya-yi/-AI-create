<template>
  <main class="page-shell">
    <section class="list-toolbar">
      <div class="toolbar-info">
        <h2>短剧项目</h2>
        <p>选择一个项目进入编辑、工作流或结果页面。</p>
      </div>
      <div class="toolbar-actions">
        <el-button :loading="loading" @click="loadProjects">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 11-2.12-9.36L23 10"/></svg>
          刷新
        </el-button>
        <el-button type="primary" @click="$router.push('/short-drama/new')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          新建项目
        </el-button>
      </div>
    </section>

    <section v-loading="loading" class="project-grid">
      <article v-for="project in projects" :key="project.id" class="project-card">
        <div class="card-header">
          <div class="project-title">
            <h3>{{ project.title }}</h3>
            <el-tag
              :type="project.status === 'completed' ? 'success' : project.status === 'running' ? 'warning' : 'info'"
              size="small"
              effect="dark"
            >{{ project.status || 'draft' }}</el-tag>
          </div>
          <p class="card-synopsis">{{ project.synopsis || '暂无简介' }}</p>
        </div>
        <dl class="project-meta">
          <div>
            <dt>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              集数
            </dt>
            <dd>{{ project.target_episode_count }}</dd>
          </div>
          <div>
            <dt>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              单集
            </dt>
            <dd>{{ project.episode_duration }} 秒</dd>
          </div>
          <div>
            <dt>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
              画幅
            </dt>
            <dd>{{ project.video_ratio }}</dd>
          </div>
          <div>
            <dt>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              更新
            </dt>
            <dd>{{ formatDate(project.updated_at) }}</dd>
          </div>
        </dl>
        <div class="card-actions">
          <el-button size="small" @click="$router.push(`/short-drama/projects/${project.id}/edit`)">编辑</el-button>
          <el-button size="small" type="primary" @click="$router.push(`/short-drama/projects/${project.id}/workflow`)">工作流</el-button>
          <el-button size="small" type="success" @click="$router.push(`/short-drama/projects/${project.id}/editor`)">剪辑台</el-button>
          <el-button size="small" @click="$router.push(`/short-drama/projects/${project.id}/results`)">结果</el-button>
        </div>
      </article>

      <el-empty v-if="!projects.length && !loading" description="暂无短剧项目" />
    </section>
  </main>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { formatDate, listProjects } from './api'

const projects = ref([])
const loading = ref(false)

onMounted(loadProjects)

async function loadProjects() {
  loading.value = true
  try {
    projects.value = await listProjects()
  } catch (error) {
    ElMessage.error(error.message || '获取短剧项目失败')
  } finally {
    loading.value = false
  }
}
</script>

<style lang="scss" scoped>
.page-shell {
  max-width: 1280px;
  margin: 0 auto;
}

.list-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;

  h2 {
    margin: 0 0 4px;
    font-size: 1.3rem;
  }

  p {
    margin: 0;
    color: var(--text-secondary);
    font-size: 0.9rem;
  }
}

.toolbar-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  flex-shrink: 0;

  .el-button svg {
    margin-right: 4px;
    vertical-align: middle;
  }
}

.card-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;

  .el-button {
    flex: 1;
  }
}

.project-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 16px;
  min-height: 220px;
}

.project-card {
  display: grid;
  gap: 16px;
  padding: 20px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  transition: all var(--duration-slow) var(--ease-out);
  cursor: pointer;

  &:hover {
    transform: translateY(-4px);
    border-color: var(--border-accent);
    box-shadow: var(--shadow-lg), var(--shadow-glow);
    background: var(--bg-card-hover);
  }
}

.card-header {
  display: grid;
  gap: 10px;
}

.project-title {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;

  h3 {
    margin: 0;
    overflow-wrap: anywhere;
    font-size: 1.08rem;
    font-weight: 600;
    line-height: 1.4;
  }
}

.card-synopsis {
  margin: 0;
  color: var(--text-secondary);
  font-size: 0.88rem;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.project-meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 0;

  div {
    padding: 10px 12px;
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    background: var(--bg-secondary);
    transition: background var(--duration-fast) var(--ease-out);
  }

  dt {
    display: flex;
    align-items: center;
    gap: 4px;
    color: var(--text-muted);
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  dd {
    margin: 4px 0 0;
    color: var(--text-primary);
    font-weight: 500;
    font-size: 0.95rem;
  }
}

@media (max-width: 720px) {
  .list-toolbar {
    flex-direction: column;
    align-items: flex-start;
  }

  .toolbar-actions {
    margin-top: 8px;
  }

  .project-grid {
    grid-template-columns: 1fr;
  }

  .card-actions .el-button {
    flex: none;
  }
}
</style>
