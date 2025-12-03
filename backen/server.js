const express = require('express');
const path = require('path');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const apiRouter = require('./routes/index.js');
const imageRouter = require('./routes/image.js')
  
const app = express();
const PORT = 3000;

// 中间件
app.use(cors({
  origin: 'http://localhost:5174', // 允许前端地址访问
  credentials: true, // 允许跨域请求携带cookie
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'], // 允许的请求方法
  allowedHeaders: ['Content-Type', 'X-Requested-With']
}));
app.use(express.json());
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
    