# 轻量AI创作平台

## 项目简介

轻量AI创作平台是一个基于Vue3和Express的全栈AI应用，提供AI绘画和AI对话交流功能。该项目采用前后端分离架构，部署简单，适合学生毕业设计或二次开发。

主要功能包括：
- AI图像生成（基于火山方舟引擎）
- AI对话交流（基于大语言模型）
- 作品展示与管理
- 用户权限系统
- 作品编辑与分享

## 技术架构

### 前端技术栈
- Vue 3 (Composition API)
- Element Plus UI组件库
- Vite 构建工具
- Vue Router 路由管理
- Axios HTTP客户端

### 后端技术栈
- Node.js + Express.js
- MySQL 数据库
- 火山方舟AI引擎 API
- Session 身份认证

### 数据库设计
- users: 用户信息表
- works: AI作品表
- ai_chat_history: AI对话历史表
- keywords_stats: 关键词统计表
- work_views: 作品浏览记录表

## 功能模块

### 1. 用户系统
- 用户注册/登录
- 权限管理（普通用户/管理员）
- 个人资料管理

### 2. AI绘画功能
- 文本到图像生成
- 参考图片支持
- 作品保存与管理
- 作品编辑（标题、描述、标签、公开状态）

### 3. AI对话功能
- 智能问答
- 多模型支持
- 对话历史记录
- 上下文记忆

### 4. 作品展示
- 作品广场（公开作品浏览）
- 我的作品（个人作品管理）
- 作品搜索与筛选
- 作品下载与分享

### 5. 管理后台
- 用户管理
- 作品审核
- 数据统计

## 项目结构

```
轻量AI/
├── ai_drawing_client/     # 前端项目
│   ├── src/
│   │   ├── views/         # 页面组件
│   │   ├── router/        # 路由配置
│   │   └── components/    # 公共组件
│   └── vite.config.js     # Vite配置
├── server/                # 后端项目
│   ├── routes/            # API路由
│   ├── mysql/             # 数据库连接
│   └── server.js          # 服务入口
├── optimized_database.sql # 数据库结构
└── README.md             # 项目说明
```

## 安装部署

### 环境要求
- Node.js v22.18.0
- MySQL 5.7+
- 火山方舟API Key

### 前端部署
```bash
cd ai_drawing_client
npm install
npm run dev
```

### 后端部署
```bash
cd server
npm install
npm start
```

### 数据库初始化
1. 创建MySQL数据库
2. 执行 `optimized_database.sql` 文件
3. 配置数据库连接信息

### API密钥配置
1. 注册火山方舟账号
2. 获取API Key
3. 在 `server/routes/image.js` 中配置apiKey

## 使用说明

### 首次使用
1. 启动前后端服务
2. 访问前端页面
3. 注册新用户或使用默认账号登录
4. 开始AI创作之旅

### 核心功能操作
1. **AI绘画**：进入创作中心，输入提示词生成图像
2. **AI对话**：进入AI助手页面，与AI进行智能交流
3. **作品管理**：在我的作品页面查看和编辑个人作品
4. **作品浏览**：在作品广场查看公开作品

## 开发指南

### 代码规范
- 前端采用Vue 3 Composition API
- 后端遵循Express.js最佳实践
- 数据库操作使用参数化查询防止SQL注入

### 扩展开发
- 添加新的AI模型支持
- 增加作品分类功能
- 实现作品评论系统
- 添加数据可视化报表

## 常见问题

### 1. 图片无法显示
- 检查图片链接是否有效
- 确认后端静态文件服务是否正常

### 2. AI功能无法使用
- 检查API Key是否正确配置
- 确认网络连接是否正常

### 3. 登录失败
- 检查用户名密码是否正确
- 确认数据库连接是否正常

## 贡献指南

1. Fork 本仓库
2. 创建功能分支
3. 提交代码更改
4. 发起Pull Request

## 许可证

MIT License

## 联系方式

如有问题，请提交Issue或联系项目维护者。
