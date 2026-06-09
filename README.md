# 轻量AI创作平台 (Lightweight AI Pioneer)

## 项目简介

轻量AI创作平台是一个基于 **Vue 3** + **Express** + **SQLite** 的全栈AI应用，提供AI绘画、AI视频生成、AI对话交流和AI短剧创作功能。支持 **浏览器端** 和 **Electron桌面端** 两种运行方式，部署简单，适合学生毕业设计或二次开发。

主要功能包括：
- **AI图像生成**（文生图、图生图）
- **AI视频生成**（文生视频、图生视频，异步任务轮询）
- **AI对话交流**（支持流式 SSE 输出、上下文记忆、Markdown 渲染）
- **AI短剧创作**（项目管理、章节生成、分镜头、角色/场景资产管理）
- **作品展示与管理**（图片/视频作品广场、个人作品管理）
- **用户权限系统**（普通用户/管理员角色）
- **智能推荐**（基于标签的个性化推荐，匿名用户热度推荐）
- **数据统计**（关键词热度、平台数据统计看板）
- **桌面应用**（Electron 42.x 封装，支持 Windows 安装包与自动更新）

## 技术架构

### 前端技术栈
- Vue 3 (Composition API, `<script setup>`)
- Element Plus UI 组件库 + Icons
- Pinia 状态管理
- Vite 7.x 构建工具
- Vue Router 4 路由管理
- Axios HTTP 客户端
- ECharts 6.x 数据可视化
- Sass 预处理器
- markdown-it + DOMPurify（Markdown 渲染与安全过滤）

### 后端技术栈
- Node.js 18+（推荐 v22）+ Express.js
- **SQLite**（默认，零配置，`node:sqlite` 内置驱动，自动建表与迁移）
- MySQL（可选，提供 `optimized_database.sql` 初始化脚本参考）
- OpenAI SDK（兼容 Agnes AI / 火山方舟等 OpenAI 格式 API）
- Express-Session 身份认证（Cookie 机制，24 小时有效期）
- dotenv 环境变量管理
- **Electron** 42.x（桌面应用壳）
- **electron-builder** + **electron-updater**（打包与自动更新）
- 密码加密使用 Node.js `crypto`（MD5 哈希）

### 数据库设计
- `users` — 用户信息表（含角色权限）
- `works` — AI 作品表（图片/视频，支持标签、点赞、浏览、下载计数与公开状态）
- `ai_chat_history` — AI 对话历史表（按 conversation_id 分组）
- `keywords_stats` — 关键词统计表
- `work_views` — 作品浏览记录表
- `short_drama_projects` — 短剧项目表
- `short_drama_chapters` — 短剧章节内容表
- `short_drama_outputs` — 短剧阶段输出表
- `short_drama_assets` — 短剧资产表（角色、场景、道具等）
- `short_drama_storyboards` — 短剧分镜头表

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
- 异步任务查询机制（轮询任务状态）

### 4. AI 短剧创作
- **项目管理**：创建、编辑、管理短剧项目（集数、时长、宽高比）
- **章节生成**：AI 辅助章节内容生成
- **分镜头（Storyboard）**：场景、动作、对话、镜头语言、提示词管理
- **资产管理**：角色、场景、道具等生成资产统一管理
- **阶段输出**：各阶段产出物记录与管理

### 5. AI 对话功能
- 智能问答（基于大语言模型）
- 流式输出（SSE 实时响应）
- 对话历史记录与上下文记忆
- 历史问题缓存复用
- 支持 Markdown 格式渲染（安全过滤）

### 6. 作品展示
- 作品广场（公开作品浏览，不足 20 条时自动补充演示数据）
- 我的作品（个人作品管理）
- 作品搜索与筛选
- 作品下载（支持图片/视频）
- 智能推荐（基于用户标签偏好的个性化推荐）

### 7. 管理后台
- 用户管理（查看、编辑、删除用户）
- 数据统计（用户总数、作品总数、今日新增）
- 关键词热度统计

## 项目结构

