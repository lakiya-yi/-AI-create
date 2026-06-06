# 轻量AI创作平台

## 项目简介

轻量AI创作平台是一个基于 Vue 3 和 Express 的全栈AI应用，提供AI绘画、AI视频生成和AI对话交流功能。该项目采用前后端分离架构，部署简单，适合学生毕业设计或二次开发。

主要功能包括：
- **AI图像生成**（文生图、图生图）
- **AI视频生成**（文生视频、图生视频）
- **AI对话交流**（支持流式输出、上下文记忆）
- **作品展示与管理**（图片/视频作品广场、个人作品管理）
- **用户权限系统**（普通用户/管理员角色）
- **智能推荐**（基于用户行为的作品推荐）
- **数据统计**（关键词统计、作品热度分析）

## 技术架构

### 前端技术栈
- Vue 3 (Composition API)
- Element Plus UI 组件库
- Pinia 状态管理
- Vite 构建工具
- Vue Router 路由管理
- Axios HTTP 客户端
- ECharts 数据可视化
- Sass 预处理器

### 后端技术栈
- Node.js + Express.js
- MySQL 数据库
- OpenAI SDK（兼容 Agnes AI / 火山方舟等 OpenAI 格式 API）
- Express-Session 身份认证
- Multer 文件上传（图片/视频持久化存储）
- dotenv 环境变量管理

### 数据库设计
- `users` — 用户信息表
- `works` — AI 作品表（支持图片/视频）
- `ai_chat_history` — AI 对话历史表
- `keywords_stats` — 关键词统计表
- `work_views` — 作品浏览记录表

## 功能模块

### 1. 用户系统
- 用户注册 / 登录
- 权限管理（普通用户 / 管理员）
- Session 会话保持（有效期 1 天）
- 个人资料管理

### 2. AI 绘画功能
- **文生图**：输入提示词生成图像
- **图生图**：上传参考图，AI 分析后基于参考特征生成新图
- 支持多种尺寸（1024x1024 等）
- 作品保存与管理
- 作品编辑（标题、描述、标签、公开状态）

### 3. AI 视频功能
- **文生视频**：输入提示词生成视频
- **图生视频**：上传参考图生成视频
- 支持自定义分辨率（默认 1280x720）
- 支持自定义时长（3~10 秒）
- 异步任务查询机制

### 4. AI 对话功能
- 智能问答（基于大语言模型）
- 流式输出（SSE 实时响应）
- 对话历史记录与上下文记忆
- 历史问题缓存复用

### 5. 作品展示
- 作品广场（公开作品浏览，不足 20 条时自动补充演示数据）
- 我的作品（个人作品管理）
- 作品搜索与筛选
- 作品下载（支持图片/视频）
- 智能推荐（基于用户标签偏好的个性化推荐）

### 6. 管理后台
- 用户管理（查看、编辑、删除用户）
- 数据统计（用户总数、作品总数、今日新增）
- 关键词热度统计

## 项目结构

```
lightweight-ai-pioneer/
├── client/                    # 前端项目
│   ├── src/
│   │   ├── api/               # API 接口封装
│   │   ├── router/            # 路由配置
│   │   ├── stores/            # Pinia 状态管理
│   │   ├── views/             # 页面组件
│   │   │   ├── Admin.vue      # 管理后台
│   │   │   ├── Chat.vue       # AI 对话
│   │   │   ├── Create.vue     # AI 创作中心
│   │   │   ├── Gallery.vue    # 作品广场
│   │   │   ├── Login.vue      # 登录/注册
│   │   │   └── MyWorks.vue    # 我的作品
│   │   ├── App.vue            # 根组件
│   │   ├── Layout.vue         # 布局组件
│   │   └── main.js            # 入口文件
│   ├── index.html
│   ├── package.json
│   └── vite.config.js         # Vite 配置
│
├── backen/                    # 后端项目
│   ├── config/
│   │   └── ai.js              # AI API 配置
│   ├── data/
│   │   └── app.db             # SQLite 数据库（开发用）
│   ├── router/
│   │   ├── index.js           # 用户/作品/管理 API 路由
│   │   └── image.js           # AI 生成/对话 API 路由
│   ├── uploads/               # 上传文件存储目录
│   ├── .env                   # 环境变量配置
│   ├── conn.js                # 数据库连接
│   ├── package.json
│   └── server.js              # 服务入口
│
├── optimized_database.sql     # MySQL 数据库初始化脚本
├── LICENSE
└── README.md
```

## 安装部署

### 环境要求
- Node.js v22.18.0+
- MySQL 5.7+（或使用内置 SQLite）
- Agnes AI / 火山方舟 / 其他 OpenAI 格式 API Key

### 1. 克隆项目

```bash
git clone <repository-url>
cd lightweight-ai-pioneer
```

### 2. 数据库初始化

**方式一：MySQL（推荐生产环境）**

1. 创建 MySQL 数据库：
   ```sql
   CREATE DATABASE ai_drawing CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. 执行初始化脚本：
   ```bash
   mysql -u root -p ai_drawing < optimized_database.sql
   ```

3. 配置数据库连接：编辑 `backen/.env` 文件

**方式二：SQLite（开发测试）**

项目已内置 SQLite 支持，无需额外配置。

### 3. 配置 AI API

编辑 `backen/.env` 文件：

```env
# 数据库配置（MySQL）
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=你的密码
DB_DATABASE=ai_drawing
DB_CONNECTION_LIMIT=10

