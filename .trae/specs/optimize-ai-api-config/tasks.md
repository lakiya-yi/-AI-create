# Tasks

- [x] Task 1: 创建 AI 集中配置模块 `backen/config/ai.js`
  - [x] 1.1 创建 `backen/config/` 目录
  - [x] 1.2 创建 `backen/config/ai.js`，集中管理 baseURL、apiKey、模型名称（文本/图片/视频）
  - [x] 1.3 配置项支持从环境变量读取，提供默认值

- [x] Task 2: 创建数据库环境变量配置
  - [x] 2.1 安装 `dotenv` 依赖
  - [x] 2.2 创建 `backen/.env` 文件，包含数据库和 AI API 配置
  - [x] 2.3 修改 `backen/conn.js`，从环境变量读取数据库配置

- [x] Task 3: 重构 `backen/router/image.js` 使用集中配置
  - [x] 3.1 引入 AI 配置模块，替换硬编码的 baseURL 和 apiKey
  - [x] 3.2 将图片生成模型从 `doubao-seedream-3-0-t2i-250415` 替换为 `agnes-image-2.0-flash`
  - [x] 3.3 将文本聊天模型从 `deepseek-r1-250528` 替换为 `agnes-2.0-flash`
  - [x] 3.4 新增视频生成接口 `/ai/generate-video`，使用 `agnes-video-v2.0` 模型

- [x] Task 4: 修改 `backen/server.js` 加载环境变量
  - [x] 4.1 在 server.js 顶部引入 dotenv

- [x] Task 5: 更新数据库 SQL 中模型默认值
  - [x] 5.1 更新 `ai_chat_history` 表的 `model_name` 默认值从 `deepseek-r1-250528` 改为 `agnes-2.0-flash`

# Task Dependencies
- Task 2 依赖 Task 1（配置模块需要先定义好环境变量结构）
- Task 3 依赖 Task 1（image.js 需要引用配置模块）
- Task 4 依赖 Task 2（server.js 需要 dotenv 已安装）
- Task 5 独立
