<template>
  <div class="ai-chat-container">
    <header class="chat-header">
      <div class="header-left">
        <button class="mobile-menu-btn" @click="$emit('toggle-sidebar')" aria-label="打开菜单">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
        <div class="header-title-group">
          <h1>AI 助手</h1>
          <span class="model-badge">{{ selectedModelLabel }}</span>
        </div>
      </div>

      <div class="header-actions">
        <el-select
          v-model="selectedModelValue"
          placeholder="选择模型"
          size="small"
          @change="handleModelChange"
          class="model-select"
        >
          <el-option
            v-for="model in availableModels"
            :key="model.value"
            :label="model.label"
            :value="model.value"
          />
        </el-select>
        <el-button
          size="small"
          @click="clearChatHistory"
          class="action-btn refresh-btn"
          :disabled="loading"
        >
          清空
        </el-button>
        <el-button class="gradient-btn back-btn" @click="$router.push('/gallery')">
          返回广场
        </el-button>
      </div>
    </header>

    <div class="main-body">
      <aside class="history-panel" :class="{ collapsed: !sidebarExpanded }">
        <div class="panel-header">
          <h3>聊天历史</h3>
          <div class="panel-actions">
            <button class="panel-action-btn" @click="expandAllHistory" :disabled="historyGroupCount === 0">展开</button>
            <button class="panel-action-btn" @click="collapseAllHistory" :disabled="historyGroupCount === 0">折叠</button>
          </div>
        </div>

        <div class="panel-scroll">
          <div v-if="historyLoading" class="history-loading">
            <el-skeleton active :rows="4" class="loading-skeleton" />
          </div>

          <div v-else-if="historyGroupCount === 0" class="empty-history">
            <div class="empty-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <span>暂无聊天历史</span>
          </div>

          <div v-else class="history-groups">
            <div v-for="(group, date) in historyGroups" :key="date" class="history-group">
              <button class="group-date" @click="toggleGroupCollapse(date)">
                <span>{{ formatGroupDate(date) }}</span>
                <span class="chevron" :class="{ rotated: !group.collapsed }">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </span>
              </button>

              <div class="group-messages" :class="{ hidden: group.collapsed }">
                <button
                  v-for="item in group.messages"
                  :key="item.id"
                  class="history-msg-item"
                  @click="loadHistoryConversation(item)"
                >
                  <span class="msg-preview">{{ truncateText(item.question, 28) }}</span>
                  <span class="msg-time">{{ formatTime(item.timestamp).split(' ')[1] || '' }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <section class="chat-area">
        <div class="chat-messages" ref="chatScrollRef">
          <div class="message-list">
            <div class="system-prompt-card">
              <el-input
                v-model="systemPrompt"
                type="textarea"
                :rows="2"
                placeholder="输入系统提示词，例如：你是一个简洁、准确、不重复回答的 AI 助手"
                :maxlength="500"
                show-word-limit
                class="system-input"
                @change="saveSystemPrompt"
              />
              <div class="system-actions">
                <el-switch
                  v-model="useStreaming"
                  active-text="流式对话"
                  inactive-text="标准对话"
                  size="small"
                />
                <button class="reset-btn" @click="resetSystemPrompt">恢复默认</button>
              </div>
            </div>

            <div v-if="messages.length === 0 && !loading" class="empty-state">
              <div class="empty-illustration">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" opacity="0.4">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <p class="empty-text">开始和 AI 对话吧</p>
              <p class="empty-hint">发送一个问题，界面会只保留一条提问和一条回答，不再重复展示。</p>
            </div>

            <div v-for="(msg, index) in messages" :key="msg.id || index" class="message-item" :class="msg.role">
              <div class="msg-avatar">
                <span>{{ msg.role === 'user' ? '你' : 'AI' }}</span>
              </div>

              <div class="msg-bubble-wrapper">
                <div class="msg-meta">
                  <span class="msg-sender">{{ msg.role === 'user' ? '你' : selectedModelLabel }}</span>
                  <el-tag
                    v-if="msg.role === 'assistant'"
                    size="small"
                    :type="getTagType(msg.status)"
                    class="status-tag"
                    effect="dark"
                    round
                  >
                    {{ getStatusText(msg.status) }}
                  </el-tag>
                </div>

                <div class="msg-bubble" :class="[msg.role, { error: msg.error }]">
                  <p class="msg-text">
                    {{ msg.content || (msg.error ? '系统繁忙，请稍后重试...' : msg.status === 'pending' ? '正在思考中...' : '') }}
                  </p>
                  <button
                    v-if="msg.content"
                    class="copy-action"
                    @click="copyMessage(msg.content)"
                    title="复制内容"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <rect x="9" y="9" width="13" height="13" rx="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                  </button>
                </div>

                <span class="msg-time">{{ formatTime(msg.timestamp) }}</span>

                <button
                  v-if="msg.error && msg.role === 'assistant'"
                  class="retry-btn"
                  @click="retryMessage(index)"
                >
                  重试
                </button>
              </div>
            </div>

            <div v-if="loading" class="loading-indicator">
              <div class="typing-dots">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        </div>

        <footer class="input-area">
          <div class="input-box">
            <el-input
              v-model="userInput"
              type="textarea"
              :rows="2"
              resize="none"
              class="chat-input"
              :disabled="loading"
              :placeholder="loading ? 'AI 正在回复中...' : '请输入你的问题...（Enter 发送，Ctrl+Enter 换行）'"
              @keyup.enter.exact="sendQuestion"
              @keyup.ctrl.enter.exact="handleInputNewLine"
            />
          </div>

          <div class="input-footer">
            <span class="input-hint" v-if="!userInput.trim()">按 Enter 发送消息</span>
            <button class="send-btn" :class="{ active: userInput.trim() && !loading }" :disabled="!userInput.trim() || loading" @click="sendQuestion">
              发送
            </button>
          </div>
        </footer>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElButton, ElInput, ElMessage, ElMessageBox, ElOption, ElSelect, ElSkeleton, ElSwitch, ElTag } from 'element-plus';

