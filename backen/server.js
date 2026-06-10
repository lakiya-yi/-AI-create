require('./env-loader').loadEnv();

const express = require('express');
const fs = require('fs');
const http = require('http');
const path = require('path');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const apiRouter = require('./router/index.js');
const imageRouter = require('./router/image.js');
const shortDramaRouter = require('./router/short-drama.js');
const { getDataDir, getUploadsDir } = require('./runtime-paths');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const MAX_REQUEST_BODY_SIZE = '20mb';
const viewsDir = path.join(__dirname, 'views');
const uploadsDir = getUploadsDir();
const dataDir = getDataDir();

app.use(cors({
  origin: ['http://localhost:5174', `http://localhost:${PORT}`],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-Requested-With'],
}));

app.use(express.json({ limit: MAX_REQUEST_BODY_SIZE }));
app.use(express.urlencoded({ extended: true, limit: MAX_REQUEST_BODY_SIZE }));
app.use(cookieParser());
app.use(session({
  secret: 'simple-auth-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false,
    maxAge: 24 * 60 * 60 * 1000,
  },
}));

app.use('/api', apiRouter);
app.use('/api/short-drama', shortDramaRouter);
app.use('/ai', imageRouter);
app.use('/uploads', express.static(uploadsDir));
app.use('/assets', express.static(path.join(viewsDir, 'assets')));

app.post('/api/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.json({
        success: false,
        message: '退出失败',
      });
    }

    return res.json({
      success: true,
      message: '退出成功',
    });
  });
});

app.get('/api/users/current', (req, res) => {
  if (req.session.user) {
    return res.json({
      success: true,
      isLoggedIn: true,
      user: req.session.user,
    });
  }

  return res.json({
    success: true,
    isLoggedIn: false,
    user: null,
  });
});

app.use((err, req, res, next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: '上传内容过大，请压缩后重试',
    });
  }

  if (err) {
    console.error('Unhandled server error:', err);
    return res.status(err.status || 500).json({
      success: false,
      message: '服务器处理请求时出错',
    });
  }

  return next();
});

app.get('*', (req, res, next) => {
  if (
    req.path.startsWith('/api') ||
    req.path.startsWith('/api/short-drama') ||
    req.path.startsWith('/ai') ||
    req.path.startsWith('/uploads') ||
    req.path.startsWith('/assets')
  ) {
    return next();
  }

  return res.sendFile(path.join(viewsDir, 'index.html'));
});

let serverInstance = null;

function startServer(port = PORT) {
  if (serverInstance) {
    return serverInstance;
  }

  serverInstance = http.createServer(app);
  serverInstance.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
  });

  serverInstance.on('close', () => {
    serverInstance = null;
  });

  return serverInstance;
}

function stopServer() {
  return new Promise((resolve, reject) => {
    if (!serverInstance) {
      resolve();
      return;
    }

    serverInstance.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

if (require.main === module) {
  startServer();
}

module.exports = {
  app,
  startServer,
  stopServer,
  PORT,
};
