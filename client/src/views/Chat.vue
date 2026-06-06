<template>
  <div class="ai-chat-container">
    <!-- 顶部导航 -->
    <el-card class="chat-header">
      <div class="header-content">
        <el-button 
          size="small" 
          @click="toggleSidebar"
          class="sidebar-toggle-btn"
        >
          菜单
        </el-button>
        <h1>AI 助手</h1>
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
          class="refresh-btn"
          :disabled="loading"
        >
          刷新
        </el-button>
        <el-button class="gradient-btn" @click="$router.push('/gallery')">
          返回广场
        </el-button>
      </div>
    </el-card>

    <!-- 主体内容：侧边栏 + 聊天区 -->
    <div class="main-content">
      <!-- 可伸缩侧边栏（历史记录） -->
      <div 
        class="history-sidebar"
        :class="{ 'collapsed': !sidebarExpanded }"
      >
        <div class="sidebar-header">
          <h3>聊天历史</h3>
          <div class="sidebar-actions">
            <el-button 
              type="text" 
              size="small" 
              @click="expandAllHistory"
              :disabled="historyGroups.length === 0"
            >
              全部展开
            </el-button>
            <el-button 
              type="text" 
              size="small" 
              @click="collapseAllHistory"
              :disabled="historyGroups.length === 0"
            >
              全部折叠
            </el-button>
          </div>
        </div>

        <el-scrollbar class="history-scroll">
          <div v-if="historyLoading" class="history-loading">
            <el-skeleton active :rows="3" class="loading-skeleton" />
          </div>
          
          <div v-else-if="historyGroups.length === 0" class="empty-history">
            <el-empty description="暂无聊天历史" size="small" />
          </div>

          <div v-else class="history-groups">
            <div v-for="(group, date) in historyGroups" :key="date" class="history-group">
              <div class="group-date" @click="toggleGroupCollapse(date)">
                <span>{{ formatGroupDate(date) }}</span>
                <span :class="{ 'rotate': !group.collapsed }" class="group-icon">
                  ▶
                </span>
              </div>

              <div 
                class="group-messages"
                :class="{ 'hidden': group.collapsed }"
              >
                <div 
                  v-for="(msg, idx) in group.messages" 
                  :key="idx"
                  class="history-message-item"
                  @click="loadHistoryMessage(msg)"
                >
                  <div class="history-question">
                    {{ truncateText(msg.question, 30) }}
                  </div>
                  <div class="history-time">
                    {{ formatTime(msg.create_time).split(' ')[1] }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </el-scrollbar>
      </div>

      <!-- 聊天内容区域 -->
      <div class="chat-area">
        <el-scrollbar class="chat-messages" ref="chatScrollRef">
          <div class="message-list">
            <!-- 系统提示设置 -->
            <el-card class="system-prompt-card">
              <el-input
                type="textarea"
                v-model="systemPrompt"
                placeholder="请输入系统提示词（例如：你是一个专业的植物学家）"
                :rows="2"
                @change="saveSystemPrompt"
                :maxlength="500" 
                show-word-limit  
                class="system-input"
              />
              <div class="system-prompt-actions">
                <el-switch 
                  v-model="useStreaming" 
                  active-text="流式对话" 
                  inactive-text="标准对话"
                  class="stream-switch"
                />
                <el-button 
                  type="text" 
                  size="small" 
                  @click="resetSystemPrompt"
                  class="reset-prompt-btn"
                >
                  重置默认提示
                </el-button>
              </div>
            </el-card>

            <!-- 消息列表 -->
            <div v-if="messages.length === 0 && !loading" class="empty-state">
              <el-empty description="开始与AI对话吧～" />
            </div>

            <div v-for="(msg, index) in messages" :key="index" class="message-item">
              <div v-if="msg.role === 'user'" class="user-message">
                <el-avatar class="avatar">
                  <span>你</span>
                </el-avatar>
                <div class="message-content">
                  <div class="sender">你</div>
                  <div class="text">
                    {{ msg.content }}
                    <el-button 
                      type="text" 
                      size="small" 
                      @click="copyMessage(msg.content)"
                      class="copy-btn"
                    >
                      复制
                    </el-button>
                  </div>
                  <div class="timestamp">{{ formatTime(msg.timestamp) }}</div>
                </div>
              </div>

              <div v-else-if="msg.role === 'assistant'" class="ai-message">
                <el-avatar class="avatar">
                  <span>AI</span>
                </el-avatar>
                <div class="message-content">
                  <div class="sender">
                    {{ selectedModelLabel }}
                    <el-tag 
                      size="mini" 
                      :type="getTagType(msg.status)"
                      class="status-tag"
                    >
                      {{ getStatusText(msg.status) }}
                    </el-tag>
                  </div>
                  <div class="text" :class="{ 'error-text': msg.error }">
                    {{ msg.content || (msg.error ? '系统繁忙....' : '正在生成回答...') }}
                    <el-button 
                      type="text" 
                      size="small" 
                      @click="copyMessage(msg.content)"
                      class="copy-btn"
                      v-if="msg.status === 'completed'"
                    >
                      复制
                    </el-button>
                  </div>
                  <div class="timestamp">{{ formatTime(msg.timestamp) }}</div>
                  <el-button 
                    v-if="msg.error" 
                    type="text" 
                    text-color="#ff4d4f" 
                    @click="retryMessage(index)"
                    size="small"
                  >
                    重试
                  </el-button>
                </div>
              </div>
            </div>

            <div v-if="loading" class="loading-indicator">
              <el-skeleton active :rows="3" class="loading-skeleton" :width="useStreaming ? '90%' : '80%'" />
            </div>
          </div>
        </el-scrollbar>

        <!-- 输入区域 -->
        <el-card class="chat-input-area">
          <el-input
            v-model="userInput"
            type="textarea"
            :rows="3"
            placeholder="请输入你的问题...（Enter发送，Ctrl+Enter换行）"
            :disabled="loading"
            @keyup.enter.exact="sendQuestion"  
            @keyup.ctrl.enter.exact="handleInputNewLine" 
            class="input-field"
          />
          <div class="input-actions">
            <el-button 
              type="primary" 
              @click="sendQuestion" 
              :loading="loading"
              :disabled="!userInput.trim() || loading"
              size="default"
              class="send-btn"
            >
              发送
            </el-button>
          </div>
        </el-card>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick, watch } from 'vue';
