<template>
  <div class="chat-page">
    <aside class="conversation-sidebar">
      <div class="sidebar-header">
        <div>
          <h2>AI交流</h2>
          <p>只展示你自己的会话记录</p>
        </div>
        <el-button type="primary" plain @click="startNewConversation">新建对话</el-button>
      </div>

      <div class="sidebar-toolbar">
        <el-input
          v-model="conversationKeyword"
          placeholder="搜索会话标题"
          clearable
        />
      </div>

      <div v-loading="conversationLoading" class="conversation-list">
        <button
          v-for="conversation in filteredConversations"
          :key="conversation.conversation_id"
          class="conversation-item"
          :class="{ active: activeConversationId === conversation.conversation_id }"
          @click="selectConversation(conversation)"
        >
          <div class="conversation-main">
            <strong>{{ conversation.title || '新对话' }}</strong>
            <span>{{ formatTime(conversation.updated_at) }}</span>
          </div>
          <div class="conversation-sub">
            <span>{{ conversation.message_count || 0 }} 条消息</span>
            <el-button
              link
              type="danger"
              @click.stop="removeConversation(conversation)"
            >
              删除
            </el-button>
          </div>
        </button>

        <div v-if="!conversationLoading && !filteredConversations.length" class="empty-sidebar">
          还没有会话，发起第一条消息吧
        </div>
      </div>
    </aside>

    <section class="chat-main">
      <header class="chat-header">
        <div>
          <h1>{{ activeConversationTitle }}</h1>
          <p>AI 会记住当前会话上下文，但仅限你的账号可见</p>
        </div>
        <div class="header-actions">
          <el-switch
            v-model="useStreaming"
            active-text="流式回复"
            inactive-text="标准回复"
          />
          <el-button @click="$router.push('/gallery')">返回广场</el-button>
        </div>
      </header>

      <div class="system-bar">
        <el-input
          v-model="systemPrompt"
          type="textarea"
          :rows="2"
          maxlength="400"
          show-word-limit
          placeholder="设置当前对话的系统提示词"
        />
      </div>

      <main ref="messageScrollRef" class="message-panel">
        <div v-if="!messages.length && !sending" class="empty-chat">
          <h3>开始一段新的对话</h3>
          <p>你的聊天历史会按账号隔离，其他用户看不到。</p>
        </div>

        <article
          v-for="message in messages"
          :key="message.id"
          class="message-item"
          :class="message.role"
        >
          <div class="message-avatar">{{ message.role === 'user' ? '我' : 'AI' }}</div>
          <div class="message-body">
            <div class="message-meta">
              <strong>{{ message.role === 'user' ? '我' : 'AI 助手' }}</strong>
              <span>{{ formatTime(message.created_at || message.timestamp) }}</span>
            </div>
            <div class="message-bubble">
              {{ message.content }}
            </div>
          </div>
        </article>

        <div v-if="sending" class="message-item assistant">
          <div class="message-avatar">AI</div>
          <div class="message-body">
            <div class="message-meta">
              <strong>AI 助手</strong>
              <span>思考中</span>
            </div>
            <div class="message-bubble loading-bubble">
              {{ pendingAssistantText || '正在组织回复...' }}
            </div>
          </div>
        </div>
      </main>

      <footer class="composer">
        <el-input
          v-model="userInput"
          type="textarea"
          :rows="3"
          resize="none"
          :disabled="sending"
          placeholder="输入你想问 AI 的内容，Enter 发送，Ctrl+Enter 换行"
          @keyup.enter.exact="handleSend"
          @keyup.ctrl.enter.exact.stop
        />
        <div class="composer-actions">
          <span>当前会话会自动累积上下文记忆</span>
          <el-button type="primary" :loading="sending" @click="handleSend">发送</el-button>
        </div>
      </footer>
    </section>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

const router = useRouter()

const API_BASE = '/ai'
const conversationKeyword = ref('')
const conversationLoading = ref(false)
const conversations = ref([])
const activeConversationId = ref('')
const messages = ref([])
const messageScrollRef = ref(null)
const userInput = ref('')
const sending = ref(false)
const pendingAssistantText = ref('')
const useStreaming = ref(true)
const systemPrompt = ref(localStorage.getItem('ai_system_prompt_v2') || '你是一个有帮助的 AI 助手。回答简洁、准确，并尽量结合上下文持续对话。')