defineEmits(['toggle-sidebar']);

const router = useRouter();
const chatScrollRef = ref(null);

const API_BASE_URL = '/ai';
const STANDARD_API_ENDPOINT = '/chat/query';
const STREAM_API_ENDPOINT = '/chat/stream';
const HISTORY_ENDPOINT = '/history';

const DEFAULT_SYSTEM_PROMPT = '你是一个有帮助的 AI 助手。回答时保持简洁、准确，不要重复同一个问题的回答。';

const userInput = ref('');
const messages = ref([]);
const historyConversations = ref([]);
const loading = ref(false);
const historyLoading = ref(false);
const systemPrompt = ref(DEFAULT_SYSTEM_PROMPT);
const useStreaming = ref(true);
const selectedModelValue = ref('deepseek-r1-250528');
const requestHistory = ref([]);
const sidebarExpanded = ref(true);
const historyGroups = ref({});

const availableModels = ref([
  { value: 'deepseek-r1-250528', label: 'DeepSeek R1' }
]);

const selectedModelLabel = computed(() => {
  const model = availableModels.value.find((item) => item.value === selectedModelValue.value);
  return model ? model.label : '未知模型';
});

const historyGroupCount = computed(() => Object.keys(historyGroups.value).length);

watch(
  messages,
  () => {
    saveLocalChatHistory();
  },
  { deep: true }
);

watch(
  historyConversations,
  () => {
    generateHistoryGroups();
  },
  { deep: true }
);

onMounted(async () => {
  loadSystemPrompt();
  loadLocalChatHistory();
  await fetchServerChatHistory();
  autoScrollToBottom();
});

