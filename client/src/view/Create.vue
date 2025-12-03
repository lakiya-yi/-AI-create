<template>
  <div class="create-container">
    <div class="create-header">
      <h1>创作中心</h1>
      <div class="header-actions">
        <el-button class="gradient-btn" @click="$router.push('/gallery')">
          返回广场
        </el-button>
      </div>
    </div>

    <div class="create-content">
      <div class="prompt-section glass-card">
        <h2>提示词输入</h2>
        <el-input
          v-model="prompt"
          type="textarea"
          :rows="4"
          placeholder="描述您想要生成的图像内容，越详细越好..."
          resize="none"
          maxlength="500"
          show-word-limit
        />
        
        <div class="reference-image-section" v-if="referenceImage">
          <h3>参考图片</h3>
          <div class="reference-image-container">
            <img :src="referenceImage" alt="参考图片" class="reference-image" />
            <el-button 
              class="remove-reference-btn" 
              @click="removeReferenceImage"
              type="danger" 
              size="small"
              circle
            >
              <el-icon><Close /></el-icon>
            </el-button>
          </div>
        </div>
        
        <div class="prompt-suggestions">
          <h3>智能推荐</h3>
          <div class="suggestion-tags">
            <el-tag
              v-for="(suggestion, index) in suggestions"
              :key="index"
              @click="applySuggestion(suggestion)"
              effect="plain"
            >
              {{ suggestion }}
            </el-tag>
          </div>
        </div>

        <div class="advanced-options">
          <h3 @click="showAdvanced = !showAdvanced" class="advanced-toggle">
            高级设置 
            <el-icon :class="{ 'rotate-180': showAdvanced }">
              <ArrowDown />
            </el-icon>
          </h3>
          <div v-if="showAdvanced" class="options-content">
            <el-form :model="advancedForm" label-width="120px" size="medium">
              <el-form-item label="风格选择" required>
                <el-select v-model="advancedForm.style" placeholder="选择图像风格">
                  <el-option
                    v-for="item in styleOptions"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="画布尺寸" required>
                <el-radio-group v-model="advancedForm.size">
                  <el-radio label="512x512">512x512</el-radio>
                  <el-radio label="768x512">768x512</el-radio>
                  <el-radio label="1024x1024">1024x1024</el-radio>
                </el-radio-group>
              </el-form-item>
              <el-form-item label="生成数量" required>
                <el-slider 
                  v-model="advancedForm.count" 
                  :min="1" 
                  :max="4" 
                  show-input 
                  :input-size="'small'"
                />
              </el-form-item>
            </el-form>
          </div>
        </div>
      </div>

      <div class="generate-section">
        <el-button 
          class="glow-btn generate-btn" 
          :loading="generating" 
          @click="generateImage"
          type="primary"
          :disabled="!prompt.trim()"
        >
          <template #loading>
            <el-icon class="el-icon--loading"></el-icon>
            <span>生成中...</span>
          </template>
          <span v-if="!generating">生成图像</span>
        </el-button>

        <div v-if="generating" class="loading-preview">
          <el-skeleton :count="advancedForm.count" type="image" />
        </div>

        <div v-if="resultImages.length > 0 && !generating" class="result-preview">
          <h3>生成结果</h3>
          <div class="result-images-grid">
            <div class="result-image" v-for="(image, index) in resultImages" :key="index">
              <img 
                :src="image" 
                :alt="`生成结果 ${index + 1}`" 
                class="generated-img"
                @error="handleImageError(index)"
              />
              <div class="result-actions">
                <el-button 
                  class="gradient-btn" 
                  @click="saveWork(image)"
                  size="small"
                >
                  <el-icon><Star /></el-icon>
                  保存作品
                </el-button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage, ElSkeleton } from 'element-plus'
import { ArrowDown, Download, Star } from '@element-plus/icons-vue'

// 状态管理
const router = useRouter()
const route = useRoute()
const prompt = ref('')
const referenceImage = ref('')
const suggestions = ref([
  "北欧极简风雪山，晨雾朦胧，8K超写实细节",
  "赛博朋克城市夜景，霓虹灯光，未来科技感",
  "梦幻森林，荧光植物，神秘氛围，数字艺术",
  "复古蒸汽朋克机械，精细细节，黄铜质感"
])
const showAdvanced = ref(false)
const generating = ref(false)
const resultImages = ref([])  // 存储生成的图片URL数组
const fallbackImage = ref('https://via.placeholder.com/200?text=加载失败') // 图片加载失败兜底

// 高级设置表单数据
const advancedForm = reactive({
  style: 'realistic',
  size: '1024x1024', // 与后端默认尺寸匹配
  count: 1
})