# AI API 配置
AI_BASE_URL=https://apihub.agnes-ai.com/v1
AI_API_KEY=sk-你的API密钥
AI_CHAT_MODEL=agnes-2.0-flash
AI_IMAGE_MODEL=agnes-image-2.0-flash
AI_VIDEO_MODEL=agnes-video-v2.0
```

> 支持的 AI 服务商：Agnes AI、火山方舟、OpenAI 及任何兼容 OpenAI API 格式的服务商。

### 4. 后端部署

```bash
cd backen
npm install
npm start
```

后端服务默认运行在 `http://localhost:3000`

### 5. 前端部署

```bash
cd client
npm install
npm run dev
```

前端开发服务器默认运行在 `http://localhost:5174`

### 6. 生产构建

```bash
cd client
npm run build
```

构建产物位于 `client/dist/` 目录，可部署到任意静态服务器。

## 使用说明

### 首次使用
1. 启动前后端服务
2. 访问前端页面 `http://localhost:5174`
3. 注册新用户或使用已有账号登录
4. 开始 AI 创作之旅

### 核心功能操作

| 功能 | 操作路径 | 说明 |
|------|----------|------|
| **AI 绘画** | 创作中心 → 文生图/图生图 | 输入提示词生成图像，支持参考图 |
| **AI 视频** | 创作中心 → 文生视频/图生视频 | 输入提示词生成视频，支持自定义尺寸和时长 |
| **AI 对话** | AI 助手 | 与 AI 进行智能交流，支持流式响应 |
| **作品管理** | 我的作品 | 查看、编辑、删除个人作品 |
| **作品浏览** | 作品广场 | 浏览公开作品，支持下载 |
| **管理后台** | 管理员可见 | 用户管理、数据统计 |

## API 接口概览

### 用户相关
- `POST /api/user/login` — 用户登录
- `POST /api/user/regist` — 用户注册
- `POST /api/logout` — 用户登出
- `GET /api/users/current` — 获取当前登录用户
- `GET /api/users` — 获取用户列表（管理员）
- `PUT /api/update/:id` — 更新用户信息（管理员）
- `GET /api/del/:id` — 删除用户（管理员）

### 作品相关
- `GET /api/works` — 获取公开作品列表
- `GET /api/mywork` — 获取当前用户作品
- `PUT /api/works/:id` — 更新作品信息
- `GET /api/work-del/:id` — 删除作品
- `POST /api/works/:id/download` — 下载作品
- `POST /ai/save` — 保存 AI 生成作品

### AI 生成
- `GET /ai/make/:prompt` — 文生图
- `POST /ai/generate-from-image` — 图生图
- `POST /ai/generate-video` — 生成视频任务
- `GET /ai/generate-video/:taskId` — 查询视频任务状态
- `GET /ai/download-media` — 代理下载媒体资源

### AI 对话
- `GET /ai/chat/query/:question` — 普通对话
- `GET /ai/chat/stream/:question` — 流式对话（SSE）
- `GET /ai/history` — 获取对话历史
- `GET /ai/answer` — 获取最后一次回答

### 数据统计
- `GET /api/stats` — 平台统计数据（管理员）
- `GET /ai/keywords/stats` — 关键词热度统计
- `GET /ai/recommendations` — 智能推荐作品

## 开发指南

### 代码规范
- 前端采用 Vue 3 Composition API + `<script setup>` 语法
- 后端遵循 Express.js RESTful API 最佳实践
- 数据库操作使用参数化查询防止 SQL 注入
- 异步操作统一使用 `async/await`

### 扩展开发建议
- 添加新的 AI 模型支持（修改 `backen/config/ai.js`）
- 增加作品评论/点赞系统
- 实现用户关注与私信功能
- 添加数据可视化报表（ECharts）
- 接入更多 AI 服务商

## 常见问题

### 1. 前端无法连接后端
- 检查后端服务是否已启动（`http://localhost:3000`）
- 确认 `server.js` 中的 CORS 配置允许前端地址

### 2. AI 功能无法使用
- 检查 `.env` 中的 `AI_API_KEY` 和 `AI_BASE_URL` 是否正确
- 确认 API 账户余额充足
- 查看后端控制台错误日志

### 3. 图片/视频无法显示
- 检查 `backen/uploads/` 目录是否有读写权限
- 确认后端静态文件服务正常运行
- 检查网络连接和防火墙设置

### 4. 登录失败
- 检查用户名密码是否正确
- 确认数据库连接配置无误
- 查看浏览器控制台网络请求状态

### 5. 视频生成报错
- 图生视频需要配置 `PUBLIC_APP_BASE_URL` 为公网可访问地址
- 或使用文生视频模式（无需参考图）
- 检查视频服务是否繁忙，稍后重试

## 贡献指南

1. Fork 本仓库
2. 创建功能分支 (`git checkout -b feature/xxx`)
3. 提交代码更改 (`git commit -m "feat: xxx"`)
4. 推送分支 (`git push origin feature/xxx`)
5. 发起 Pull Request

## 许可证

MIT License

## 联系方式

如有问题，请提交 Issue 或联系项目维护者。