const filteredConversations = computed(() => {
  const keyword = conversationKeyword.value.trim().toLowerCase()
  if (!keyword) return conversations.value
  return conversations.value.filter((item) => String(item.title || '').toLowerCase().includes(keyword))
})

const activeConversationTitle = computed(() => {
  const current = conversations.value.find((item) => item.conversation_id === activeConversationId.value)
  return current?.title || '新对话'
})

function saveSystemPrompt() {
  localStorage.setItem('ai_system_prompt_v2', systemPrompt.value)
}

async function fetchConversationList() {
  conversationLoading.value = true
  try {
    const response = await fetch(`${API_BASE}/chat/conversations`, {
      credentials: 'include',
    })

    if (response.status === 401) {
      ElMessage.warning('请先登录')
      router.push(`/login?redirect=${encodeURIComponent('/chat')}`)
      return
    }

    const result = await response.json()
    if (!response.ok || !result.success) {
      throw new Error(result.message || '获取会话列表失败')
    }

    conversations.value = result.data || []
  } catch (error) {
    ElMessage.error(error.message || '获取会话列表失败')
  } finally {
    conversationLoading.value = false
  }
}

async function fetchConversationDetail(conversationId) {
  if (!conversationId) {
    messages.value = []
    return
  }

  try {
    const response = await fetch(`${API_BASE}/history/${conversationId}`, {
      credentials: 'include',
    })
    const result = await response.json()
    if (!response.ok || !result.success) {
      throw new Error(result.message || '获取会话详情失败')
    }

    messages.value = (result.data || []).map((item) => ({
      id: item.id,
      role: item.role,
      content: item.content,
      created_at: item.created_at,
    }))

    scrollToBottom()
  } catch (error) {
    ElMessage.error(error.message || '获取会话详情失败')
  }
}

async function selectConversation(conversation) {
  activeConversationId.value = conversation.conversation_id
  await fetchConversationDetail(conversation.conversation_id)
}

function startNewConversation() {
  activeConversationId.value = ''
  messages.value = []
  userInput.value = ''
  pendingAssistantText.value = ''
}

async function removeConversation(conversation) {
  try {
    await ElMessageBox.confirm(`确定删除会话「${conversation.title || '新对话'}」吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    })

    const response = await fetch(`${API_BASE}/history/${conversation.conversation_id}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    const result = await response.json()
    if (!response.ok || !result.success) {
      throw new Error(result.message || '删除会话失败')
    }

    if (activeConversationId.value === conversation.conversation_id) {
      startNewConversation()
    }

    await fetchConversationList()
    ElMessage.success('会话已删除')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.message || '删除会话失败')
    }
  }
}

function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return `${date.toLocaleDateString('zh-CN')} ${date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`
}

function scrollToBottom() {
  nextTick(() => {
    const el = messageScrollRef.value
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  })
}

async function sendStandard(question) {
  const response = await fetch(`${API_BASE}/chat/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      question,
      conversationId: activeConversationId.value,
      systemPrompt: systemPrompt.value,
    }),
  })
  const result = await response.json()
  if (!response.ok || !result.success) {
    throw new Error(result.message || '发送失败')
  }

  activeConversationId.value = result.data.conversationId
  messages.value.push({
    id: `assistant-${Date.now()}`,
    role: 'assistant',
    content: result.data.answer || '',
    created_at: new Date().toISOString(),
  })
}

async function sendStreaming(question) {
  const response = await fetch(`${API_BASE}/chat/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    credentials: 'include',
    body: JSON.stringify({
      question,
      conversationId: activeConversationId.value,
      systemPrompt: systemPrompt.value,
    }),
  })

  if (!response.ok || !response.body) {
    throw new Error('流式请求失败')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let fullContent = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    const chunk = decoder.decode(value, { stream: true })
    const lines = chunk.split('\n\n').filter((line) => line.startsWith('data: '))

    for (const line of lines) {
      if (line.includes('[DONE]')) continue
      const payload = JSON.parse(line.slice(6))
      if (payload.error) {
        throw new Error(payload.error)
      }
      if (payload.content) {
        fullContent += payload.content
        pendingAssistantText.value = fullContent
        scrollToBottom()
      }
      if (payload.conversationId) {
        activeConversationId.value = payload.conversationId
      }
    }
  }

  messages.value.push({
    id: `assistant-${Date.now()}`,
    role: 'assistant',
    content: fullContent,
    created_at: new Date().toISOString(),
  })
}

