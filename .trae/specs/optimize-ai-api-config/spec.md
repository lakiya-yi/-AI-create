# 优化 AI API 配置与数据库 Spec

## Why
当前项目使用火山引擎（豆包）的 API 配置，需要切换到 Agnes AI 平台，并使用指定的模型名称。同时数据库配置硬编码在代码中，需要优化为环境变量管理，提升安全性和可维护性。

## What Changes
- **BREAKING** 将 OpenAI 客户端的 `baseURL` 从 `https://ark.cn-beijing.volces.com/api/v3` 切换为 `https://apihub.agnes-ai.com/v1`
- **BREAKING** 将 `apiKey` 更换为 Agnes AI 的密钥
- **BREAKING** 将文本聊天模型从 `deepseek-r1-250528` 切换为 `agnes-2.0-flash`
- **BREAKING** 将图片生成模型从 `doubao-seedream-3-0-t2i-250415` 切换为 `agnes-image-2.0-flash`
- 新增视频生成模型配置 `agnes-video-v2.0`
- 将 AI API 配置（baseURL、apiKey、模型名称）抽取为集中配置文件
- 将数据库配置从硬编码改为环境变量管理
- 新增 `.env` 配置文件支持

## Impact
- Affected code: `backen/router/image.js`（AI 接口核心）、`backen/conn.js`（数据库连接）、`backen/server.js`（服务入口）
- Affected capabilities: 文本聊天、图片生成、图片保存、流式对话、视频生成（新增）

## ADDED Requirements

### Requirement: 集中 AI 配置管理
系统 SHALL 提供一个集中的 AI 配置模块，管理所有 AI 相关的 API 端点、密钥和模型名称。

#### Scenario: 配置集中管理
- **WHEN** 开发者需要修改 AI API 配置
- **THEN** 只需修改 `backen/config/ai.js` 配置文件或 `.env` 环境变量，无需修改业务代码

### Requirement: 环境变量数据库配置
系统 SHALL 支持通过环境变量配置数据库连接参数。

#### Scenario: 数据库配置通过环境变量
- **WHEN** 应用启动时
- **THEN** 从 `.env` 文件或系统环境变量读取数据库 host、user、password、database 等配置

### Requirement: 视频生成接口
系统 SHALL 提供视频生成 API 接口，使用 `agnes-video-v2.0` 模型。

#### Scenario: 视频生成请求
- **WHEN** 用户发送视频生成请求（POST `/ai/generate-video`）
- **THEN** 调用 Agnes AI 视频模型生成视频并返回结果

## MODIFIED Requirements

### Requirement: 文本聊天模型
系统 SHALL 使用 `agnes-2.0-flash` 模型进行文本聊天，替代原来的 `deepseek-r1-250528`。

### Requirement: 图片生成模型
系统 SHALL 使用 `agnes-image-2.0-flash` 模型进行图片生成，替代原来的 `doubao-seedream-3-0-t2i-250415`。

### Requirement: API 端点和密钥
系统 SHALL 使用 `https://apihub.agnes-ai.com/v1` 作为 API 端点，使用指定的 Agnes AI 密钥进行认证。