const fetchServerChatHistory = async () => {
  historyLoading.value = true;
  try {
    const response = await fetch(`${API_BASE_URL}${HISTORY_ENDPOINT}`, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' }
    });

    if (!response.ok) {
      if (response.status === 401) {
        router.push(`/login?redirect=${encodeURIComponent('/chat')}`);
        ElMessage.warning('请先登录以查看聊天历史');
        return;
      }
      throw new Error(`获取历史记录失败: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    if (data.success && Array.isArray(data.data)) {
      historyConversations.value = normalizeServerHistory(data.data);
    } else {
      historyConversations.value = [];
    }
  } catch (error) {
    console.error('加载服务器聊天历史失败:', error);
    ElMessage.error(`加载历史记录失败: ${error.message}`);
  } finally {
    historyLoading.value = false;
  }
};

const normalizeServerHistory = (serverHistory) => {
  const seen = new Set();
  return serverHistory
    .map((record, index) => {
      const question = String(record.question || '').trim();
      const answer = String(record.answer || '').trim();
      const timestamp = record.created_at || record.create_time || new Date().toISOString();
      const conversationId = record.conversation_id || `${question}-${timestamp}-${index}`;
      return {
        id: record.id || `${conversationId}-${index}`,
        conversationId,
        question,
        answer,
        timestamp
      };
    })
    .filter((item) => {
      if (!item.question && !item.answer) return false;
      const key = `${item.conversationId}::${item.question}::${item.answer}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
};

const generateHistoryGroups = () => {
  const groups = {};

  historyConversations.value.forEach((item) => {
    const date = new Date(item.timestamp).toISOString().split('T')[0];
    if (!groups[date]) {
      groups[date] = {
        collapsed: false,
        messages: []
      };
    }
    groups[date].messages.push(item);
  });

  historyGroups.value = groups;
};

const expandAllHistory = () => {
  Object.keys(historyGroups.value).forEach((date) => {
    historyGroups.value[date].collapsed = false;
  });
};

const collapseAllHistory = () => {
  Object.keys(historyGroups.value).forEach((date) => {
    historyGroups.value[date].collapsed = true;
  });
};

const toggleGroupCollapse = (date) => {
  if (historyGroups.value[date]) {
    historyGroups.value[date].collapsed = !historyGroups.value[date].collapsed;
  }
};

const loadHistoryConversation = (item) => {
  const nextMessages = [];

  if (item.question) {
    nextMessages.push({
      id: `${item.conversationId}-user`,
      role: 'user',
      content: item.question,
      timestamp: item.timestamp,
      conversationId: item.conversationId
    });
  }

  if (item.answer) {
    nextMessages.push({
      id: `${item.conversationId}-assistant`,
      role: 'assistant',
      content: item.answer,
      status: 'completed',
      error: false,
      timestamp: item.timestamp,
      conversationId: item.conversationId
    });
  }

  messages.value = nextMessages;
  autoScrollToBottom();

  if (window.innerWidth < 768) {
    sidebarExpanded.value = false;
  }
};

const loadSystemPrompt = () => {
  const savedPrompt = localStorage.getItem('ai_system_prompt');
  if (savedPrompt) {
    systemPrompt.value = savedPrompt;
  }
};

const saveSystemPrompt = () => {
  localStorage.setItem('ai_system_prompt', systemPrompt.value);
  ElMessage.success('系统提示词已保存');
};

const resetSystemPrompt = () => {
  systemPrompt.value = DEFAULT_SYSTEM_PROMPT;
  saveSystemPrompt();
};

const loadLocalChatHistory = () => {
  try {
    const savedHistory = localStorage.getItem('ai_chat_history');
    if (!savedHistory) return;
    const parsedHistory = JSON.parse(savedHistory);
    if (Array.isArray(parsedHistory)) {
      messages.value = parsedHistory;
    }
  } catch (error) {
    console.error('加载本地聊天记录失败:', error);
  }
};

const saveLocalChatHistory = () => {
  try {
    localStorage.setItem('ai_chat_history', JSON.stringify(messages.value.slice(-50)));
  } catch (error) {
    console.error('保存本地聊天记录失败:', error);
  }
};

const clearChatHistory = () => {
  ElMessageBox.confirm('确定要清空当前聊天区和本地缓存吗？', '确认清空', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  })
    .then(() => {
      messages.value = [];
      requestHistory.value = [];
      localStorage.removeItem('ai_chat_history');
      ElMessage.success('当前聊天已清空');
    })
    .catch(() => {});
};

const formatGroupDate = (dateStr) => {
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  if (dateStr === today) return '今天';
  if (dateStr === yesterday) return '昨天';
  return new Date(dateStr).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
};

const formatTime = (timestamp) => {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
  const timeStr = date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit'
  });
  if (date >= todayStart) return `今天 ${timeStr}`;
  if (date >= yesterdayStart) return `昨天 ${timeStr}`;
  return `${date.toLocaleDateString('zh-CN')} ${timeStr}`;
};

