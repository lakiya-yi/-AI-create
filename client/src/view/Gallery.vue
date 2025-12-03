<template>
  <div class="gallery-container">
    <!-- 顶部导航栏 -->
    <div class="top-navbar">
      <div class="nav-brand">
        <h2>AI创作平台</h2>
      </div>
      <div class="nav-menu">
        <router-link to="/gallery" class="nav-item">作品广场</router-link>
        <router-link to="/my-works" class="nav-item" v-if="isAuthenticated">我的作品</router-link>
        <router-link to="/create" class="nav-item" v-if="isAuthenticated">创作中心</router-link>
        <router-link to="/admin" class="nav-item" v-if="isAdmin">管理后台</router-link>
        <router-link to="/chat" class="nav-item" v-if="isAuthenticated">Ai交流</router-link>
      </div>
      <div class="nav-user" v-if="isAuthenticated">
        <el-dropdown trigger="click" @command="handleUserCommand">
          <span class="user-info">
            <el-avatar :size="32" :src="userAvatar" />
            <span class="user-name">{{ userName }}</span>
            <span class="user-role">({{ userRole }})</span>
            <el-icon><ArrowDown /></el-icon>
          </span>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="profile">个人资料</el-dropdown-item>
              <el-dropdown-item command="settings">账户设置</el-dropdown-item>
              <el-dropdown-item v-if="isAdmin" command="admin">管理后台</el-dropdown-item>
              <el-dropdown-item divided command="logout">退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
      <div class="nav-auth" v-else>
        <el-button class="gradient-btn" @click="$router.push('/login')">登录 / 注册</el-button>
      </div>
    </div>

    <div class="header">
      <h1>作品广场</h1>
      <div class="header-actions">
        <el-input
          v-model="searchQuery"
          placeholder="搜索作品..."
          class="search-input"
          :prefix-icon="Search"
        />
        <el-button class="gradient-btn" @click="showFilter = !showFilter">
          筛选
        </el-button>
        <el-button v-if="isAuthenticated" class="gradient-btn" @click="$router.push('/create')">
          开始创作
        </el-button>
        <el-button v-else class="gradient-btn" @click="$router.push('/login')">
          登录
        </el-button>
      </div>
    </div>

    <!-- 权限提示 -->
    <el-alert
      v-if="showAdminHint"
      title="管理员提示：您已获得管理员权限，可以通过顶部导航栏访问管理后台"
      type="success"
      :closable="true"
      class="admin-hint"
      @close="showAdminHint = false"
    />

    <!-- 加载状态或错误提示 -->
    <el-alert 
      v-if="isLoading" 
      title="正在加载作品..." 
      type="info" 
      :closable="false" 
      class="status-alert"
    />
    
    <el-alert 
      v-if="loadError" 
      title="加载作品失败，显示随机推荐内容" 
      type="warning" 
      class="status-alert"
    />

    <div class="filter-panel" v-if="showFilter && filteredWorks.length > 0">
      <div class="filter-section">
        <h3>风格</h3>
        <div class="tag-list">
          <el-tag
            v-for="tag in styleTags"
            :key="tag"
            :class="{ active: selectedStyle === tag }"
            @click="selectedStyle = selectedStyle === tag ? '' : tag"
          >
            {{ tag }}
          </el-tag>
        </div>
      </div>
      
      <div class="filter-section">
        <h3>排序</h3>
        <el-radio-group v-model="sortBy">
          <el-radio label="latest">最新发布</el-radio>
          <el-radio label="popular">最受欢迎</el-radio>
          <el-radio label="trending">热门趋势</el-radio>
        </el-radio-group>
      </div>
    </div>

    <div class="gallery-grid">
      <el-card 
        v-for="work in paginatedWorks" 
        :key="work.id" 
        class="work-card hover-card"
        :body-style="{ padding: '0' }"
        @click="openWorkDetail(work)"
      >
        <div class="work-image">
          <img :src="work.image" :alt="work.title" />
          <div class="work-overlay">
            <div class="work-actions">
              <el-button circle class="action-btn" @click.stop="toggleLike(work)">
                <el-icon :class="{ 'liked': work.liked }"><Star /></el-icon>
              </el-button>
              <el-button circle class="action-btn" @click.stop="downloadWork(work)">
                <el-icon><Download /></el-icon>
              </el-button>
            </div>
          </div>
          <div class="work-stats">
            <span><el-icon><View /></el-icon> {{ work.views || 0 }}</span>
            <span><el-icon><Star /></el-icon> {{ work.likes || 0 }}</span>
          </div>
        </div>
        <div class="work-info">
          <h3>{{ work.title }}</h3>
          <p class="work-author">by {{ work.author }}</p>
          <div class="work-tags">
            <el-tag
              v-for="(tag, tagIndex) in work.tags"
              :key="tagIndex"
              size="small"
              @mouseenter="highlightTag(tag)"
              @mouseleave="clearHighlight"
              @click.stop="selectTag(tag)"
            >
              {{ tag }}
            </el-tag>
          </div>
        </div>
      </el-card>
    </div>

    <div class="pagination" v-if="filteredWorks.length > 0">
      <el-pagination
        background
        layout="prev, pager, next, sizes, total"
        :total="filteredWorks.length"
        :page-size="pageSize"
        :current-page="currentPage"
        :page-sizes="[12, 24, 48, 96]"
        @current-change="handlePageChange"
        @size-change="handleSizeChange"
      />
    </div>

    <!-- 作品详情对话框 -->
    <el-dialog 
      v-model="detailDialogVisible" 
      :title="selectedWork?.title" 
      width="80%"
      top="5vh"
      custom-class="work-detail-dialog"
      @close="closeDetailDialog"
    >
      <div v-if="selectedWork" class="work-detail">
        <div class="detail-image">
          <!-- 修复：判断selectedWork.image存在再渲染，避免报错 -->
          <img v-if="selectedWork.image" :src="selectedWork.image" :alt="selectedWork.title" />
          <div class="image-actions">
            <el-button class="gradient-btn" @click="downloadWork(selectedWork)">
              <el-icon><Download /></el-icon>
              下载原图
            </el-button>
            <el-button 
              class="gradient-btn" 
              :class="{ 'liked': selectedWork.liked }"
              @click="toggleLike(selectedWork)"
            >
              <el-icon><Star /></el-icon>
              {{ selectedWork.liked ? '已收藏' : '收藏' }} ({{ selectedWork.likes || 0 }})
            </el-button>
          </div>
        </div>
        <div class="detail-info">
          <div class="info-header">
            <h2>{{ selectedWork.title }}</h2>
            <p class="author">by {{ selectedWork.author }}</p>
            <p class="create-time">{{ formatDate(selectedWork.createdAt) }}</p>
          </div>
          
          <div class="info-stats">
            <div class="stat-item">
              <el-icon><View /></el-icon>
              <span>{{ selectedWork.views || 0 }} 次浏览</span>
            </div>
            <div class="stat-item">
              <el-icon><Download /></el-icon>
              <span>{{ selectedWork.downloads || 0 }} 次下载</span>
            </div>
            <div class="stat-item">
              <el-icon><Star /></el-icon>
              <span>{{ selectedWork.likes || 0 }} 次收藏</span>
            </div>
          </div>
          
          <div class="info-tags">
            <h3>标签</h3>
            <div class="tags-list">
              <el-tag
                v-for="(tag, index) in selectedWork.tags"
                :key="index"
                type="info"
                @click="selectTag(tag)"
              >
                {{ tag }}
              </el-tag>
            </div>
          </div>
          
          <div class="info-description" v-if="selectedWork.description">
            <h3>作品描述</h3>
            <p>{{ selectedWork.description }}</p>
          </div>
          
          <div class="info-prompt" v-if="selectedWork.prompt">
            <h3>生成提示词</h3>
            <el-input
              type="textarea"
              :value="selectedWork.prompt"
              readonly
              :rows="3"
              class="prompt-text"
            />
            <el-button class="gradient-btn copy-btn" @click="copyPrompt(selectedWork.prompt)">
              <el-icon><DocumentCopy /></el-icon>
              复制提示词
            </el-button>
          </div>
        </div>
      </div>
    </el-dialog>

    <!-- 登出确认对话框 -->
    <el-dialog
      v-model="logoutDialogVisible"
      title="确认退出"
      width="400px"
      custom-class="logout-dialog"
    >
      <span>确定要退出登录吗？</span>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="logoutDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="confirmLogout" class="gradient-btn">确定</el-button>
        </span>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElNotification } from 'element-plus'