// 风格选项列表
const styleOptions = [
  { value: 'realistic', label: '写实风格' },
  { value: 'anime', label: '动漫风格' },
  { value: 'cyberpunk', label: '赛博朋克' },
  { value: 'oil-painting', label: '油画风格' },
  { value: 'pixel-art', label: '像素艺术' }
]

// 组件挂载时初始化
onMounted(() => {
  fetchCurrentUser()
  // 从URL参数获取预设提示词
  if (route.query.prompt && typeof route.query.prompt === 'string') {
    prompt.value = decodeURIComponent(route.query.prompt)
  }
})

// 监听提示词变化，动态更新推荐标签
watch(prompt, (newVal) => {
  if (!newVal.trim()) {
    suggestions.value = [
      "北欧极简风雪山，晨雾朦胧，8K超写实细节",
      "赛博朋克城市夜景，霓虹灯光，未来科技感",
      "梦幻森林，荧光植物，神秘氛围，数字艺术",
      "复古蒸汽朋克机械，精细细节，黄铜质感"
    ]
    return
  }

  // 防抖处理
  const timer = setTimeout(() => {
    if (newVal.includes('雪山')) {
      suggestions.value = [
        "北欧极简风雪山，晨雾朦胧，8K超写实细节",
        "喜马拉雅山脉，日照金山，壮观景象",
        "阿尔卑斯山滑雪场景，动态感，冬季运动"
      ]
    } else if (newVal.includes('城市')) {
      suggestions.value = [
        "赛博朋克城市夜景，霓虹灯光，未来科技感",
        "未来都市，飞行汽车，高科技建筑",
        "复古未来主义城市，混合时代风格"
      ]
    } else if (newVal.includes('森林')) {
      suggestions.value = [
        "梦幻森林，荧光植物，神秘氛围，数字艺术",
        "原始热带雨林，丰富植被，生物多样性",
        "秋日森林，金黄落叶，阳光穿透树冠"
      ]
    }
  }, 300)

  return () => clearTimeout(timer)
})

// 检查用户登录状态
const fetchCurrentUser = async () => {
  try {
    const response = await fetch('http://localhost:3000/api/users/current', {
      method: 'GET',
      credentials: 'include', // 携带cookie维持会话
      headers: { 'Content-Type': 'application/json' },
      timeout: 5000
    });

    if (!response.ok) throw new Error(`状态码: ${response.status}`);
    const result = await response.json();
    console.log('当前登录用户:', result); 
  } catch (error) {
    console.error('获取用户状态失败:', error);
    ElMessage.warning('请先登录后使用创作功能')
    router.push('/login?redirect=' + encodeURIComponent(route.fullPath))
  }
};

// 应用推荐提示词
const applySuggestion = (suggestion) => {
  if (typeof suggestion === 'string') {
    prompt.value = suggestion
    document.querySelector('.el-textarea__inner')?.focus()
  }
}

// 生成图片核心逻辑 - 与后端GET接口匹配
const generateImage = async () => {
  // 输入验证
  if (!prompt.value.trim()) {
    ElMessage.warning('请输入有效的提示词（不能为空）')
    return
  }

  generating.value = true
  resultImages.value = []
  
  try {
    // 如果有参考图片，使用POST接口
    if (referenceImage.value) {
      const apiUrl = `http://localhost:3000/ai/generate-from-image`
      
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 60000) // 60秒超时

      const response = await fetch(apiUrl, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageUrl: referenceImage.value,
          prompt: prompt.value.trim(),
          size: advancedForm.size
        }),
        signal: controller.signal
      })

      clearTimeout(timeoutId)

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || `请求失败: ${response.statusText}`)
      }

      // 处理后端返回的图片URL
      if (data.imageUrl) {
        resultImages.value = [data.imageUrl]
        ElMessage.success(data.message || '图片生成成功！')
      } else {
        throw new Error('图片生成失败：未获取到有效图片地址')
      }
    } else {
      // 后端是GET接口，使用URL参数传递prompt
      const encodedPrompt = encodeURIComponent(prompt.value.trim())
      const apiUrl = `http://localhost:3000/ai/make/${encodedPrompt}`
      
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 60000) // 60秒超时

      const response = await fetch(apiUrl, {
        method: 'GET', // 匹配后端的GET路由
        credentials: 'include', // 跨域携带cookie
        signal: controller.signal
      })

      clearTimeout(timeoutId)

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || `请求失败: ${response.statusText}`)
      }

      // 处理后端返回的图片URL
      if (data.imageUrl) {
        resultImages.value = [data.imageUrl]
        ElMessage.success(data.message || '图片生成成功！')
      } else {
        throw new Error('图片生成失败：未获取到有效图片地址')
      }
    }
  } catch (error) {
    console.error('图片生成失败:', error)
    if (error.name === 'AbortError') {
      ElMessage.error('生成超时（超过60秒），请尝试简化提示词')
    } else {
      ElMessage.error(`生成失败: ${error.message || '发生未知错误'}`)
    }
  } finally {
    generating.value = false
  }
}

