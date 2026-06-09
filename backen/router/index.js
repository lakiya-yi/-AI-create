const express = require('express');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const conn = require('../conn.js');
const { getUploadsDir } = require('../runtime-paths');
const { normalizePasswordForStorage } = require('../utils/password');

const router = express.Router();

function queryAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    conn.query(sql, params, (err, data) => {
      if (err) return reject(err);
      resolve(data);
    });
  });
}

function normalizeTags(tags) {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags;

  if (typeof tags === 'string') {
    try {
      const parsed = JSON.parse(tags);
      return Array.isArray(parsed) ? parsed : [tags];
    } catch (error) {
      return tags
        .split(/[,\s]+/)
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }

  return [];
}

function serializeTags(tags) {
  if (Array.isArray(tags)) return JSON.stringify(tags.filter(Boolean));
  if (typeof tags === 'string' && tags.trim()) {
    return JSON.stringify(
      tags
        .split(/[,\n]+/)
        .map((item) => item.trim())
        .filter(Boolean)
    );
  }
  return '[]';
}

function mapWork(item) {
  return {
    ...item,
    image: item.image_url || '',
    video: item.video_url || '',
    tags: normalizeTags(item.tags),
    media_type: item.media_type || (item.video_url ? 'video' : 'image'),
    authorName: item.author_name || item.username || '',
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  };
}

function normalizeId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function normalizeRole(value) {
  return value === 'admin' || value === 'user' ? value : null;
}

function escapeLikeKeyword(value) {
  return String(value || '').replace(/[\\%_]/g, (char) => `\\${char}`);
}

function rejectInvalidId(res, label = 'ID') {
  return res.status(400).json({
    success: false,
    message: `${label} 无效`,
  });
}

function requireLogin(req, res) {
  if (!req.session.user) {
    res.status(401).json({
      success: false,
      message: '请先登录后再操作',
    });
    return false;
  }

  return true;
}

function requireAdmin(req, res) {
  if (!requireLogin(req, res)) return false;

  if (req.session.user.role !== 'admin') {
    res.status(403).json({
      success: false,
      message: '没有管理员权限',
    });
    return false;
  }

  return true;
}

function getUploadPathFromUrl(mediaUrl = '') {
  const rawUrl = String(mediaUrl || '').trim();
  if (!rawUrl) return null;

  let pathname = rawUrl.split(/[?#]/)[0];
  try {
    const parsed = new URL(rawUrl);
    pathname = parsed.pathname;
  } catch (error) {
    // Relative upload URLs are handled below.
  }

  const match = pathname.match(/^\/uploads\/(.+)$/i);
  if (!match) return null;

  let relativePath = '';
  try {
    relativePath = decodeURIComponent(match[1]).replace(/[\\/]+/g, path.sep);
  } catch (error) {
    return null;
  }

  const uploadsDir = path.resolve(getUploadsDir());
  const resolvedPath = path.resolve(uploadsDir, relativePath);
  if (resolvedPath !== uploadsDir && !resolvedPath.startsWith(`${uploadsDir}${path.sep}`)) return null;
  return resolvedPath;
}

function getExtensionFromValue(value = '', fallback = '') {
  const cleanValue = String(value || '').split(/[?#]/)[0];
  const ext = path.extname(cleanValue).replace(/^\./, '').toLowerCase();
  return ext || fallback;
}

function getContentTypeByExtension(extension, isVideo) {
  const typeMap = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
  };
  return typeMap[String(extension || '').toLowerCase()] || (isVideo ? 'video/mp4' : 'image/jpeg');
}

function normalizeDownloadFilename(title, extension) {
  const normalizedExtension = String(extension || '').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  const safeTitle = String(title || 'artwork')
    .replace(/[\r\n"\\/<>:*?|]+/g, '_')
    .trim() || 'artwork';
  return `${safeTitle}.${normalizedExtension}`;
}

function setDownloadHeaders(res, filename, contentType, contentLength) {
  const fallbackName = filename.replace(/[^\x20-\x7E]+/g, '_').replace(/["\\]/g, '_') || 'artwork.bin';
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodeURIComponent(filename)}`);
  if (contentLength) res.setHeader('Content-Length', contentLength);
}

async function fetchWorkById(id) {
  const normalizedId = normalizeId(id);
  if (!normalizedId) return null;

  const rows = await queryAsync(
    `
      SELECT
        works.*,
        users.username AS author_name
      FROM works
      LEFT JOIN users ON users.id = works.author
      WHERE works.id = ?
      LIMIT 1
    `,
    [normalizedId]
  );

  return rows[0] || null;
}

router.get('/works', async (req, res) => {
  try {
    const data = await queryAsync(
      `
        SELECT
          works.*,
          users.username AS author_name
        FROM works
        LEFT JOIN users ON users.id = works.author
        WHERE works.is_public = 1
        ORDER BY datetime(works.created_at) DESC
      `
    );

    res.json({ success: true, data: data.map(mapWork) });
  } catch (error) {
    console.error('Failed to fetch works:', error);
    res.status(500).json({
      success: false,
      message: '获取作品列表失败',
    });
  }
});

router.post('/user/login', async (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.json({
      success: false,
      message: '用户名和密码不能为空',
    });
  }

  try {
    const users = await queryAsync(
      'SELECT id, username, password, role, email FROM users WHERE username = ? LIMIT 1',
      [username]
    );
    const user = users[0];

    if (!user) {
      return res.json({
        success: false,
        message: '用户不存在',
      });
    }

    const passwordHash = normalizePasswordForStorage(password);
    if (String(user.password || '').toLowerCase() !== passwordHash) {
      return res.json({
        success: false,
        message: '密码错误',
      });
    }

    req.session.user = {
      id: user.id,
      username: user.username,
      role: user.role || 'user',
      email: user.email || '',
    };

    res.json({
      success: true,
      message: '登录成功',
      user: req.session.user,
    });
  } catch (error) {
    console.error('Login failed:', error);
    res.status(500).json({
      success: false,
      message: '登录失败，请稍后重试',
    });
  }
});

router.post('/user/regist', async (req, res) => {
  const { username, password } = req.body || {};
  const requestedRole = normalizeRole(req.body?.role);
  const canAssignRole = req.session.user?.role === 'admin';
  const role = canAssignRole && requestedRole ? requestedRole : 'user';

  if (!username || !password) {
    return res.json({
      success: false,
      message: '用户名和密码不能为空',
    });
  }

  try {
    const exists = await queryAsync('SELECT id FROM users WHERE username = ? LIMIT 1', [username]);
    if (exists.length > 0) {
      return res.json({
        success: false,
        message: '该用户名已存在',
      });
    }

    const result = await queryAsync(
      `
        INSERT INTO users (username, password, role, created_at)
        VALUES (?, ?, ?, CURRENT_TIMESTAMP)
      `,
      [username, normalizePasswordForStorage(password), role]
    );

    const createdUser = {
      id: result.insertId,
      username,
      role,
      email: '',
    };

    if (!req.session.user) {
      req.session.user = createdUser;
    }

    res.json({
      success: true,
      message: '注册成功',
      user: createdUser,
    });
  } catch (error) {
    console.error('Registration failed:', error);
    res.status(500).json({
      success: false,
      message: '注册失败，请稍后重试',
    });
  }
});

router.get('/mywork', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const data = await queryAsync(
      `
        SELECT
          works.*,
          users.username AS author_name
        FROM works
        LEFT JOIN users ON users.id = works.author
        WHERE works.author = ?
        ORDER BY datetime(works.created_at) DESC
      `,
      [req.session.user.id]
    );

    res.json({
      success: true,
      data: data.map(mapWork),
    });
  } catch (error) {
    console.error('Failed to fetch current user works:', error);
    res.status(500).json({
      success: false,
      message: '获取我的作品失败',
    });
  }
});

router.get('/work-del/:id', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const workId = normalizeId(req.params.id);
    if (!workId) return rejectInvalidId(res, '作品 ID');

    const work = await fetchWorkById(workId);
    if (!work) {
      return res.status(404).json({
        success: false,
        message: '作品不存在',
      });
    }

    if (req.session.user.role !== 'admin' && Number(work.author) !== Number(req.session.user.id)) {
      return res.status(403).json({
        success: false,
        message: '没有权限删除该作品',
      });
    }

    await queryAsync('DELETE FROM works WHERE id = ?', [workId]);

    res.json({
      success: true,
      message: '删除成功',
    });
  } catch (error) {
    console.error('Failed to delete work:', error);
    res.status(500).json({
      success: false,
      message: '删除作品失败',
    });
  }
});

router.post('/works/:id/download', async (req, res) => {
  try {
    const workId = normalizeId(req.params.id);
    if (!workId) return rejectInvalidId(res, '作品 ID');

    const work = await fetchWorkById(workId);
    if (!work) {
      return res.status(404).json({
        success: false,
        message: '作品不存在',
      });
    }

    const isVideo = work.media_type === 'video';
    const mediaUrl = isVideo ? work.video_url : work.image_url;

    if (!mediaUrl) {
      return res.status(404).json({
        success: false,
        message: isVideo ? '视频文件不存在' : '图片文件不存在',
      });
    }

    const localPath = getUploadPathFromUrl(mediaUrl);
    if (localPath) {
      if (!fs.existsSync(localPath) || !fs.statSync(localPath).isFile()) {
        return res.status(404).json({
          success: false,
          message: isVideo ? '视频文件不存在' : '图片文件不存在',
        });
      }

      const stats = fs.statSync(localPath);
      const extension = getExtensionFromValue(localPath, isVideo ? 'mp4' : 'jpg');
      const filename = normalizeDownloadFilename(work.title, extension);
      setDownloadHeaders(res, filename, getContentTypeByExtension(extension, isVideo), stats.size);

      await queryAsync('UPDATE works SET downloads = downloads + 1 WHERE id = ?', [workId]);
      fs.createReadStream(localPath).pipe(res);
      return;
    }

    const response = await axios.get(mediaUrl, {
      responseType: 'stream',
      timeout: 30000,
      headers: {
        'User-Agent': 'lightweight-ai-pioneer/1.0',
      },
    });

    const extension = getExtensionFromValue(mediaUrl, isVideo ? 'mp4' : 'jpg');
    const contentType = response.headers['content-type'] || getContentTypeByExtension(extension, isVideo);
    const filename = normalizeDownloadFilename(work.title, extension);

    setDownloadHeaders(res, filename, contentType, response.headers['content-length']);
    await queryAsync('UPDATE works SET downloads = downloads + 1 WHERE id = ?', [workId]);
    response.data.pipe(res);
  } catch (error) {
    console.error('Failed to download work:', error);
    res.status(500).json({
      success: false,
      message: '下载作品失败',
      error: error.message,
    });
  }
});

router.put('/works/:id', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const workId = normalizeId(req.params.id);
    if (!workId) return rejectInvalidId(res, '作品 ID');

    const work = await fetchWorkById(workId);
    if (!work) {
      return res.status(404).json({
        success: false,
        message: '作品不存在',
      });
    }

    if (req.session.user.role !== 'admin' && Number(work.author) !== Number(req.session.user.id)) {
      return res.status(403).json({
        success: false,
        message: '没有权限编辑该作品',
      });
    }

    const payload = req.body || {};
    const title = String(payload.title || work.title || '').trim();
    const prompt = String(payload.prompt || work.prompt || '').trim();
    const description = payload.description != null ? String(payload.description).trim() : (work.description || '');
    const tags = serializeTags(payload.tags != null ? payload.tags : work.tags);
    const isPublic = payload.is_public != null ? Number(payload.is_public) : Number(work.is_public || 0);

    if (!title || !prompt) {
      return res.status(400).json({
        success: false,
        message: '标题和提示词不能为空',
      });
    }

    await queryAsync(
      `
        UPDATE works
        SET title = ?, description = ?, tags = ?, prompt = ?, is_public = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `,
      [title, description, tags, prompt, isPublic ? 1 : 0, workId]
    );

    const updated = await fetchWorkById(workId);
    res.json({
      success: true,
      message: '作品更新成功',
      data: mapWork(updated),
    });
  } catch (error) {
    console.error('Failed to update work:', error);
    res.status(500).json({
      success: false,
      message: '更新作品失败',
    });
  }
});

router.get('/users', async (req, res) => {
  if (!requireAdmin(req, res)) return;

  try {
    const data = await queryAsync(
      `
        SELECT
          id,
          username,
          email,
          role,
          created_at
        FROM users
        ORDER BY id ASC
      `
    );

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error('Failed to fetch users:', error);
    res.status(500).json({
      success: false,
      message: '获取用户列表失败',
    });
  }
});

router.get('/admin/works', async (req, res) => {
  if (!requireAdmin(req, res)) return;

  try {
    const mediaType = String(req.query.media_type || 'all').trim();
    const keyword = String(req.query.keyword || '').trim();

    const conditions = ['works.is_public = 1'];
    const params = [];

    if (mediaType === 'image' || mediaType === 'video') {
      conditions.push('works.media_type = ?');
      params.push(mediaType);
    }

    if (keyword) {
      conditions.push(`
        (
          works.title LIKE ? ESCAPE '\\'
          OR works.description LIKE ? ESCAPE '\\'
          OR works.prompt LIKE ? ESCAPE '\\'
          OR works.tags LIKE ? ESCAPE '\\'
          OR users.username LIKE ? ESCAPE '\\'
        )
      `);
      const likeKeyword = `%${escapeLikeKeyword(keyword)}%`;
      params.push(likeKeyword, likeKeyword, likeKeyword, likeKeyword, likeKeyword);
    }

    const data = await queryAsync(
      `
        SELECT
          works.*,
          users.username AS author_name
        FROM works
        LEFT JOIN users ON users.id = works.author
        WHERE ${conditions.join(' AND ')}
        ORDER BY datetime(works.created_at) DESC
      `,
      params
    );

    res.json({
      success: true,
      data: data.map(mapWork),
    });
  } catch (error) {
    console.error('Failed to fetch admin public works:', error);
    res.status(500).json({
      success: false,
      message: '获取公开作品列表失败',
    });
  }
});

router.patch('/admin/works/:id/visibility', async (req, res) => {
  if (!requireAdmin(req, res)) return;

  try {
    const workId = normalizeId(req.params.id);
    if (!workId) return rejectInvalidId(res, '作品 ID');

    const work = await fetchWorkById(workId);
    if (!work) {
      return res.status(404).json({
        success: false,
        message: '作品不存在',
      });
    }

    const isPublic = Number(req.body?.is_public) ? 1 : 0;

    await queryAsync(
      `
        UPDATE works
        SET is_public = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `,
      [isPublic, workId]
    );

    const updated = await fetchWorkById(workId);

    res.json({
      success: true,
      message: isPublic ? '作品已公开' : '作品已下架',
      data: mapWork(updated),
    });
  } catch (error) {
    console.error('Failed to update admin work visibility:', error);
    res.status(500).json({
      success: false,
      message: '更新作品公开状态失败',
    });
  }
});

router.delete('/admin/works/:id', async (req, res) => {
  if (!requireAdmin(req, res)) return;

  try {
    const workId = normalizeId(req.params.id);
    if (!workId) return rejectInvalidId(res, '作品 ID');

    const work = await fetchWorkById(workId);
    if (!work) {
      return res.status(404).json({
        success: false,
        message: '作品不存在',
      });
    }

    await queryAsync('DELETE FROM works WHERE id = ?', [workId]);

    res.json({
      success: true,
      message: '作品删除成功',
    });
  } catch (error) {
    console.error('Failed to delete admin work:', error);
    res.status(500).json({
      success: false,
      message: '删除作品失败',
    });
  }
});

router.get('/stats', async (req, res) => {
  if (!requireAdmin(req, res)) return;

  try {
    const today = new Date().toISOString().slice(0, 10);
    const [userData, workData, todayData] = await Promise.all([
      queryAsync('SELECT COUNT(*) AS userCount FROM users'),
      queryAsync('SELECT COUNT(*) AS workCount FROM works'),
      queryAsync('SELECT COUNT(*) AS todayCount FROM works WHERE date(created_at) = ?', [today]),
    ]);

    res.json({
      success: true,
      data: {
        userCount: userData[0]?.userCount || 0,
        workCount: workData[0]?.workCount || 0,
        todayCount: todayData[0]?.todayCount || 0,
      },
    });
  } catch (error) {
    console.error('Failed to fetch stats:', error);
    res.status(500).json({
      success: false,
      message: '获取统计数据失败',
    });
  }
});

router.get('/stats/charts', async (req, res) => {
  if (!requireAdmin(req, res)) return;

  try {
    const days = 30;
    const dateArr = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dateArr.push(d.toISOString().slice(0, 10));
    }

    const [userRows, workRows, mediaRows, keywordRows] = await Promise.all([
      queryAsync(`
        SELECT date(created_at) AS day, COUNT(*) AS count
        FROM users
        WHERE created_at >= date('now', '-30 days')
        GROUP BY date(created_at)
      `),
      queryAsync(`
        SELECT date(created_at) AS day, COUNT(*) AS count
        FROM works
        WHERE created_at >= date('now', '-30 days')
        GROUP BY date(created_at)
      `),
      queryAsync(`
        SELECT media_type, COUNT(*) AS count
        FROM works
        GROUP BY media_type
      `),
      queryAsync(`
        SELECT keyword, usage_count
        FROM keywords_stats
        ORDER BY usage_count DESC
        LIMIT 10
      `),
    ]);

    const userMap = Object.fromEntries(userRows.map(r => [r.day, r.count]));
    const workMap = Object.fromEntries(workRows.map(r => [r.day, r.count]));

    const userTrend = dateArr.map(day => ({ date: day, count: userMap[day] || 0 }));
    const workTrend = dateArr.map(day => ({ date: day, count: workMap[day] || 0 }));

    res.json({
      success: true,
      data: {
        userTrend,
        workTrend,
        mediaTypeDistribution: mediaRows.map(r => ({
          name: r.media_type === 'video' ? '视频' : '图片',
          value: r.count,
        })),
        keywords: keywordRows.map(r => ({
          name: r.keyword,
          value: r.usage_count,
        })),
      },
    });
  } catch (error) {
    console.error('Failed to fetch chart stats:', error);
    res.status(500).json({
      success: false,
      message: '获取图表数据失败',
    });
  }
});

router.post('/update/:id', async (req, res) => {
  if (!requireAdmin(req, res)) return;

  const userId = normalizeId(req.params.id);
  if (!userId) return rejectInvalidId(res, '用户 ID');

  const { username, email } = req.body || {};
  const role = normalizeRole(req.body?.role);

  if (!username) {
    return res.status(400).json({
      success: false,
      message: '用户名不能为空',
    });
  }

  try {
    await queryAsync(
      `
        UPDATE users
        SET username = ?, email = ?, role = COALESCE(?, role)
        WHERE id = ?
      `,
      [String(username).trim(), email || '', role || null, userId]
    );

    res.json({
      success: true,
      message: '用户更新成功',
    });
  } catch (error) {
    console.error('Failed to update user:', error);
    res.status(500).json({
      success: false,
      message: '更新用户失败',
    });
  }
});

router.get('/del/:id', async (req, res) => {
  if (!requireAdmin(req, res)) return;

  try {
    const userId = normalizeId(req.params.id);
    if (!userId) return rejectInvalidId(res, '用户 ID');

    if (userId === 1) {
      return res.status(400).json({
        success: false,
        message: '默认管理员账号不允许删除',
      });
    }

    await queryAsync('DELETE FROM users WHERE id = ?', [userId]);

    res.json({
      success: true,
      message: '用户删除成功',
    });
  } catch (error) {
    console.error('Failed to delete user:', error);
    res.status(500).json({
      success: false,
      message: '删除用户失败',
    });
  }
});

module.exports = router;