import { 
  Search, 
  Star, 
  Download, 
  View, 
  DocumentCopy,
  ArrowDown
} from '@element-plus/icons-vue'

const router = useRouter()

// 响应式数据 - 修复selectedWork初始值为null（原代码为''，导致对象属性访问报错）
const searchQuery = ref('')
const showFilter = ref(false)
const selectedStyle = ref('')
const sortBy = ref('latest')
const works = ref([])
const currentPage = ref(1)
const pageSize = ref(12)
const isLoading = ref(true)
const loadError = ref(false)
const detailDialogVisible = ref(false)
const selectedWork = ref(null) // 修复：初始化为null，与closeDetailDialog逻辑一致
const logoutDialogVisible = ref(false)
const showAdminHint = ref(false)

// 用户信息响应式变量（匹配API返回格式）
const user = ref(null);
const loginStatus = ref({ success: false, isLoggedIn: false }); // 核心：存储API返回的登录状态
const userAvatar = ref('https://pic1.zhimg.com/80/v2-6afa72220d29f045c15217aa6b275808_720w.webp');

// 页面挂载初始化 - 确保先获取用户状态再加载作品
onMounted(async () => {
  await fetchCurrentUser(); 
  fetchWorks(); 
  
  // 管理员提示逻辑（依赖正确的登录状态）
  if (isAdmin.value && !localStorage.getItem('adminHintShown')) {
    showAdminHint.value = true;
    localStorage.setItem('adminHintShown', 'true');
  }

  // 注册storage监听（跨页面登录状态同步）
  window.addEventListener('storage', handleStorageChange);
});