// 下载图片功能
const downloadImage = async (imageUrl) => {
  if (!imageUrl) {
    ElMessage.warning('没有可下载的图片')
    return
  }

  try {
    const response = await fetch(imageUrl, { 
      credentials: 'include',
      mode: 'cors'
    })
    if (!response.ok) throw new Error('图片资源获取失败')

    const blob = await response.blob()
    const blobUrl = URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.href = blobUrl
    const fileName = `ai-generated-${Date.now()}.png`
    link.download = fileName
    document.body.appendChild(link)
    link.click()

    // 清理资源
    document.body.removeChild(link)
    URL.revokeObjectURL(blobUrl)

    ElMessage.success('图片下载已开始')
  } catch (error) {
    console.error('图片下载失败:', error)
    ElMessage.error(`下载失败: ${error.message || '无法获取图片资源'}`)
  }
}

// 保存作品到数据库 - 与后端save接口匹配
const saveWork = async (imageUrl) => {
  if (!imageUrl) {
    ElMessage.warning('没有可保存的作品')
    return
  }

  try {
    // 数据验证
    if (!prompt.value.trim()) {
      throw new Error('提示词不能为空，无法保存作品')
    }

    // 构造与后端匹配的数据结构
    const workData = {
      title: prompt.value.trim().substring(0, 20) + (prompt.value.length > 20 ? '...' : ''),
      imageUrl: imageUrl,
      created_at: new Date(),
      tags: [advancedForm.style],
      prompt: prompt.value.trim(),
      size: advancedForm.size,
      count: advancedForm.count
    }

    // 发送到后端保存接口
    const apiUrl = 'http://localhost:3000/ai/save';
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include', // 携带登录态
      body: JSON.stringify({
        ...workData,
        imageUrl: imageUrl // 确保传递正确的图片URL
      })
    })

    // 处理响应
    const contentType = response.headers.get('content-type')
    let data
    if (contentType && contentType.includes('application/json')) {
      data = await response.json()
    } else {
      const html = await response.text()
      throw new Error(`接口错误: ${html.substring(0, 100)}`)
    }

    if (!response.ok) {
      throw new Error(data.message || '保存到服务器失败')
    }

    ElMessage.success('作品已成功保存到个人中心！')
  } catch (error) {
    console.error('保存作品失败:', error)
    // 本地备份
    const existingWorks = JSON.parse(localStorage.getItem('userWorks') || '[]')
    const isDuplicate = existingWorks.some(work => work.imageUrl === imageUrl)
    if (!isDuplicate) {
      existingWorks.push({
        ...workData,
        created_at: new Date()
      })
      localStorage.setItem('userWorks', JSON.stringify(existingWorks))
    }
    ElMessage.warning(`服务器保存失败: ${error.message || '未知错误'}，已为您保存到本地`)
  }
}

// 移除参考图片
const removeReferenceImage = () => {
  referenceImage.value = ''
}

// 图片加载失败处理
const handleImageError = (index) => {
  if (resultImages.value[index]) {
    resultImages.value[index] = fallbackImage.value
  }
  ElMessage.warning(`第 ${index + 1} 张图片加载失败，已显示备用图`)
}
</script>