const truncateText = (text, maxLength) => {
  const value = String(text || '');
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength)}...`;
};

const handleInputNewLine = () => {
  if (loading.value) return;
  const input = document.querySelector('.chat-input textarea');
  if (!input) return;
  const start = input.selectionStart;
  const end = input.selectionEnd;
  userInput.value = `${userInput.value.slice(0, start)}\n${userInput.value.slice(end)}`;
  nextTick(() => {
    input.selectionStart = start + 1;
    input.selectionEnd = start + 1;
  });
};

const copyMessage = async (content) => {
  if (!content) {
    ElMessage.warning('没有可复制的内容');
    return;
  }
  try {
    await navigator.clipboard.writeText(content);
    ElMessage.success('复制成功');
  } catch (error) {
    ElMessage.error('复制失败，请手动复制');
  }
};

const autoScrollToBottom = () => {
  nextTick(() => {
    const el = chatScrollRef.value;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  });
};

const getTagType = (status) => {
  if (status === 'completed') return 'success';
  if (status === 'error') return 'danger';
  return 'info';
};

const getStatusText = (status) => {
  if (status === 'completed') return '完成';
  if (status === 'error') return '失败';
  return '处理中';
};

const handleModelChange = () => {
  ElMessage.info(`已切换到模型：${selectedModelLabel.value}`);
};

const isDuplicateConversation = (question, answer = '') => {
  const normalizedQuestion = String(question || '').trim();
  const normalizedAnswer = String(answer || '').trim();
  if (!normalizedQuestion) return false;

  return historyConversations.value.some((item) => {
    return item.question === normalizedQuestion && (!normalizedAnswer || item.answer === normalizedAnswer);
  });
};

const sendQuestion = async () => {
  const question = userInput.value.trim();
  if (!question) {
    ElMessage.warning('请输入问题后再发送');
    return;
  }

  const userMessage = {
    id: `user-${Date.now()}`,
    role: 'user',
    content: question,
    timestamp: new Date().toISOString()
  };

  messages.value.push(userMessage);

  const aiMessageIndex = messages.value.length;
  messages.value.push({
    id: `assistant-${Date.now()}`,
    role: 'assistant',
    content: '',
    status: 'pending',
    error: false,
    timestamp: new Date().toISOString(),
    model: selectedModelValue.value
  });

  const pendingQuestion = question;
  userInput.value = '';
  loading.value = true;
  autoScrollToBottom();

  try {
    if (useStreaming.value) {
      await fetchStreamingAnswer(pendingQuestion, aiMessageIndex);
    } else {
      await fetchStandardAnswer(pendingQuestion, aiMessageIndex);
    }

    const answer = messages.value[aiMessageIndex]?.content || '';

    if (!isDuplicateConversation(pendingQuestion, answer)) {
      await fetchServerChatHistory();
    } else {
      historyConversations.value = normalizeServerHistory([
        {
          id: `local-${Date.now()}`,
          question: pendingQuestion,
          answer,
          created_at: new Date().toISOString()
        },
        ...historyConversations.value
      ]);
    }
  } catch (error) {
    console.error('获取 AI 回答失败:', error);
    messages.value[aiMessageIndex] = {
      ...messages.value[aiMessageIndex],
      content: '',
      error: true,
      status: 'error'
    };

    let errorMsg = '获取 AI 回答失败: ';
    if (error.name === 'AbortError') {
      errorMsg += '请求超时，请稍后重试';
    } else if (String(error.message || '').includes('Failed to fetch')) {
      errorMsg += '网络连接异常，请检查后端服务';
    } else {
      errorMsg += error.message || '未知错误';
    }

    ElMessage.error(errorMsg);
  } finally {
    loading.value = false;
    autoScrollToBottom();
  }
};

const fetchStandardAnswer = async (question, messageIndex) => {
  requestHistory.value.push({
    question,
    timestamp: new Date().toISOString(),
    type: 'standard',
    model: selectedModelValue.value
  });

  const encodedQuestion = encodeURIComponent(question);
  const response = await fetch(`${API_BASE_URL}${STANDARD_API_ENDPOINT}/${encodedQuestion}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include'
  });

  if (!response.ok) {
    let errorData = {};
    try {
      errorData = await response.json();
    } catch (error) {
      errorData = { error: '服务器返回错误' };
    }
    throw new Error(`HTTP 错误: ${response.status} ${response.statusText} - ${errorData.error || ''}`);
  }

  const data = await response.json();
  if (!data.success) {
    throw new Error(data.error || '获取 AI 回答失败');
  }

  messages.value[messageIndex] = {
    ...messages.value[messageIndex],
    content: data.response,
    status: 'completed',
    timestamp: new Date().toISOString()
  };
};