// 从/api/users/current获取用户状态（修复接口地址，匹配实际请求路径）
const fetchCurrentUser = async () => {
  try {
    const response = await fetch('http://localhost:3000/api/users/current', {
      method: 'GET',
      credentials: 'include', // 关键：携带cookie维持会话
      headers: { 'Content-Type': 'application/json' },
      timeout: 5000
    });

    if (!response.ok) throw new Error(`状态码: ${response.status}`);

    const result = await response.json();
    console.log('API返回登录状态:', result); // 调试用，可查看状态是否正确
    
    // 同步API返回的登录状态和用户信息
    loginStatus.value = {
      success: result.success,
      isLoggedIn: result.isLoggedIn // 核心：取API返回的isLoggedIn字段
    };
    user.value = result.isLoggedIn ? result.user : null; // 登录成功才赋值用户信息
    
    // 更新头像（如果后端返回）
    if (result.user?.avatar) userAvatar.value = result.user.avatar;

    await nextTick(); // 强制DOM更新，确保UI同步
  } catch (error) {
    console.error('获取用户状态失败:', error);
    loginStatus.value = { success: false, isLoggedIn: false };
    user.value = null;
    ElMessage.warning('用户状态加载失败，请刷新重试');
  }
};

// 核心计算属性 - 基于API返回的isLoggedIn判断登录状态
const isAuthenticated = computed(() => {
  return loginStatus.value.isLoggedIn; // 直接使用API返回的登录状态，避免间接判断
});

// 其他计算属性（依赖正确的用户信息和登录状态）
const userName = computed(() => user.value?.username || '普通用户');
const userRole = computed(() => user.value?.role || 'user');
const isAdmin = computed(() => isAuthenticated.value && userRole.value === 'admin');

// 风格标签和主题词库
const styleTags = ["赛博朋克", "数字艺术", "油画", "水墨画", "素描", "版画", "水彩", "自然", "机械", "梦幻", "复古", "像素", "手绘", "写实", "印象派"]
const themes = ["城市", "森林", "海洋", "宇宙", "人物", "动物", "静物", "建筑", "风景", "幻想", "记忆", "梦境", "未来", "过去", "情感"]
const adjectives = ["绚丽的", "神秘的", "宁静的", "动态的", "破碎的", "和谐的", "矛盾的", "深邃的", "明亮的", "幽暗的", "抽象的", "具体的", "流动的", "凝固的"]
const authors = ["AI创作者", "数字艺术家", "匿名创作者", "幻想家", "视觉诗人", "像素大师", "色彩魔术师", "光影雕刻家"]

