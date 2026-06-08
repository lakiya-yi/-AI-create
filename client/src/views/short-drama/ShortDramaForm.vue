<template>
  <main class="page-shell">
    <section class="form-section" v-loading="loading">
      <div class="section-title">
        <div class="section-title-text">
          <h2>{{ isEdit ? '编辑项目' : '新建项目' }}</h2>
          <p>保存后进入独立的工作流页面继续生成。</p>
        </div>
        <el-button @click="$router.push('/short-drama')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
          返回列表
        </el-button>
      </div>

      <div class="form-card glass-card">
        <section class="form-grid">
          <div class="field full">
            <label>项目标题</label>
            <el-input v-model="form.title" maxlength="80" placeholder="例如：重生后我成了剧组导演" />
          </div>

          <div class="field">
            <label>来源类型</label>
            <el-select v-model="form.sourceType" :disabled="isEdit">
              <el-option label="原创创意" value="original" />
              <el-option label="小说改编" value="novel" />
              <el-option label="漫画改编" value="comic" />
            </el-select>
          </div>

          <div class="field">
            <label>画幅</label>
            <el-select v-model="form.videoRatio">
              <el-option label="9:16 竖屏" value="9:16" />
              <el-option label="16:9 横屏" value="16:9" />
              <el-option label="1:1 方形" value="1:1" />
            </el-select>
          </div>

          <div class="field">
            <label>目标集数</label>
            <el-input-number v-model="form.targetEpisodeCount" :min="1" :max="24" controls-position="right" />
          </div>

          <div class="field">
            <label>单集秒数</label>
            <el-input-number v-model="form.episodeDuration" :min="15" :max="180" controls-position="right" />
          </div>

          <div class="field full">
            <label>视觉风格</label>
            <el-input v-model="form.style" maxlength="160" placeholder="例如：都市悬疑，冷色影调，手持跟拍" />
          </div>

          <div class="field full">
            <label>项目简介</label>
            <el-input v-model="form.synopsis" type="textarea" :rows="3" resize="none" maxlength="600" show-word-limit />
          </div>

          <div class="field full">
            <label>原文/创意</label>
            <el-input
              v-model="form.sourceText"
              type="textarea"
              :rows="12"
              resize="none"
              maxlength="20000"
              show-word-limit
              placeholder="粘贴小说章节、故事梗概或短剧创意"
            />
          </div>
        </section>

        <div class="action-row">
          <el-button
            class="submit-btn"
            type="primary"
            size="large"
            :loading="saving"
            :disabled="!form.title.trim() || !form.sourceText.trim()"
            @click="submit"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
            {{ isEdit ? '保存并进入工作流' : '创建并进入工作流' }}
          </el-button>
          <el-button v-if="isEdit" type="danger" plain @click="removeProject">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
            删除项目
          </el-button>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { deleteProject, emptyShortDramaForm, getProject, mapProjectToForm, saveProject } from './api'

const route = useRoute()
const router = useRouter()
const form = reactive(emptyShortDramaForm())
const loading = ref(false)
const saving = ref(false)

const projectId = computed(() => route.params.projectId)
const isEdit = computed(() => Boolean(projectId.value))

onMounted(loadProject)
watch(projectId, loadProject)

async function loadProject() {
  if (!projectId.value) {
    Object.assign(form, emptyShortDramaForm())
    return
  }

  loading.value = true
  try {
    const data = await getProject(projectId.value)
    Object.assign(form, mapProjectToForm(data))
  } catch (error) {
    ElMessage.error(error.message || '获取项目详情失败')
  } finally {
    loading.value = false
  }
}

async function submit() {
  saving.value = true
  try {
    const result = await saveProject(form, projectId.value)
    const id = result.data?.id || projectId.value
    ElMessage.success(result.message || '项目已保存')
    router.push(`/short-drama/projects/${id}/workflow`)
  } catch (error) {
    ElMessage.error(error.message || '保存项目失败')
  } finally {
    saving.value = false
  }
}

async function removeProject() {
  try {
    await ElMessageBox.confirm('确认删除当前短剧项目及所有阶段产物？', '删除项目', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
    const result = await deleteProject(projectId.value)
    ElMessage.success(result.message || '项目已删除')
    router.push('/short-drama')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.message || '删除项目失败')
    }
  }
}
</script>

<style lang="scss" scoped>
.page-shell {
  max-width: 1040px;
  margin: 0 auto;
}

.form-section {
  display: grid;
  gap: 20px;
}

.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;

  h2 {
    margin: 0 0 4px;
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

.form-card {
  padding: 28px;
  border-radius: var(--radius-lg);
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.field {
  display: grid;
  gap: 8px;

  &.full {
    grid-column: 1 / -1;
  }

  label {
    color: var(--text-secondary);
    font-size: 0.88rem;
    font-weight: 500;
    letter-spacing: 0.02em;
  }

  &:focus-within label {
    color: var(--accent-secondary);
  }
}

.action-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 8px;
  padding-top: 20px;
  border-top: 1px solid var(--border-color);

  .el-button svg {
    margin-right: 4px;
    vertical-align: middle;
  }
}

.submit-btn {
  min-width: 180px;
}

@media (max-width: 720px) {
  .section-title {
    flex-direction: column;
    align-items: flex-start;
  }

  .form-card {
    padding: 18px;
  }

  .form-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .action-row {
    flex-direction: column;

    .el-button {
      width: 100%;
    }
  }
}
</style>