const fetchStreamingAnswer = async (question, messageIndex) => {
  requestHistory.value.push({
    question,
    timestamp: new Date().toISOString(),
    type: 'stream',
    model: selectedModelValue.value
  });

  const encodedQuestion = encodeURIComponent(question);
  const response = await fetch(`${API_BASE_URL}${STREAM_API_ENDPOINT}/${encodedQuestion}`, {
    method: 'GET',
    headers: { Accept: 'text/event-stream' },
    credentials: 'include',
    signal: AbortSignal.timeout(60000)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`HTTP 错误: ${response.status} ${response.statusText} - ${text}`);
  }

  if (!response.body) {
    throw new Error('当前浏览器不支持流式响应');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let fullContent = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    const lines = chunk.split('\n\n').filter((line) => line.startsWith('data: '));

    for (const line of lines) {
      if (line.includes('[DONE]')) continue;
      try {
        const payload = JSON.parse(line.slice(6));
        if (payload.error) {
          throw new Error(payload.error);
        }
        if (payload.content) {
          fullContent += payload.content;
          messages.value[messageIndex].content = fullContent;
          autoScrollToBottom();
        }
      } catch (error) {
        console.error('解析流式数据失败:', error);
      }
    }
  }

  messages.value[messageIndex] = {
    ...messages.value[messageIndex],
    content: fullContent,
    status: 'completed'
  };
};

const retryMessage = (aiMsgIndex) => {
  const userMsgIndex = aiMsgIndex - 1;
  if (userMsgIndex < 0 || messages.value[userMsgIndex]?.role !== 'user') {
    ElMessage.error('未找到对应的问题，无法重试');
    return;
  }

  userInput.value = messages.value[userMsgIndex].content;
  messages.value.splice(userMsgIndex, 2);
  nextTick(() => {
    const input = document.querySelector('.chat-input textarea');
    input?.focus();
  });
};
</script>

<style scoped>
.ai-chat-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background:
    radial-gradient(circle at top left, rgba(124, 58, 237, 0.12), transparent 30%),
    radial-gradient(circle at top right, rgba(6, 182, 212, 0.1), transparent 24%),
    var(--bg-primary);
}

.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px;
  border-bottom: 1px solid var(--border-color);
  background: rgba(18, 18, 24, 0.92);
  backdrop-filter: blur(18px);
}

.header-left,
.header-actions,
.header-title-group,
.panel-actions,
.system-actions,
.input-footer,
.msg-meta {
  display: flex;
  align-items: center;
}

.header-left {
  gap: 14px;
}

.header-title-group {
  gap: 10px;
}

.header-title-group h1 {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
  background: linear-gradient(90deg, #f5f3ff 0%, #a78bfa 45%, #22d3ee 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.header-actions {
  gap: 12px;
}

.mobile-menu-btn,
.panel-action-btn,
.reset-btn,
.copy-action,
.retry-btn,
.send-btn {
  cursor: pointer;
}

.mobile-menu-btn {
  display: none;
  width: 38px;
  height: 38px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-primary);
  align-items: center;
  justify-content: center;
}

.model-badge {
  padding: 5px 10px;
  border-radius: 999px;
  background: rgba(124, 58, 237, 0.14);
  border: 1px solid rgba(167, 139, 250, 0.18);
  color: #c4b5fd;
  font-size: 0.78rem;
}