// 生成随机作品数据
const generateRandomWorks = (count) => {
  const randomWorks = []
  for (let i = 1; i <= count; i++) {
    const randomTags = styleTags.sort(() => 0.5 - Math.random()).slice(0, Math.floor(Math.random() * 3) + 2);
    const theme = themes[Math.floor(Math.random() * themes.length)];
    const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
    
    randomWorks.push({
      id: `random-${Date.now()}-${i}`,
      title: `${adjective}${theme}`,
      author: isAuthenticated.value ? userName.value : authors[Math.floor(Math.random() * authors.length)],
      image: `https://picsum.photos/id/${Math.floor(Math.random() * 1000)}/600/400`,
      tags: randomTags,
      likes: Math.floor(Math.random() * 1000),
      views: Math.floor(Math.random() * 5000),
      downloads: Math.floor(Math.random() * 500),
      description: ["充满想象力的数字艺术", "融合多种风格的AI创作"][Math.floor(Math.random() * 2)],
      prompt: ["赛博朋克城市夜景", "梦幻森林荧光植物"][Math.floor(Math.random() * 2)],
      createdAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
      liked: localStorage.getItem(`liked_${`random-${Date.now()}-${i}`}`) === 'true'
    })
  }
  return randomWorks
}

// 加载作品数据 - 修复错误的selectedWork.image赋值逻辑
const fetchWorks = async () => {
  try {
    isLoading.value = true;
    const response = await fetch('http://localhost:3000/api/works', {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      timeout: 5000
    });

    if (!response.ok) throw new Error(`状态码: ${response.status}`);
    const data = await response.json();

    if (data.success && Array.isArray(data.data)) {
      // 修复：正确处理作品列表数据，删除错误的selectedWork.image赋值
      works.value = data.data.map(work => ({
        ...work,
        image: work.image || work.image_url, // 兼容后端可能的image_url字段
        image_url: work.image_url || work.image, // 确保image_url字段存在
        liked: localStorage.getItem(`liked_${work.id}`) === 'true',
        createdAt: work.createdAt || work.created_at || new Date(),
        is_public: work.is_public !== undefined ? work.is_public : (work.isPublic !== undefined ? work.isPublic : 1) // 兼容不同的公开状态字段
      }));
    } else {
      throw new Error('数据格式错误');
    }
  } catch (error) {
    console.error('加载作品失败:', error);
    loadError.value = true;
    works.value = generateRandomWorks(24);
    ElMessage.warning('加载失败，显示随机作品');
  } finally {
    isLoading.value = false;
  }
}

// 跨页面登录状态同步（如登录页登录后，作品页同步更新）
const handleStorageChange = async () => {
  await fetchCurrentUser();
  await nextTick();
};

// 组件卸载清理
onUnmounted(() => {
  window.removeEventListener('storage', handleStorageChange);
});

// 作品筛选和排序（逻辑不变，确保依赖正确的响应式数据）
const filteredWorks = computed(() => {
  let result = [...works.value];
  
  // 搜索筛选
  if (searchQuery.value.trim()) {
    const lowerQuery = searchQuery.value.trim().toLowerCase();
    result = result.filter(work => 
      (work.title || '').toLowerCase().includes(lowerQuery) ||
      (work.tags?.some(tag => tag.toLowerCase().includes(lowerQuery))) ||
      (work.author || '').toLowerCase().includes(lowerQuery)
    );
  }
  
  // 风格筛选
  if (selectedStyle.value) {
    result = result.filter(work => work.tags?.includes(selectedStyle.value));
  }
  
  // 排序
  return result.sort((a, b) => {
    const dateA = new Date(a.createdAt || a.created_at || 0);
    const dateB = new Date(b.createdAt || b.created_at || 0);
    if (sortBy.value === 'latest') return dateB - dateA;
    if (sortBy.value === 'popular') return (b.likes || 0) - (a.likes || 0);
    const daysA = (Date.now() - dateA.getTime()) / (1000 * 60 * 60 * 24) || 1;
    const daysB = (Date.now() - dateB.getTime()) / (1000 * 60 * 60 * 24) || 1;
    return (b.likes || 0) / daysB - (a.likes || 0) / daysA;
  });
});