import { useRouter } from 'vue-router';
import { 
  ElMessage, ElEmpty, ElSkeleton, ElTag, ElAvatar, ElSelect, 
  ElOption, ElButton, ElInput, ElScrollbar, ElSwitch, ElMessageBox
} from 'element-plus';


const router = useRouter();
const chatScrollRef = ref(null);

// API端点配置
const API_BASE_URL = '/ai';
const STANDARD_API_ENDPOINT = '/chat/query';  // 标准请求端点
const STREAM_API_ENDPOINT = '/chat/stream';   // 流式请求端点
const ANSWER_ENDPOINT = '/answer';            // 获取回答的端点
const HISTORY_ENDPOINT = '/history';          // 聊天历史端点

// 基础状态管理
const userInput = ref('');
const messages = ref([]);
const loading = ref(false);
const historyLoading = ref(false);  // 历史记录加载状态
const systemPrompt = ref('你是一个 helpful 的人工智能助手');
const useStreaming = ref(true);
const selectedModelValue = ref('deepseek-r1-250528');

const requestHistory = ref([]);
const sidebarExpanded = ref(true);
const historyGroups = ref({});

const availableModels = ref([
  { value: 'deepseek-r1-250528', label: 'DeepSeek R1' }
]);

const selectedModelLabel = computed(() => {
  const model = availableModels.value.find(m => m.value === selectedModelValue.value);
  return model ? model.label : '未知模型';
});

// 组件生命周期
onMounted(() => {
  loadSystemPrompt();
  // 从后端加载聊天历史
  fetchServerChatHistory();
  nextTick(() => {
    autoScrollToBottom();
  });

  watch(messages, () => {
    generateHistoryGroups();
    saveLocalChatHistory();  // 仅保存到本地作为临时存储
  }, { deep: true });
});