.model-select {
  width: 180px;
}

.gradient-btn {
  border: none;
  color: #fff;
  background: linear-gradient(135deg, #7c3aed 0%, #8b5cf6 65%, #22d3ee 160%);
}

.main-body {
  display: flex;
  flex: 1;
  min-height: 0;
}

.history-panel {
  width: 300px;
  border-right: 1px solid var(--border-color);
  background: rgba(10, 10, 14, 0.86);
  display: flex;
  flex-direction: column;
  transition: width 0.28s ease;
}

.history-panel.collapsed {
  width: 0;
  overflow: hidden;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 18px 18px 14px;
  border-bottom: 1px solid var(--border-color);
}

.panel-header h3 {
  margin: 0;
  font-size: 1rem;
}

.panel-actions {
  gap: 8px;
}

.panel-action-btn,
.reset-btn {
  border: none;
  background: transparent;
  color: #a78bfa;
  font-size: 0.8rem;
}

.panel-scroll,
.chat-messages {
  min-height: 0;
  overflow-y: auto;
}

.panel-scroll {
  padding: 12px;
}

.history-loading,
.empty-history {
  padding: 28px 12px;
}

.empty-history {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: var(--text-muted);
}

.history-group + .history-group {
  margin-top: 14px;
}

.group-date {
  width: 100%;
  padding: 10px 12px;
  border: none;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.chevron {
  transition: transform 0.2s ease;
}

.chevron.rotated {
  transform: rotate(180deg);
}

.group-messages {
  padding: 6px 0 0;
}

.group-messages.hidden {
  display: none;
}

.history-msg-item {
  width: 100%;
  margin-top: 6px;
  padding: 12px;
  border: 1px solid transparent;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.025);
  color: var(--text-primary);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  text-align: left;
  transition: all 0.2s ease;
}

.history-msg-item:hover {
  border-color: rgba(167, 139, 250, 0.2);
  background: rgba(124, 58, 237, 0.08);
}

.msg-preview {
  flex: 1;
}

.msg-time {
  color: var(--text-muted);
  font-size: 0.75rem;
}

.chat-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.chat-messages {
  flex: 1;
  padding: 24px 24px 8px;
}

.message-list {
  max-width: 920px;
  margin: 0 auto;
}

.system-prompt-card {
  margin-bottom: 20px;
  padding: 16px;
  border: 1px solid var(--border-color);
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.025);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.18);
}

.system-actions {
  justify-content: space-between;
  margin-top: 12px;
}

.empty-state {
  padding: 80px 24px;
  text-align: center;
  color: var(--text-muted);
}

.empty-text {
  margin: 14px 0 6px;
  color: var(--text-primary);
  font-size: 1.1rem;
}

.message-item {
  display: flex;
  gap: 12px;
  margin-bottom: 18px;
}

.message-item.user {
  flex-direction: row-reverse;
}

.msg-avatar {
  width: 38px;
  height: 38px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 0.82rem;
  font-weight: 700;
  color: white;
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  box-shadow: 0 10px 24px rgba(20, 184, 166, 0.18);
}