async function handleSend() {
  const question = userInput.value.trim()
  if (!question || sending.value) return

  saveSystemPrompt()

  messages.value.push({
    id: `user-${Date.now()}`,
    role: 'user',
    content: question,
    created_at: new Date().toISOString(),
  })

  userInput.value = ''
  sending.value = true
  pendingAssistantText.value = ''
  scrollToBottom()

  try {
    if (useStreaming.value) {
      await sendStreaming(question)
    } else {
      await sendStandard(question)
    }

    await fetchConversationList()
    scrollToBottom()
  } catch (error) {
    ElMessage.error(error.message || '发送失败')
  } finally {
    sending.value = false
    pendingAssistantText.value = ''
  }
}

onMounted(async () => {
  await fetchConversationList()
})
</script>

<style scoped lang="scss">
.chat-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 320px 1fr;
  background:
    radial-gradient(circle at top left, rgba(14, 165, 233, 0.1), transparent 28%),
    radial-gradient(circle at bottom right, rgba(16, 185, 129, 0.08), transparent 22%),
    var(--bg-primary);
}

.conversation-sidebar {
  border-right: 1px solid var(--border-color);
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(16px);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sidebar-header,
.conversation-main,
.conversation-sub,
.chat-header,
.header-actions,
.composer-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.sidebar-header h2,
.chat-header h1 {
  margin: 0;
  color: var(--text-primary);
}

.sidebar-header p,
.chat-header p {
  margin: 4px 0 0;
  color: var(--text-muted);
  font-size: 0.86rem;
}

.conversation-list {
  display: grid;
  gap: 10px;
  overflow: auto;
}

.conversation-item {
  width: 100%;
  text-align: left;
  border: 1px solid var(--border-color);
  border-radius: 16px;
  padding: 12px 14px;
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-primary);
  cursor: pointer;
}

.conversation-item.active {
  border-color: rgba(14, 165, 233, 0.45);
  box-shadow: 0 10px 30px rgba(14, 165, 233, 0.12);
}

.conversation-main strong,
.conversation-sub span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conversation-main span,
.conversation-sub span {
  color: var(--text-muted);
  font-size: 0.78rem;
}

.chat-main {
  display: grid;
  grid-template-rows: auto auto 1fr auto;
  min-height: 100vh;
}

.chat-header,
.system-bar,
.composer {
  padding: 18px 24px;
}

.system-bar {
  border-top: 1px solid var(--border-color);
  border-bottom: 1px solid var(--border-color);
}

.message-panel {
  overflow: auto;
  padding: 24px;
  display: grid;
  gap: 16px;
  align-content: start;
}

.message-item {
  display: flex;
  gap: 12px;
  max-width: 920px;
}

.message-item.user {
  margin-left: auto;
  flex-direction: row-reverse;
}

.message-avatar {
  width: 40px;
  height: 40px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #0891b2, #0f766e);
  color: #fff;
  font-weight: 700;
  flex-shrink: 0;
}

.message-body {
  display: grid;
  gap: 6px;
}

.message-meta {
  display: flex;
  gap: 10px;
  color: var(--text-muted);
  font-size: 0.78rem;
}

.message-bubble {
  padding: 14px 16px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-primary);
  line-height: 1.7;
  white-space: pre-wrap;
}

.message-item.user .message-bubble {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.18), rgba(16, 185, 129, 0.18));
}

.loading-bubble {
  opacity: 0.85;
}

.composer {
  border-top: 1px solid var(--border-color);
  background: rgba(255, 255, 255, 0.03);
}

.composer-actions {
  margin-top: 12px;
  color: var(--text-muted);
  font-size: 0.82rem;
}

.empty-chat,
.empty-sidebar {
  color: var(--text-muted);
  text-align: center;
  padding: 28px 16px;
}

@media (max-width: 960px) {
  .chat-page {
    grid-template-columns: 1fr;
  }

  .conversation-sidebar {
    border-right: none;
    border-bottom: 1px solid var(--border-color);
  }
}
</style>
