export const workflowStages = [
  { key: 'events', label: '事件提炼', desc: '从原文抽取可改编事件与情绪节点。' },
  { key: 'skeleton', label: '故事骨架', desc: '规划集数、悬念、付费点和叙事推进。' },
  { key: 'adaptation', label: '改编策略', desc: '确定删改、强化关系和短剧节奏打法。' },
  { key: 'script', label: '剧本生成', desc: '输出可继续拆分镜的分集剧本。' },
  { key: 'assets', label: '资产表', desc: '沉淀角色、场景、道具等复用资产。' },
  { key: 'director', label: '导演手册', desc: '统一影调、表演、调度和镜头规则。' },
  { key: 'storyboard', label: '分镜表', desc: '组织镜头动作、调度、提示词和出片素材。' },
  { key: 'video_prompts', label: '视频提示词', desc: '面向视频模型输出逐镜头提示词。' },
]

export const editableTextStages = workflowStages
  .map((stage) => stage.key)
  .filter((key) => !['assets', 'storyboard'].includes(key))

export function emptyShortDramaForm() {
  return {
    title: '',
    sourceType: 'original',
    synopsis: '',
    style: '',
    targetEpisodeCount: 3,
    episodeDuration: 60,
    videoRatio: '9:16',
    sourceText: '',
  }
}

export async function parseResponse(response) {
  const result = await response.json().catch(() => ({}))
  if (!response.ok || !result.success) {
    throw new Error(result.message || '请求失败')
  }
  return result
}

export async function listProjects() {
  const response = await fetch('/api/short-drama/projects', { credentials: 'include' })
  const result = await parseResponse(response)
  return result.data || []
}

export async function getProject(projectId) {
  const response = await fetch(`/api/short-drama/projects/${projectId}`, { credentials: 'include' })
  const result = await parseResponse(response)
  return result.data
}

export async function getWorkflow(projectId) {
  const response = await fetch(`/api/short-drama/projects/${projectId}/workflow`, { credentials: 'include' })
  const result = await parseResponse(response)
  return result.data
}

export async function saveProject(form, projectId) {
  const response = await fetch(projectId ? `/api/short-drama/projects/${projectId}` : '/api/short-drama/projects', {
    method: projectId ? 'PUT' : 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(form),
  })
  return parseResponse(response)
}

export async function deleteProject(projectId) {
  const response = await fetch(`/api/short-drama/projects/${projectId}`, {
    method: 'DELETE',
    credentials: 'include',
  })
  return parseResponse(response)
}

export async function generateStage(projectId, stage) {
  const response = await fetch(`/api/short-drama/projects/${projectId}/generate/${stage}`, {
    method: 'POST',
    credentials: 'include',
  })
  return parseResponse(response)
}

export async function saveStageOutput(projectId, stage, content) {
  const response = await fetch(`/api/short-drama/projects/${projectId}/outputs/${stage}`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  })
  return parseResponse(response)
}

export async function saveAssets(projectId, assets) {
  const response = await fetch(`/api/short-drama/projects/${projectId}/assets`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ assets }),
  })
  return parseResponse(response)
}

export async function saveStoryboards(projectId, storyboards) {
  const response = await fetch(`/api/short-drama/projects/${projectId}/storyboards`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyboards }),
  })
  return parseResponse(response)
}

export async function generateVideos(projectId, storyboardIds) {
  const response = await fetch(`/api/short-drama/projects/${projectId}/generate-videos`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyboardIds }),
  })
  return parseResponse(response)
}

export async function saveStoryboardVideo(projectId, storyboardId) {
  const response = await fetch(`/api/short-drama/projects/${projectId}/storyboards/${storyboardId}/save-video`, {
    method: 'POST',
    credentials: 'include',
  })
  return parseResponse(response)
}

export async function refreshStoryboardVideoStatus(projectId, storyboardId) {
  const response = await fetch(`/api/short-drama/projects/${projectId}/storyboards/${storyboardId}/video-status`, {
    credentials: 'include',
  })
  return parseResponse(response)
}

export async function regenerateStoryboardVideo(projectId, storyboardId) {
  const response = await fetch(`/api/short-drama/projects/${projectId}/storyboards/${storyboardId}/regenerate-video`, {
    method: 'POST',
    credentials: 'include',
  })
  return parseResponse(response)
}

export async function editStoryboardVideo(projectId, storyboardId, instruction) {
  const response = await fetch(`/api/short-drama/projects/${projectId}/storyboards/${storyboardId}/edit-video`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ instruction }),
  })
  return parseResponse(response)
}

export async function exportEditorTimeline(projectId, payload) {
  const response = await fetch(`/api/short-drama/projects/${projectId}/editor/export`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return parseResponse(response)
}

export function mapProjectToForm(data) {
  const chapter = data.chapters?.[0]
  return {
    title: data.project.title || '',
    sourceType: data.project.source_type || 'original',
    synopsis: data.project.synopsis || '',
    style: data.project.style || '',
    targetEpisodeCount: data.project.target_episode_count || 3,
    episodeDuration: data.project.episode_duration || 60,
    videoRatio: data.project.video_ratio || '9:16',
    sourceText: chapter?.content || '',
  }
}

export function formatDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleString()
}

export function getCompletedStageKeys(outputs = {}) {
  return workflowStages
    .filter((stage) => outputs[stage.key]?.content)
    .map((stage) => stage.key)
}

export function getPendingStages(outputs = {}) {
  return workflowStages.filter((stage) => !outputs[stage.key]?.content)
}

export function getDetectedStoryPack(outputs = {}) {
  for (const stage of workflowStages) {
    const pack = outputs[stage.key]?.meta?.storyPack
    if (pack?.label) return pack
  }
  return null
}

export function getSourceTextFromWorkflow(data = {}) {
  return data.chapters?.[0]?.content || ''
}