// 分页处理
const paginatedWorks = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return filteredWorks.value.slice(start, end);
});

// 标签高亮、分页事件、作品详情等逻辑（保持不变，确保参数合法）
const highlightTag = (tag) => {
  if (!tag) return;
  document.querySelectorAll('.work-tags .el-tag, .tag-list .el-tag').forEach(el => {
    el.classList.toggle('highlight', el.textContent?.trim() === tag);
  });
};

const clearHighlight = () => {
  document.querySelectorAll('.el-tag.highlight').forEach(el => el.classList.remove('highlight'));
};

const handlePageChange = (page) => {
  if (page >= 1 && page <= Math.ceil(filteredWorks.value.length / pageSize.value)) {
    currentPage.value = page;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
};

const handleSizeChange = (size) => {
  pageSize.value = size;
  currentPage.value = 1;
};

const openWorkDetail = (work) => {
  if (!work) return;
  selectedWork.value = JSON.parse(JSON.stringify(work)); // 深拷贝避免修改原数据
  detailDialogVisible.value = true;
  if (selectedWork.value.views !== undefined) selectedWork.value.views++;
};

const closeDetailDialog = () => {
  detailDialogVisible.value = false;
  selectedWork.value = null; // 重置为null，避免内存泄漏
};

const toggleLike = (work) => {
  if (!isAuthenticated.value) {
    ElMessage.warning('请先登录');
    router.push('/login');
    return;
  }
  if (!work?.id) return;
  
  work.liked = !work.liked;
  work.likes = work.liked ? (work.likes || 0) + 1 : Math.max(0, (work.likes || 1) - 1);
  ElMessage.success(work.liked ? '已收藏' : '已取消收藏');
  localStorage.setItem(`liked_${work.id}`, work.liked);
  
  const index = works.value.findIndex(item => item.id === work.id);
  if (index !== -1) works.value[index] = { ...works.value[index], ...work };
};

const downloadWork = async (work) => {
  if (!isAuthenticated.value) {
    ElMessage.warning('请先登录');
    router.push('/login');
    return;
  }
  if (!work?.image && !work?.image_url) {
    ElMessage.error('图片地址无效');
    return;
  }
  
  try {
    // 获取图片URL
    const imageUrl = work.image || work.image_url;
    
    // 获取图片数据
    const response = await fetch(imageUrl, {
      credentials: 'include',
      mode: 'cors'
    });
    
    if (!response.ok) throw new Error('图片资源获取失败');
    
    // 处理文件下载
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${work.title || 'AI作品'}_${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
    
    ElNotification.success({ title: '下载成功', message: `「${work.title}」已开始下载` });
    work.downloads = (work.downloads || 0) + 1;
    
    fetch(`http://localhost:3000/api/works/${work.id}/download`, {
      method: 'POST',
      credentials: 'include'
    }).catch(err => console.error('记录下载失败:', err));
  } catch (error) {
    ElMessage.error('下载失败');
    console.error(error);
  }
};

const selectTag = (tag) => {
  if (typeof tag === 'string') {
    selectedStyle.value = tag;
    showFilter.value = true;
    currentPage.value = 1;
  }
};

const formatDate = (date) => {
  if (!date) return '未知日期';
  try {
    return new Date(date).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch (e) {
    return date.toString().slice(0, 10);
  }
};

const copyPrompt = (prompt) => {
  if (!prompt) return ElMessage.warning('无提示词可复制');
  navigator.clipboard.writeText(prompt)
    .then(() => ElMessage.success('已复制'))
    .catch(() => ElMessage.error('复制失败，请手动复制'));
};

const handleUserCommand = (command) => {
  switch (command) {
    case 'profile': ElMessage.info('请联系管理员'); break;
    case 'settings': ElMessage.info('请联系管理员'); break;
    case 'admin': isAdmin.value ? router.push('/admin') : ElMessage.error('无管理员权限'); break;
    case 'logout': logoutDialogVisible.value = true; break;
  }
};

const confirmLogout = async () => {
  try {
    await fetch('http://localhost:3000/api/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    console.error('登出API失败:', e);
  } finally {
    // 重置登录状态，确保UI同步
    loginStatus.value = { success: false, isLoggedIn: false };
    user.value = null;
    localStorage.removeItem('adminHintShown');
    logoutDialogVisible.value = false;
    ElMessage.success('已退出登录');
    setTimeout(() => router.push('/login'), 1000);
  }
};

// 筛选条件变化重置分页
watch([searchQuery, selectedStyle, sortBy], () => {
  currentPage.value = 1;
});

// 监听登录状态变化，强制UI更新
watch(loginStatus, async (newVal) => {
  console.log('登录状态更新:', newVal);
  await nextTick();
}, { deep: true });
</script>

<style lang="scss" scoped>
/* 样式部分保持不变，与原代码一致 */
.gallery-container {
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
  background-color: #121212;
  
  .admin-hint {
    margin-bottom: 20px;
  }
  
  .top-navbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 0;
    margin-bottom: 30px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    
    .nav-brand h2 {
      background: linear-gradient(90deg, #7B2CFF, #C76EFF);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
      margin: 0;
    }
    
    .nav-menu {
      display: flex;
      gap: 20px;
      
      .nav-item {
        color: #f8f8f8;
        text-decoration: none;
        padding: 8px 16px;
        border-radius: 6px;
        transition: all 0.3s ease;
        
        &:hover {
          background: rgba(123, 44, 255, 0.1);
        }
        
        &.router-link-active {
          background: linear-gradient(90deg, #7B2CFF, #C76EFF);
          color: white;
        }
      }
    }
    
    .nav-user .user-info {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      padding: 8px 12px;
      border-radius: 6px;
      transition: all 0.3s ease;
      
      &:hover {
        background: rgba(248, 248, 248, 0.1);
      }
      
      .user-name {
        color: #f8f8f8;
        font-weight: 500;
      }
      
      .user-role {
        color: #C76EFF;
        font-size: 0.8rem;
        background: rgba(123, 44, 255, 0.1);
        padding: 2px 6px;
        border-radius: 4px;
      }
    }
  }
  
  .status-alert {
    margin-bottom: 20px;
  }
  
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 30px;
    
    h1 {
      background: linear-gradient(90deg, #7B2CFF, #C76EFF);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
      font-size: 1.8rem;
    }
    
    .header-actions {
      display: flex;
      gap: 15px;
      align-items: center;
      
      .search-input {
        width: 250px;
        
        :deep(.el-input__wrapper) {
          background: rgba(248, 248, 248, 0.1);
          box-shadow: none;
          border-color: rgba(123, 44, 255, 0.3);
        }
        
        :deep(.el-input__inner) {
          color: #f8f8f8;
          background: transparent;
        }
        
        :deep(.el-input__prefix) {
          color: #C76EFF;
        }
      }
    }
  }
  
  .filter-panel {
    background: rgba(248, 248, 248, 0.05);
    border-radius: 12px;
    padding: 20px;
    margin-bottom: 30px;
    backdrop-filter: blur(8px);
    
    .filter-section {
      margin-bottom: 20px;
      
      h3 {
        margin-bottom: 10px;
        color: #C76EFF;
        font-size: 1.1rem;
      }
      
      .tag-list {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        
        :deep(.el-tag) {
          cursor: pointer;
          transition: all 0.3s ease;
          background: rgba(248, 248, 248, 0.08);
          color: #f8f8f8;
          
          &.active, &.highlight {
            background: linear-gradient(90deg, #7B2CFF, #C76EFF);
            color: white;
          }
          
          &:hover {
            background: rgba(123, 44, 255, 0.2);
          }
        }
      }
      
      :deep(.el-radio) {
        color: #f8f8f8;
        margin-right: 20px;
        
        &:last-child {
          margin-right: 0;
        }
      }
      
      :deep(.el-radio__input.is-checked .el-radio__inner) {
        background-color: #7B2CFF;
        border-color: #7B2CFF;
      }
      
      :deep(.el-radio__input.is-checked + .el-radio__label) {
        color: #C76EFF;
      }
    }
  }
  
  .gallery-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 25px;
    margin-bottom: 30px;
    
    .work-card {
      overflow: hidden;
      border-radius: 12px;
      background: rgba(248, 248, 248, 0.05);
      cursor: pointer;
      transition: all 0.3s ease;
      
      &:hover {
        transform: translateY(-5px);
        box-shadow: 0 10px 20px rgba(123, 44, 255, 0.2);
      }
      
      .work-image {
        position: relative;
        height: 250px;
        overflow: hidden;
        
        img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 0.5s ease;
        }
        
        .work-overlay {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0;
          transition: opacity 0.3s ease;
          
          .work-actions {
            display: flex;
            gap: 10px;
            
            .action-btn {
              background: rgba(248, 248, 248, 0.2);
              color: white;
              transition: all 0.3s ease;
              
              &:hover {
                background: linear-gradient(90deg, #7B2CFF, #C76EFF);
                transform: scale(1.1);
              }
              
              .el-icon.liked {
                color: #ffc53d;
              }
            }
          }
        }
        
        .work-stats {
          position: absolute;
          bottom: 10px;
          left: 10px;
          display: flex;
          gap: 15px;
          color: white;
          font-size: 0.8rem;
          opacity: 0.8;
          
          span {
            display: flex;
            align-items: center;
            gap: 3px;
          }
        }
        
        &:hover img {
          transform: scale(1.05);
        }
        
        &:hover .work-overlay {
          opacity: 1;
        }
      }
      
      .work-info {
        padding: 15px;
        
        h3 {
          margin-bottom: 5px;
          color: #f8f8f8;
          font-size: 1.1rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        
        .work-author {
          color: #aaa;
          margin-bottom: 10px;
          font-size: 0.9rem;
        }
        
        .work-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
          
          :deep(.el-tag) {
            cursor: pointer;
            background: rgba(123, 44, 255, 0.2);
            color: #C76EFF;
            border: none;
            transition: all 0.3s ease;
            
            &:hover {
              background: linear-gradient(90deg, #7B2CFF, #C76EFF);
              color: white;
            }
          }
        }
      }
    }
  }
  
  .pagination {
    display: flex;
    justify-content: center;
    margin-top: 20px;
    
    :deep(.el-pagination) {
      color: #f8f8f8;
    }
    
    :deep(.el-pager li) {
      color: #f8f8f8;
      background: rgba(248, 248, 248, 0.1);
      
      &.active {
        color: #C76EFF;
        font-weight: bold;
        background: rgba(123, 44, 255, 0.2);
      }
      
      &:hover {
        color: #C76EFF;
      }
    }
    
    :deep(.el-pagination__prev, .el-pagination__next) {
      color: #f8f8f8;
      background: rgba(248, 248, 248, 0.1);
      
      &:hover {
        color: #C76EFF;
        border-color: #C76EFF;
      }
      
      &.is-disabled {
        opacity: 0.5;
      }
    }
    
    :deep(.el-pagination__total) {
      color: #f8f8f8;
    }
    
    :deep(.el-pagination__sizes) :deep(.el-input__wrapper) {
      background: rgba(248, 248, 248, 0.1);
      
      .el-input__inner {
        color: #f8f8f8;
      }
    }
  }
  
  .gradient-btn {
    background: linear-gradient(90deg, #7B2CFF, #C76EFF);
    color: white;
    border: none;
    border-radius: 24px;
    
    &:hover {
      background: linear-gradient(90deg, #6A1FFF, #B65EFF);
      color: white;
      box-shadow: 0 4px 12px rgba(123, 44, 255, 0.4);
    }
    
    &.liked {
      background: linear-gradient(90deg, #FF6B6B, #FF9E6B);
      
      &:hover {
        background: linear-gradient(90deg, #FF5252, #FF8A4C);
      }
    }
    
    &.copy-btn {
      margin-top: 10px;
    }
  }
}

:deep(.work-detail-dialog) {
  background: #1e1e1e;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  
  .el-dialog__header {
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    padding: 15px 20px;
    margin: 0;
    
    .el-dialog__title {
      color: #f8f8f8;
      font-size: 1.2rem;
    }
    
    .el-dialog__headerbtn .el-dialog__close {
      color: #f8f8f8;
    }
  }
  
  .el-dialog__body {
    padding: 20px;
    color: #f8f8f8;
  }
  
  .work-detail {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 30px;
    
    .detail-image img {
      width: 100%;
      border-radius: 8px;
      margin-bottom: 15px;
    }
    
    .image-actions {
      display: flex;
      gap: 10px;
      justify-content: center;
    }
    
    .detail-info .info-header {
      margin-bottom: 20px;
      
      h2 {
        margin-bottom: 5px;
        color: #f8f8f8;
      }
      
      .author {
        color: #C76EFF;
        margin-bottom: 5px;
        font-size: 1rem;
      }
      
      .create-time {
        color: #aaa;
        font-size: 0.9rem;
      }
    }
    
    .info-stats {
      display: flex;
      gap: 20px;
      margin-bottom: 20px;
      padding-bottom: 20px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      
      .stat-item {
        display: flex;
        align-items: center;
        gap: 5px;
        color: #aaa;
        
        .el-icon {
          color: #C76EFF;
        }
      }
    }
    
    .info-tags {
      margin-bottom: 20px;
      
      h3 {
        margin-bottom: 10px;
        color: #f8f8f8;
      }
      
      .tags-list {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        
        :deep(.el-tag) {
          cursor: pointer;
          background: rgba(123, 44, 255, 0.2);
          color: #C76EFF;
          border: none;
          
          &:hover {
            background: linear-gradient(90deg, #7B2CFF, #C76EFF);
            color: white;
          }
        }
      }
    }
    
    .info-description, .info-prompt {
      margin-bottom: 20px;
      
      h3 {
        margin-bottom: 10px;
        color: #f8f8f8;
      }
      
      p {
        color: #ddd;
        line-height: 1.6;
      }
    }
    
    .info-prompt :deep(.el-textarea__inner) {
      background: rgba(248, 248, 248, 0.05);
      color: #f8f8f8;
      border: 1px solid rgba(255, 255, 255, 0.1);
      resize: none;
    }
  }
}

:deep(.logout-dialog) {
  background: #1e1e1e;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  
  .el-dialog__header {
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    padding: 15px 20px;
    
    .el-dialog__title {
      color: #f8f8f8;
    }
    
    .el-dialog__headerbtn .el-dialog__close {
      color: #f8f8f8;
    }
  }
  
  .el-dialog__body {
    color: #f8f8f8;
    padding: 20px;
  }
  
  .el-dialog__footer {
    border-top: 1px solid rgba(255, 255, 255, 0.1);
    padding: 15px 20px;
    
    .dialog-footer {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
  }
}

@media (max-width: 968px) {
  .gallery-container {
    padding: 10px;
    
    .top-navbar {
      flex-direction: column;
      gap: 15px;
      align-items: flex-start;
      
      .nav-menu {
        flex-wrap: wrap;
        width: 100%;
      }
      
      .nav-user, .nav-auth {
        align-self: flex-end;
        margin-top: 10px;
      }
    }
    
    .header {
      flex-direction: column;
      gap: 15px;
      align-items: flex-start;
      
      .header-actions {
        width: 100%;
        flex-wrap: wrap;
        
        .search-input {
          width: 100%;
        }
      }
    }
    
    .gallery-grid {
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: 15px;
    }
  }
  
  :deep(.work-detail-dialog) {
    width: 95% !important;
    
    .work-detail {
      grid-template-columns: 1fr !important;
    }
  }
}

@media (max-width: 480px) {
  .gallery-container .gallery-grid {
    grid-template-columns: 1fr;
  }
  
  .filter-panel {
    padding: 10px;
    
    .filter-section h3 {
      font-size: 1rem;
    }
  }
}
</style>