```
lightweight-ai-pioneer/
├── client/                        # 前端项目 (Vue 3 + Vite)
│   ├── src/
│   │   ├── api/                   # API 接口封装 (Axios)
│   │   ├── router/                # Vue Router 路由配置 + 鉴权守卫
│   │   ├── stores/                # Pinia 状态管理
│   │   ├── views/                 # 页面组件
│   │   │   ├── Admin.vue          # 管理后台 (ECharts 统计)
│   │   │   ├── Chat.vue           # AI 对话 (SSE 流式输出)
│   │   │   ├── Create.vue         # AI 创作中心
│   │   │   ├── Gallery.vue        # 作品广场
│   │   │   ├── Login.vue          # 登录/注册
│   │   │   ├── MyWorks.vue        # 我的作品
│   │   │   └── short-drama/       # 短剧创作页面
│   │   │       ├── ShortDramaEditor.vue
│   │   │       ├── ShortDramaForm.vue
│   │   │       ├── ShortDramaList.vue
│   │   │       ├── ShortDramaResults.vue
│   │   │       └── ShortDramaWorkflow.vue
│   │   ├── App.vue                # 根组件 (暗色主题 CSS 变量系统)
│   │   ├── Layout.vue             # 侧边栏布局组件
│   │   └── main.js                # 入口文件
│   ├── index.html
│   ├── package.json
│   └── vite.config.js             # Vite 配置 (端口 5174, 代理 /api /ai /uploads → :3000)
│
├── backen/                        # 后端项目 (Express + SQLite)
│   ├── config/
│   │   └── ai.js                  # AI 模型配置 (baseURL, apiKey, model name)
│   ├── data/
│   │   └── app.db                 # SQLite 数据库 (自动创建)
│   ├── router/
│   │   ├── index.js               # 用户/作品/管理 API 路由
│   │   ├── image.js               # AI 生成/对话 API 路由
│   │   └── short-drama.js         # 短剧创作 API 路由
│   ├── utils/
│   │   └── password.js            # MD5 密码加密工具
│   ├── views/                     # 前端构建产物 (生产环境)
│   │   ├── index.html
│   │   └── assets/
│   ├── uploads/                   # 上传文件存储目录
│   ├── dist/                      # Electron / 其他打包输出
│   │   └── win-unpacked/
│   │       └── Lightweight AI Pioneer.exe
│   ├── .env                       # 环境变量配置
│   ├── conn.js                    # SQLite 数据库连接 + Schema 迁移 + 种子数据
│   ├── runtime-paths.js           # 跨平台路径解析 (开发/Electron)
│   ├── server.js                  # Express 服务入口 (端口 3000)
│   ├── electron-main.js           # Electron 主进程 (窗口创建/自动更新/Express 生命周期)
│   ├── electron-preload.js        # 上下文桥接 (IPC: checkForUpdates)
│   ├── electron-builder.yml       # 打包配置 (NSIS, appId, 自动更新)
│   └── package.json
│
├── optimized_database.sql         # MySQL 数据库初始化脚本 (参考)
├── LICENSE                        # Apache License 2.0
└── README.md
```

## 安装部署

### 环境要求
- Node.js 18+（推荐 v22，需支持 `node:sqlite` 内置模块）
- SQLite（Node.js 22+ 内置 `node:sqlite`，无需额外安装）
- Agnes AI / 火山方舟 / 其他 OpenAI 格式 API Key
- [可选] Electron 打包环境（Windows）

### 1. 克隆项目

```bash
git clone https://gitee.com/in_320253062/lightweight-ai-pioneer.git
cd lightweight-ai-pioneer
```

### 2. 数据库初始化

项目使用 **SQLite**（`node:sqlite` 内置驱动），首次启动时自动在 `backen/data/app.db` 创建 Schema 并填充种子数据，**无需手动配置数据库**。

如需参考或迁移至 MySQL，提供了 `optimized_database.sql` 作为 MySQL Schema 参考脚本（需自行实现 MySQL 适配）。

### 3. 配置 AI API

编辑 `backen/.env` 文件：

