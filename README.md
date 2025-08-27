# 轻量AI初开发

#### 介绍
采用经典的express框架与Vue3交互的前后端分离的Ai项目，部署超级简单，有手就行，可以作为学生毕业设计模版来进行二次开发.

#### 软件架构
软件架构说明
前端通过较为基础的Vue3+element-plus来实现UI展示，后端通过mysql+express+openAi+deepseek(实现Ai绘画和Ai交流功能)，
项目采用经典的MVC设计方法实现功能的架构
使用node 版本 v22.18.0



#### 安装教程
前端
1.  npm install
2.  npm run dev

后端
1.  npm install
2   npm start

#### 使用说明

1.    Ai功能的实现要从火山方舟引擎（https://console.volcengine.com/ark/region:ark+cn-beijing/openManagement?LLM=%7B%7D&OpenTokenDrawer=false）获取Api_key后激活Ai绘图（https://console.volcengine.com/ark/region:ark+cn-beijing/experience/vision?type=GenImage）和Ai交流（https://console.volcengine.com/ark/region:ark+cn-beijing/experience/chat?id=excs-202508260242-[-MxwFBn50FeFAfGfk2R4Y]）再使用，
2.    works数据表中部分图片链接已经失效，使用后如果想展示全部图片，要在数据表中更改图片链接（数据表已更新）
3.    对于1.0版本的my-work路由中图片无法显示情况，请删除前端文件中的my-works.vue在原来路径使用新视图
4   请在后端的image.js中更新api_key,创作者还苦逼是学生党，没有money!!!

#### 参与贡献

1.  Fork 本仓库
2.  新建 Feat_xxx 分支
3.  提交代码
4.  新建 Pull Request


#### 特技

1.  使用 Readme\_XXX.md 来支持不同的语言，例如 Readme\_en.md, Readme\_zh.md
2.  Gitee 官方博客 [blog.gitee.com](https://blog.gitee.com)
3.  你可以 [https://gitee.com/explore](https://gitee.com/explore) 这个地址来了解 Gitee 上的优秀开源项目
4.  [GVP](https://gitee.com/gvp) 全称是 Gitee 最有价值开源项目，是综合评定出的优秀开源项目
5.  Gitee 官方提供的使用手册 [https://gitee.com/help](https://gitee.com/help)
6.  Gitee 封面人物是一档用来展示 Gitee 会员风采的栏目 [https://gitee.com/gitee-stars/](https://gitee.com/gitee-stars/)
