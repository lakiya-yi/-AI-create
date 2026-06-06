require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const apiRouter = require('./router/index.js');
const imageRouter = require('./router/image.js')
  
const app = express();
const PORT = 3000;
const MAX_REQUEST_BODY_SIZE = '20mb';

// 中间件
app.use(cors({
  origin: 'http://localhost:5174', // 允许前端地址访问
  credentials: true, // 允许跨域请求携带cookie
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'], // 允许的请求方法
  allowedHeaders: ['Content-Type', 'X-Requested-With']
}));
app.use(express.json({ limit: MAX_REQUEST_BODY_SIZE }));
app.use(express.urlencoded({ extended: true, limit: MAX_REQUEST_BODY_SIZE }));
app.use(cookieParser());
app.use(session({
  secret: 'simple-auth-secret', // 用于签名session ID的密钥
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false, // 开发环境设为false，生产环境应设为true（需要HTTPS）
    maxAge: 24 * 60 * 60 * 1000 // session有效期1天
  }
}));

// // 模拟数据库中的用户
// const mockUsers = [
//   { id: 1, username: 'user', password: 'password', role: 'user' },
//   { id: 2, username: 'admin', password: 'admin', role: 'admin' }
// ];
// 挂载路由
app.use('/api',apiRouter);
app.use('/ai',imageRouter);
// 添加上传文件的静态服务
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use((err, req, res, next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: '上传内容过大，请压缩图片后重试'
    });
  }

  if (err) {
    console.error('Unhandled server error:', err);
    return res.status(err.status || 500).json({
      success: false,
      message: '服务器处理请求时出错'
    });
  }

  next();
});


// 登出API
app.post('/api/logout', (req, res) => {
  // 销毁session
  req.session.destroy(err => {
    if (err) {
      return res.json({
        success: false,
        message: '登出失败'
      });
    }
    
    res.json({
      success: true,
      message: '登出成功'
    });
  });
});

// 检查登录状态API
app.get('/api/users/current', (req, res) => {
  // 检查session中是否有用户信息
  if (req.session.user) {
    return res.json({
      success: true,
      isLoggedIn: true,
      user: req.session.user
    });
  }
  
  return res.json({
    success: true,
    isLoggedIn: false,
    user: null
  });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});
    