.message-item.user .msg-avatar {
  background: linear-gradient(135deg, #7c3aed, #a78bfa);
  box-shadow: 0 10px 24px rgba(124, 58, 237, 0.2);
}

.msg-bubble-wrapper {
  max-width: min(78%, 760px);
}

.message-item.user .msg-bubble-wrapper {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.msg-meta {
  gap: 8px;
  margin-bottom: 6px;
  padding: 0 4px;
  font-size: 0.78rem;
  color: var(--text-muted);
}

.msg-sender {
  font-weight: 600;
}

.msg-bubble {
  position: relative;
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 14px 16px;
  border-radius: 18px;
  line-height: 1.75;
  word-break: break-word;
  border: 1px solid var(--border-color);
}

.msg-bubble.user {
  color: #fff;
  border-color: rgba(167, 139, 250, 0.22);
  background: linear-gradient(135deg, #7c3aed 0%, #8b5cf6 62%, #a78bfa 120%);
  box-shadow: 0 10px 28px rgba(124, 58, 237, 0.24);
}

.msg-bubble.assistant {
  background: rgba(255, 255, 255, 0.03);
}

.msg-bubble.error {
  border-color: rgba(248, 113, 113, 0.28);
  background: rgba(239, 68, 68, 0.08);
}

.msg-text {
  flex: 1;
  margin: 0;
  white-space: pre-wrap;
}

.copy-action {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  opacity: 0;
  flex-shrink: 0;
  transition: opacity 0.18s ease, background 0.18s ease;
}

.msg-bubble:hover .copy-action {
  opacity: 0.72;
}

.copy-action:hover {
  background: rgba(255, 255, 255, 0.12);
}

.message-item.user .copy-action:hover {
  background: rgba(255, 255, 255, 0.18);
}

.retry-btn {
  margin-top: 6px;
  padding: 4px 10px;
  border: none;
  border-radius: 10px;
  color: #fda4af;
  background: rgba(239, 68, 68, 0.08);
}

.loading-indicator {
  display: flex;
  justify-content: flex-start;
  padding: 6px 0 12px 50px;
}

.typing-dots {
  display: flex;
  gap: 6px;
  padding: 14px 18px;
  border: 1px solid var(--border-color);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.03);
}

.typing-dots span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #a78bfa;
  animation: typingBounce 1.4s infinite ease-in-out;
}

.typing-dots span:nth-child(2) {
  animation-delay: 0.15s;
}

.typing-dots span:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes typingBounce {
  0%,
  80%,
  100% {
    transform: scale(0.6);
    opacity: 0.4;
  }
  40% {
    transform: scale(1);
    opacity: 1;
  }
}

.input-area {
  padding: 16px 24px 20px;
  border-top: 1px solid var(--border-color);
  background: rgba(18, 18, 24, 0.92);
  backdrop-filter: blur(18px);
}

.input-box {
  border: 1px solid var(--border-color);
  border-radius: 18px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.03);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.input-box:focus-within {
  border-color: rgba(167, 139, 250, 0.34);
  box-shadow: 0 0 0 4px rgba(124, 58, 237, 0.12);
}

.input-footer {
  justify-content: space-between;
  margin-top: 12px;
}

.input-hint,
.msg-time {
  color: var(--text-muted);
  font-size: 0.74rem;
  padding: 0 4px;
}

.send-btn {
  padding: 10px 20px;
  border: none;
  border-radius: 12px;
  background: rgba(124, 58, 237, 0.16);
  color: #c4b5fd;
  font-weight: 600;
  transition: all 0.22s ease;
}

.send-btn.active,
.send-btn:hover:not(:disabled) {
  color: #fff;
  background: linear-gradient(135deg, #7c3aed, #8b5cf6);
  box-shadow: 0 10px 24px rgba(124, 58, 237, 0.28);
  transform: translateY(-1px);
}

.send-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

:deep(.el-textarea__inner) {
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  color: var(--text-primary) !important;
  font-size: 0.92rem !important;
  line-height: 1.65 !important;
  padding: 14px 16px !important;
}

:deep(.el-textarea__inner::placeholder) {
  color: var(--text-muted) !important;
}

:deep(.el-select__wrapper),
:deep(.el-input__wrapper) {
  background: rgba(255, 255, 255, 0.04) !important;
  box-shadow: 0 0 0 1px var(--border-color) inset !important;
}

@media (max-width: 768px) {
  .mobile-menu-btn {
    display: inline-flex;
  }

  .chat-header {
    padding: 12px 14px;
  }

  .header-title-group h1 {
    font-size: 1.12rem;
  }

  .model-badge {
    display: none;
  }

  .header-actions {
    gap: 8px;
  }

  .model-select {
    width: 126px;
  }

  .history-panel {
    position: absolute;
    top: 0;
    left: 0;
    bottom: 0;
    width: min(82vw, 300px);
    z-index: 30;
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.34);
  }

  .chat-messages {
    padding: 14px 12px 8px;
  }

  .msg-bubble-wrapper {
    max-width: 86%;
  }

  .input-area {
    padding: 12px 14px 16px;
  }
}
</style>