<style lang="scss" scoped>
.create-container {
  padding: 20px;
  max-width: 1200px;
  margin: 0 auto;
  background-color: #121212;
  
  .create-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 30px;
    
    h1 {
      background: linear-gradient(90deg, #7B2CFF, #C76EFF);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
      font-size: 2rem;
      font-weight: 700;
    }
  }
  
  .create-content {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 30px;
    
    .glass-card {
      background: rgba(255, 255, 255, 0.05);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border-radius: 16px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }
    
    .prompt-section {
      padding: 25px;
      
      h2 {
        margin-bottom: 15px;
        color: #f8f8f8;
        font-size: 1.3rem;
      }
      
      .reference-image-section {
        margin-top: 20px;
        
        h3 {
          margin-bottom: 10px;
          color: #C76EFF;
          font-size: 1.1rem;
        }
        
        .reference-image-container {
          position: relative;
          display: inline-block;
          
          .reference-image {
            max-width: 200px;
            max-height: 200px;
            border-radius: 8px;
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
          }
          
          .remove-reference-btn {
            position: absolute;
            top: -10px;
            right: -10px;
          }
        }
      }
      
      :deep(.el-textarea__inner) {
        background: rgba(248, 248, 248, 0.05);
        color: #f8f8f8;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        transition: all 0.3s ease;
        
        &::placeholder {
          color: #888;
        }
        
        &:focus {
          border-color: #C76EFF;
          box-shadow: 0 0 0 2px rgba(199, 110, 255, 0.2);
        }
      }
      
      .prompt-suggestions {
        margin-top: 20px;
        
        h3 {
          margin-bottom: 10px;
          color: #C76EFF;
          font-size: 1.1rem;
        }
        
        .suggestion-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          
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
      
      .advanced-options {
        margin-top: 20px;
        
        .advanced-toggle {
          display: flex;
          align-items: center;
          color: #C76EFF;
          cursor: pointer;
          font-size: 1.1rem;
          transition: color 0.3s ease;
          
          &:hover {
            color: #a855f7;
          }
          
          :deep(.el-icon) {
            margin-left: 10px;
            transition: transform 0.3s ease;
          }
        }
        
        .rotate-180 {
          transform: rotate(180deg);
        }
        
        .options-content {
          margin-top: 15px;
          padding-top: 15px;
          border-top: 1px dashed rgba(255, 255, 255, 0.1);
          
          :deep(.el-form-item__label) {
            color: #f8f8f8;
          }
          
          :deep(.el-select .el-input__wrapper) {
            background: rgba(248, 248, 248, 0.05);
            box-shadow: none;
            border-color: rgba(255, 255, 255, 0.1);
            
            &:focus-within {
              border-color: #C76EFF;
            }
          }
          
          :deep(.el-input__inner) {
            color: #f8f8f8;
          }
          
          :deep(.el-radio) {
            color: #f8f8f8;
            margin-right: 15px;
            
            &:hover .el-radio__label {
              color: #C76EFF;
            }
          }
          
          :deep(.el-radio__input.is-checked .el-radio__inner) {
            background-color: #C76EFF;
            border-color: #C76EFF;
          }
          
          :deep(.el-slider__runway) {
            background-color: rgba(255, 255, 255, 0.1);
          }
          
          :deep(.el-slider__bar) {
            background-color: #C76EFF;
          }
          
          :deep(.el-slider__button) {
            background-color: #C76EFF;
            border-color: #C76EFF;
          }
        }
      }
    }
    
    .generate-section {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      padding-top: 25px;
      
      .glow-btn {
        background: linear-gradient(90deg, #7B2CFF, #C76EFF);
        border: none;
        transition: all 0.3s ease;
        box-shadow: 0 0 15px rgba(199, 110, 255, 0.4);
        
        &:hover {
          background: linear-gradient(90deg, #6d28d9, #a855f7);
          box-shadow: 0 0 20px rgba(199, 110, 255, 0.6);
        }
        
        &:disabled {
          background: linear-gradient(90deg, #4b1d8b, #7e3fc4);
          box-shadow: none;
          cursor: not-allowed;
        }
      }
      
      .generate-btn {
        padding: 15px 40px;
        font-size: 1.2rem;
        border-radius: 30px;
        margin-bottom: 30px;
      }
      
      .loading-preview {
        width: 100%;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 20px;
        
        :deep(.el-skeleton) {
          border-radius: 12px;
          height: 200px;
        }
      }
      
      .result-preview {
        text-align: center;
        width: 100%;
        
        h3 {
          margin-bottom: 15px;
          color: #f8f8f8;
          font-size: 1.2rem;
        }
        
        .result-images-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 20px;
          width: 100%;
        }
        
        .result-image {
          background: rgba(255, 255, 255, 0.03);
          padding: 15px;
          border-radius: 12px;
          transition: transform 0.3s ease;
          
          &:hover {
            transform: translateY(-5px);
          }
          
          .generated-img {
            max-width: 100%;
            border-radius: 8px;
            margin-bottom: 15px;
            object-fit: cover;
            height: 200px;
            background-color: rgba(255, 255, 255, 0.05);
          }
          
          .result-actions {
            display: flex;
            gap: 10px;
            justify-content: center;
          }
        }
      }
    }
  }
}

@media (max-width: 968px) {
  .create-content {
    grid-template-columns: 1fr !important;
  }
  
  .create-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 15px;
    
    .header-actions {
      width: 100%;
      display: flex;
      justify-content: flex-end;
    }
  }
  
  .generate-section {
    padding-top: 0 !important;
  }
}

@media (max-width: 576px) {
  .create-container {
    padding: 15px 10px;
  }
  
  .prompt-section {
    padding: 15px !important;
  }
  
  .result-images-grid {
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)) !important;
  }
  
  .generated-img {
    height: 150px !important;
  }
}
</style>