// 从后端加载聊天历史
const fetchServerChatHistory = async () => {
  historyLoading.value = true;
  try {
    const response = await fetch(`${API_BASE_URL}${HISTORY_ENDPOINT}`, {
      method: 'GET',
      credentials: 'include',  // 携带登录信息
      headers: {
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      if (response.status === 401) {
        // 未登录，跳转到登录页
        router.push('/login?redirect=' + encodeURIComponent('/chat'));
        return ElMessage.warning('请先登录以查看聊天历史');
      }
      throw new Error(`获取历史记录失败: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    if (data.success && Array.isArray(data.data)) {
      // 转换服务器历史记录格式为本地消息格式
      convertServerHistoryToMessages(data.data);
      ElMessage.success(`已加载${data.data.length}条历史记录`);
    } else {
      ElMessage.info('暂无聊天历史');
    }
  } catch (error) {
    console.error('加载服务器历史记录失败:', error);
    ElMessage.error(`加载历史记录失败: ${error.message}`);
    // 尝试加载本地缓存的历史记录
    loadLocalChatHistory();
  } finally {
    historyLoading.value = false;
  }
};

// 转换服务器历史记录为本地消息格式
const convertServerHistoryToMessages = (serverHistory) => {
  const messageMap = new Map();
  
  // 先收集所有消息
  serverHistory.forEach(record => {
    // 添加用户消息
    const userMsgId = `user-${record.id}`;
    if (!messageMap.has(userMsgId)) {
      messageMap.set(userMsgId, {
        id: userMsgId,
        role: 'user',
        content: record.question || record.content,
        timestamp: record.created_at || record.create_time,
        serverId: record.id
      });
    }
    
    // 添加AI消息
    const aiMsgId = `ai-${record.id}`;
    if (!messageMap.has(aiMsgId)) {
      messageMap.set(aiMsgId, {
        id: aiMsgId,
        role: 'assistant',
        content: record.answer || record.content,
        timestamp: record.created_at || record.create_time,
        status: 'completed',
        error: false,
        serverId: record.id
      });
    }
  });
  
  // 转换为数组并按时间排序
  const messagesArray = Array.from(messageMap.values())
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  
  messages.value = messagesArray;
  generateHistoryGroups();
};

// 侧边栏相关功能
const toggleSidebar = () => {
  sidebarExpanded.value = !sidebarExpanded.value;
};

const generateHistoryGroups = () => {
  // 从消息中提取用户问题作为历史记录项
  const userQuestions = messages.value
    .filter(msg => msg.role === 'user')
    .map(msg => {
      // 找到对应的AI回答
      const aiAnswer = messages.value.find(
        m => m.role === 'assistant' && m.serverId === msg.serverId
      );
      return {
        ...msg,
        question: msg.content,
        answer: aiAnswer?.content || '',
        create_time: msg.timestamp
      };
    })
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  
  const groups = {};
  userQuestions.forEach(msg => {
    const date = new Date(msg.timestamp).toISOString().split('T')[0];
    if (!groups[date]) {
      groups[date] = {
        collapsed: false,
        messages: []
      };
    }
    groups[date].messages.push(msg);
  });

  historyGroups.value = groups;
};

const toggleGroupCollapse = (date) => {
  if (historyGroups.value[date]) {
    historyGroups.value[date].collapsed = !historyGroups.value[date].collapsed;
  }
};

const expandAllHistory = () => {
  Object.keys(historyGroups.value).forEach(date => {
    historyGroups.value[date].collapsed = false;
  });
};

const collapseAllHistory = () => {
  Object.keys(historyGroups.value).forEach(date => {
    historyGroups.value[date].collapsed = true;
  });
};

const loadHistoryMessage = (userMsg) => {
  messages.value = [];
  // 添加用户消息
  messages.value.push({
    role: 'user',
    content: userMsg.question,
    timestamp: userMsg.create_time,
    serverId: userMsg.serverId
  });
  
  // 添加对应的AI消息
  if (userMsg.answer) {
    messages.value.push({
      role: 'assistant',
      content: userMsg.answer,
      status: 'completed',
      error: false,
      timestamp: userMsg.create_time,
      serverId: userMsg.serverId
    });
  }
  
  nextTick(() => autoScrollToBottom());
  
  if (window.innerWidth < 768) {
    sidebarExpanded.value = false;
  }
};

const formatGroupDate = (dateStr) => {
  const date = new Date(dateStr);
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  
  if (dateStr === today) return '今天';
  if (dateStr === yesterday) return '昨天';
  
  return date.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
};

const truncateText = (text, maxLength) => {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '...';
};

// 核心功能
const loadSystemPrompt = () => {
  const savedPrompt = localStorage.getItem('ai_system_prompt');
  if (savedPrompt) {
    systemPrompt.value = savedPrompt;
  }
};

const resetSystemPrompt = () => {
  const defaultPrompt = '你是一个 helpful 的人工智能助手';
  systemPrompt.value = defaultPrompt;
  saveSystemPrompt();
  ElMessage.success('已重置为默认系统提示');
};

const saveSystemPrompt = () => {
  localStorage.setItem('ai_system_prompt', systemPrompt.value);
  ElMessage.success('系统提示已保存');
};

const formatTime = (timestamp) => {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const now = new Date();
  const todayStart = new Date(now.setHours(0, 0, 0, 0));
  const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
  
  const timeStr = date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  
  if (date >= todayStart) {
    return `今天 ${timeStr}`;
  } else if (date >= yesterdayStart) {
    return `昨天 ${timeStr}`;
  } else {
    const dateStr = date.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
    return `${dateStr} ${timeStr}`;
  }
};

const handleInputNewLine = () => {
  if (!loading.value) {
    const input = document.querySelector('.input-field textarea');
    if (input) {
      const start = input.selectionStart;
      const end = input.selectionEnd;
      userInput.value = userInput.value.substring(0, start) + '\n' + userInput.value.substring(end);
      nextTick(() => {
        input.selectionStart = input.selectionEnd = start + 1;
      });
    }
  }
};

const copyMessage = (content) => {
  if (!content) {
    ElMessage.warning('无内容可复制');
    return;
  }
  navigator.clipboard.writeText(content).then(() => {
    ElMessage.success('复制成功');
  }).catch(() => {
    ElMessage.error('复制失败，请手动复制');
  });
};

const autoScrollToBottom = () => {
  nextTick(() => {
    const scrollContainer = chatScrollRef.value?.wrapRef;
    if (scrollContainer) {
      scrollContainer.scrollTop = scrollContainer.scrollHeight;
    }
  });
};

const getTagType = (status) => {
  switch (status) {
    case 'completed': return 'success';
    case 'pending': return 'info';
    case 'error': return 'danger';
    default: return 'info';
  }
};

const getStatusText = (status) => {
  switch (status) {
    case 'completed': return '完成';
    case 'pending': return '处理中';
    case 'error': return '失败';
    default: return '未知';
  }
};

const handleModelChange = (value) => {
  selectedModelValue.value = value;
  ElMessage.info(`已切换至模型：${selectedModelLabel.value}`);
};

// 消息发送与处理
const sendQuestion = async () => {
  const question = userInput.value.trim();
  if (!question) {
    ElMessage.warning('请输入问题后再发送');
    return;
  }

  // 添加用户消息
  const userMessage = {
    role: 'user',
    content: question,
    timestamp: new Date().toISOString()
  };
  messages.value.push(userMessage);
  autoScrollToBottom();

  // 添加AI消息占位
  const aiMessageIndex = messages.value.length;
  messages.value.push({
    role: 'assistant',
    content: '',
    status: 'pending',
    error: false,
    timestamp: new Date().toISOString(),
    model: selectedModelValue.value,
    chatType: useStreaming.value ? 'stream' : 'standard'
  });

  // 清空输入框 + 加载状态
  userInput.value = '';
  loading.value = true;

  try {
    // 根据模式选择不同的获取回答方式
    if (useStreaming.value) {
      await fetchStreamingAnswer(question, aiMessageIndex);
    } else {
      await fetchStandardAnswer(question, aiMessageIndex);
    }
    // 发送成功后重新加载历史记录
    fetchServerChatHistory();
  } catch (error) {
    console.error('获取回答失败:', error);
    let errorMsg = '获取回答失败: ';
    if (error.name === 'AbortError') {
      errorMsg += '请求超时，请检查网络或稍后重试';
    } else if (error.message.includes('Failed to fetch')) {
      errorMsg += '网络连接错误，请检查后端服务是否正常运行';
    } else if (error.message.includes('HTTP错误')) {
      errorMsg += error.message;
    } else {
      errorMsg += error.message || '未知错误';
    }
    
    messages.value[aiMessageIndex] = {
      ...messages.value[aiMessageIndex],
      content: '',
      error: true,
      status: 'error'
    };
    ElMessage.error(errorMsg);
  } finally {
    loading.value = false;
    autoScrollToBottom();
  }
};

/**
 * 标准请求获取回答
 */
const fetchStandardAnswer = async (question, messageIndex) => {
  try {
    const requestData = {
      question,
      timestamp: new Date().toISOString(),
      type: 'standard',
      model: selectedModelValue.value
    };
    requestHistory.value.push(requestData);
    
    // 编码问题以处理特殊字符
    const encodedQuestion = encodeURIComponent(question);
    const requestUrl = `${API_BASE_URL}${STANDARD_API_ENDPOINT}/${encodedQuestion}`;
    console.log('发送标准请求到:', requestUrl);

    // 发送GET请求
    const response = await fetch(requestUrl, {
      method: 'GET',
      headers: { 
        'Content-Type': 'application/json',
      },
      credentials: 'include'
    });

    if (!response.ok) {
      let errorData;
      try {
        errorData = await response.json();
      } catch (e) {
        errorData = { error: '服务器返回错误' };
      }
      throw new Error(`HTTP错误：${response.status} ${response.statusText} - ${errorData.error || ''}`);
    }

    const data = await response.json();
    if (!data.success) {
      throw new Error(data.error || '获取AI回答失败');
    }

    // 更新AI回答
    messages.value[messageIndex] = {
      ...messages.value[messageIndex],
      content: data.response,
      status: 'completed',
      timestamp: new Date().toISOString()
    };

  } catch (error) {
    throw error;
  }
};

/**
 * 流式请求获取回答
 */
const fetchStreamingAnswer = async (question, messageIndex) => {
  try {
    const requestData = {
      question,
      timestamp: new Date().toISOString(),
      type: 'streaming',
      model: selectedModelValue.value
    };
    requestHistory.value.push(requestData);
    
    // 编码问题以处理特殊字符
    const encodedQuestion = encodeURIComponent(question);
    const requestUrl = `${API_BASE_URL}${STREAM_API_ENDPOINT}/${encodedQuestion}`;
    console.log('发送流式请求到:', requestUrl);

    // 发送GET请求
    const response = await fetch(requestUrl, {
      method: 'GET',
      headers: { 
        'Accept': 'text/event-stream',
      },
      credentials: 'include',
      signal: AbortSignal.timeout(60000)
    });

    if (!response.ok) {
      let errorData;
      try {
        const errorText = await response.text();
        errorData = JSON.parse(errorText.split('\n\n').find(line => line.startsWith('data: '))?.slice(6) || '{}');
      } catch (e) {
        errorData = { error: '服务器返回错误' };
      }
      throw new Error(`HTTP错误：${response.status} ${response.statusText} - ${errorData.error || ''}`);
    }

    if (!response.body) {
      throw new Error('当前浏览器不支持流式响应，请更换浏览器重试');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let fullContent = '';

    // 读取流式响应
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunkStr = decoder.decode(value, { stream: true });
      const sseMessages = chunkStr.split('\n\n').filter(msg => msg.startsWith('data: '));

      for (const msg of sseMessages) {
        try {
          // 忽略结束标记
          if (msg.includes('[DONE]')) continue;
          
          // 解析流式数据
          const data = JSON.parse(msg.slice(6));
          
          if (data.error) {
            throw new Error(data.error);
          } else if (data.content) {
            fullContent += data.content;
            // 实时更新UI
            messages.value[messageIndex].content = fullContent;
            autoScrollToBottom();
          }
        } catch (parseError) {
          console.error('解析流式数据失败:', parseError);
          continue;
        }
      }
    }

    // 流结束，更新消息状态
    messages.value[messageIndex] = {
      ...messages.value[messageIndex],
      content: fullContent,
      status: 'completed'
    };

  } catch (error) {
    throw error;
  }
};

const retryMessage = (aiMsgIndex) => {
  const userMsgIndex = aiMsgIndex - 1;
  if (userMsgIndex < 0 || messages.value[userMsgIndex].role !== 'user') {
    ElMessage.error('未找到对应的提问，无法重试');
    return;
  }

  const userMsg = messages.value[userMsgIndex];
  userInput.value = userMsg.content;
  messages.value.splice(userMsgIndex, 2);

  nextTick(() => {
    const input = document.querySelector('.input-field textarea');
    input?.focus();
  });
  ElMessage.info('已恢复上次提问，请点击发送重试');
};

// 本地聊天历史管理（作为服务器历史的补充）
const loadLocalChatHistory = () => {
  try {
    const savedHistory = localStorage.getItem('ai_chat_history');
    if (savedHistory) {
      const parsedHistory = JSON.parse(savedHistory);
      if (Array.isArray(parsedHistory)) {
        messages.value = parsedHistory;
        ElMessage.success(`已加载本地缓存的${parsedHistory.length}条聊天记录`);
      }
    }
  } catch (error) {
    console.error('加载本地聊天历史失败:', error);
  }
};

const saveLocalChatHistory = () => {
  try {
    const maxHistoryCount = 50;
    const filteredHistory = messages.value.slice(-maxHistoryCount);
    localStorage.setItem('ai_chat_history', JSON.stringify(filteredHistory));
  } catch (error) {
    console.error('保存本地聊天历史失败:', error);
  }
};

const clearChatHistory = () => {
  ElMessageBox.confirm(
    '确定要清空所有聊天历史吗？此操作不可恢复',
    '确认清空',
    {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    }
  ).then(() => {
    messages.value = [];
    historyGroups.value = {};
    requestHistory.value = [];
    localStorage.removeItem('ai_chat_history');
    ElMessage.success('聊天历史已清空');
  }).catch(() => {});
};
</script>

<style scoped>
.ai-chat-container {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 0px);
  max-height: 100vh;
  overflow: hidden;
  background-color: var(--bg-primary);
}

.chat-header {
  border-radius: 0;
  border-bottom: 1px solid var(--border-color);
  background: var(--bg-secondary);
  padding: 12px 20px;
  display: flex;
  align-items: center;
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  width: 100%;
}

.sidebar-toggle-btn {
  margin-right: 8px;
  padding: 4px;
}

.header-content h1 {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 600;
  white-space: nowrap;
  background: var(--accent-gradient);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.model-select {
  width: 180px;
}

.refresh-btn {
  margin-left: 8px;
}

.main-content {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.history-sidebar {
  width: 300px;
  background: var(--bg-secondary);
  border-right: 1px solid var(--border-color);
  transition: width 0.3s ease;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.history-sidebar.collapsed {
  width: 60px;
}

.sidebar-header {
  padding: 16px;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.history-sidebar.collapsed .sidebar-header {
  display: none;
}

.sidebar-header h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--text-primary);
}

.sidebar-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.sidebar-actions .el-button {
  padding: 0;
  font-size: 0.8rem;
  color: var(--accent-secondary);
}

.history-scroll {
  flex: 1;
  padding: 8px;
  overflow-y: auto;
}

.history-loading {
  padding: 20px;
}

.empty-history {
  padding: 40px 0;
  text-align: center;
}

.history-groups {
  padding: 4px 0;
}

.history-group {
  margin-bottom: 16px;
}

.group-date {
  padding: 8px 12px;
  font-size: 0.875rem;
  color: var(--text-muted);
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  border-radius: var(--radius-sm);
  transition: background-color 0.2s;
}

.group-date:hover {
  background: var(--bg-card-hover);
}

.history-sidebar.collapsed .group-date {
  display: none;
}

.group-icon {
  font-size: 0.8rem;
  transition: transform 0.2s;
}

.rotate {
  transform: rotate(90deg);
}

.group-messages {
  padding: 4px 0 4px 12px;
  transition: all 0.2s;
}

.group-messages.hidden {
  display: none;
}

.history-sidebar.collapsed .group-messages {
  display: none;
}

.history-message-item {
  padding: 8px 12px;
  margin-bottom: 4px;
  font-size: 0.875rem;
  border-radius: var(--radius-sm);
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  transition: background-color 0.2s;
  border-left: 2px solid transparent;
}

.history-message-item:hover {
  background: var(--bg-card-hover);
  border-left-color: var(--accent-primary);
}

.history-question {
  flex: 1;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-right: 8px;
}

.history-time {
  font-size: 0.75rem;
  color: var(--text-muted);
  white-space: nowrap;
}

.chat-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.chat-messages {
  flex: 1;
  padding: 20px;
  overflow-y: auto;
}

.message-list {
  max-width: 800px;
  margin: 0 auto;
  width: 100%;
}

.system-prompt-card {
  margin-bottom: 20px;
  padding: 15px;
  background: var(--bg-card) !important;
  border: 1px solid var(--border-color);
}

.system-prompt-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 10px;
}

.reset-prompt-btn {
  color: var(--accent-secondary);
  padding: 0;
}

.stream-switch {
  margin-top: 0;
  float: none;
}

:deep(.el-switch__label) {
  color: var(--text-secondary);
}

.empty-state {
  text-align: center;
  padding: 60px 0;
}

.message-item {
  margin-bottom: 24px;
  display: flex;
  align-items: flex-start;
}

.user-message {
  flex-direction: row-reverse;
}

.avatar {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  margin-top: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
}

.user-message .avatar {
  background: var(--accent-gradient);
  color: white;
}

.ai-message .avatar {
  background: linear-gradient(135deg, #06B6D4, #10B981);
  color: white;
}

.message-content {
  max-width: 85%;
  padding: 0 15px;
}

.user-message .message-content {
  text-align: right;
}

.sender {
  font-size: 0.875rem;
  color: var(--text-muted);
  margin-bottom: 6px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-message .sender {
  justify-content: flex-end;
}

.status-tag {
  margin-left: 0;
}

.text {
  padding: 12px 16px;
  border-radius: 8px;
  line-height: 1.6;
  word-break: break-word;
  position: relative;
  transition: all 0.2s;
}

.user-message .text {
  background: linear-gradient(135deg, #7C3AED, #8B5CF6);
  color: white;
  border-top-right-radius: 4px;
}

.ai-message .text {
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  color: var(--text-primary);
  border-top-left-radius: 4px;
}

.error-text {
  color: var(--error);
  background: rgba(239, 68, 68, 0.1);
  border-color: rgba(239, 68, 68, 0.3);
}

.copy-btn {
  visibility: hidden;
  opacity: 0;
  margin-left: 8px;
  padding: 0 4px;
  font-size: 0.75rem;
  transition: all 0.2s;
}

.message-content:hover .copy-btn {
  visibility: visible;
  opacity: 1;
}

.user-message .copy-btn {
  color: rgba(255, 255, 255, 0.8);
}

.user-message .copy-btn:hover {
  color: #fff;
}

.ai-message .copy-btn {
  color: var(--accent-secondary);
}

.timestamp {
  font-size: 0.75rem;
  color: var(--text-muted);
  margin-top: 6px;
}

.loading-indicator {
  padding: 15px 0;
  max-width: 80%;
  margin: 0 auto;
}

.loading-skeleton {
  border-radius: 8px;
}

.chat-input-area {
  border-radius: 0;
  border-top: 1px solid var(--border-color);
  padding: 15px 20px;
  background: var(--bg-secondary) !important;
}

.input-field {
  margin-bottom: 12px;
  border-radius: 8px;
}

.input-actions {
  display: flex;
  justify-content: flex-end;
}

.send-btn {
  min-width: 120px;
  padding: 8px 16px;
  background: var(--accent-gradient);
  border: none;

  &:hover {
    background: linear-gradient(90deg, #6D28D9, #8B5CF6);
    box-shadow: 0 4px 15px rgba(124, 58, 237, 0.4);
  }
}

:deep(.el-card) {
  background: var(--bg-secondary) !important;
  border: 1px solid var(--border-color);
  color: var(--text-primary);
}

:deep(.el-textarea__inner) {
  background: var(--bg-card) !important;
  border-color: var(--border-color) !important;
  color: var(--text-primary) !important;
}

:deep(.el-input__wrapper) {
  background: var(--bg-card) !important;
  box-shadow: 0 0 0 1px var(--border-color) !important;
}

:deep(.el-input__inner) {
  color: var(--text-primary) !important;
}

@media (max-width: 768px) {
  .history-sidebar {
    position: absolute;
    height: calc(100vh - 60px);
    z-index: 10;
  }

  .history-sidebar.collapsed {
    width: 0;
  }

  .chat-messages {
    padding: 10px 8px;
  }

  .message-content {
    max-width: 78%;
    padding: 0 10px;
  }

  .header-content h1 {
    font-size: 1.1rem;
  }

  .model-select {
    width: 140px;
  }

  .text {
    padding: 10px 14px;
    font-size: 0.9rem;
  }

  .sender {
    font-size: 0.8rem;
  }

  .timestamp {
    font-size: 0.7rem;
  }

  .send-btn {
    min-width: 100px;
    font-size: 0.9rem;
  }
}
</style>
    