```env
# AI API 配置
AI_BASE_URL=https://apihub.agnes-ai.com/v1
AI_API_KEY=sk-你的API密钥
AI_CHAT_MODEL=agnes-2.0-flash
AI_IMAGE_MODEL=agnes-image-2.0-flash
AI_VIDEO_MODEL=agnes-video-v2.0

# 图生视频需要配置公网可访问地址
PUBLIC_APP_BASE_URL=http://localhost:3000
```

> 支持的 AI 服务商：Agnes AI、火山方舟、OpenAI 及任何兼容 OpenAI API 格式的服务商。
>
> `AI_CHAT_MODEL` 同时也作为视觉模型（`AI_VISION_MODEL`）的默认值。

### 4. 启动后端服务

```bash
cd backen
npm install
npm start
```

后端服务默认运行在 `http://localhost:3000`

### 5. 启动前端开发服务器

```bash
cd client
npm install
npm run dev
```

前端开发服务器默认运行在 `http://localhost:5174`（CORS 和 Vite 代理均基于此端口配置）

### 6. 生产构建

```bash
cd client
npm run build
```

构建产物位于 `client/dist/`，可部署到任意静态服务器。也可将构建产物复制到 `backen/views/`，由 Express 直接托管。

### 7. 启动桌面应用（Electron）

```bash
cd backen
npm run desktop         # 开发模式启动 Electron
```

打包为 Windows 安装包：

```bash
cd backen
npm run dist            # 使用 electron-builder 打包
```

打包产物位于 `backen/dist/`，支持自动更新（需配置 `electron-builder.yml` 中的更新服务器地址）。

## 使用说明

### 首次使用
1. 启动前后端服务
2. 访问前端页面 `http://localhost:5174`
3. 注册新用户或使用已有账号登录
4. 开始 AI 创作之旅

### 默认登录账号

| 角色 | 用户名 | 密码 |
|------|--------|------|
| **管理员** | `admin` | `admin` |
| **普通用户** | `user` | `password` |

> 首次启动时自动创建种子数据，密码使用 MD5 哈希存储。

### 核心功能操作

| 功能 | 操作路径 | 说明 |
|------|----------|------|
| **AI 绘画** | 创作中心 → 文生图/图生图 | 输入提示词生成图像，支持参考图 |
| **AI 视频** | 创作中心 → 文生视频/图生视频 | 输入提示词生成视频，支持自定义尺寸和时长 |
| **AI 对话** | AI 助手 | 与 AI 进行智能交流，支持流式响应 |
| **作品管理** | 我的作品 | 查看、编辑、删除个人作品 |
| **作品浏览** | 作品广场 | 浏览公开作品，支持下载 |
| **短剧创作** | 短剧工作台 | AI 辅助短剧章节与分镜头生成 |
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

### 短剧创作（`/api/short-drama`）
- `POST /api/short-drama/projects` — 创建短剧项目
- `GET /api/short-drama/projects` — 获取项目列表
- `GET /api/short-drama/projects/:id` — 获取项目详情
- `PUT /api/short-drama/projects/:id` — 更新项目
- `DELETE /api/short-drama/projects/:id` — 删除项目
- `POST /api/short-drama/projects/:id/generate` — AI 生成章节内容
- `POST /api/short-drama/chapters` — 创建章节
- `GET /api/short-drama/chapters/:id` — 获取章节
- `PUT /api/short-drama/chapters/:id` — 更新章节
- `POST /api/short-drama/assets` — 创建资产（角色/场景/道具）
- `GET /api/short-drama/assets` — 获取资产列表
- `POST /api/short-drama/storyboards` — 创建分镜头
- `GET /api/short-drama/projects/:id/storyboards` — 获取项目分镜头列表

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

### 跨平台架构说明
- **浏览器模式**：独立启动后端 Express（:3000）和前端 Vite 开发服务器（:5174），前端通过代理访问后端
- **Electron 模式**：`electron-main.js` 在内嵌浏览器窗口中启动 Express 服务器，前后端同进程运行
- 路径解析由 `runtime-paths.js` 统一处理，开发与 Electron 模式下自动切换数据目录与上传目录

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

Apache License 2.0
