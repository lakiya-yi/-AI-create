const express = require('express');
const axios = require('axios');
const conn = require('../conn.js');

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

function generateRandomImages(count) {
  const images = [];
  const categories = ['nature', 'city', 'abstract', 'animals', 'technology'];
  const adjectives = ['beautiful', 'amazing', 'stunning', 'incredible', 'fantastic'];

  for (let index = 0; index < count; index += 1) {
    const category = categories[Math.floor(Math.random() * categories.length)];
    const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
    const seed = `${Date.now()}-${index}`;

    images.push({
      id: `random-${seed}`,
      title: `${adjective} ${category}`,
      description: `Randomly generated ${category} artwork`,
      image_url: `https://picsum.photos/seed/${category}-${seed}/600/400`,
      video_url: null,
      media_type: 'image',
      prompt: `Generate a ${adjective} ${category} image`,
      tags: [category],
      author: 0,
      authorName: 'AI Demo',
      views: Math.floor(Math.random() * 1000),
      likes: Math.floor(Math.random() * 100),
      downloads: Math.floor(Math.random() * 50),
      is_public: 1,
      created_at: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
      updated_at: new Date().toISOString(),
      image: `https://picsum.photos/seed/${category}-${seed}/600/400`,
      video: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  return images;
}

async function fetchWorkById(id) {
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
    [id]
  );

  return rows[0] || null;
}

router.get('/works', async (req, res) => {
  try {
    let data = await queryAsync(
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

    data = data.map(mapWork);

    if (data.length < 20) {
      data = [...data, ...generateRandomImages(20 - data.length)];
    }

    res.json({ success: true, data });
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
    const users = await queryAsync('SELECT * FROM users WHERE username = ? LIMIT 1', [username]);
    const user = users[0];

    if (!user) {
      return res.json({
        success: false,
        message: '用户不存在',
      });
    }

    if (user.password !== password) {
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
      [username, password, 'user']
    );

    res.json({
      success: true,
      message: '注册成功',
      user: {
        id: result.insertId,
        username,
        role: 'user',
      },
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
    const work = await fetchWorkById(req.params.id);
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

    await queryAsync('DELETE FROM works WHERE id = ?', [req.params.id]);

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
    const work = await fetchWorkById(req.params.id);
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

    const response = await axios.get(mediaUrl, {
      responseType: 'arraybuffer',
    });

    await queryAsync('UPDATE works SET downloads = downloads + 1 WHERE id = ?', [req.params.id]);

    const extension = isVideo ? 'mp4' : 'jpg';
    const contentType = isVideo ? 'video/mp4' : 'image/jpeg';
    const filename = encodeURIComponent(work.title || 'artwork') + `.${extension}`;

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(response.data);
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
    const work = await fetchWorkById(req.params.id);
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
      [title, description, tags, prompt, isPublic ? 1 : 0, req.params.id]
    );

    const updated = await fetchWorkById(req.params.id);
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
          works.title LIKE ?
          OR works.description LIKE ?
          OR works.prompt LIKE ?
          OR works.tags LIKE ?
          OR users.username LIKE ?
        )
      `);
      const likeKeyword = `%${keyword}%`;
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
    const work = await fetchWorkById(req.params.id);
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
      [isPublic, req.params.id]
    );

    const updated = await fetchWorkById(req.params.id);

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
    const work = await fetchWorkById(req.params.id);
    if (!work) {
      return res.status(404).json({
        success: false,
        message: '作品不存在',
      });
    }

    await queryAsync('DELETE FROM works WHERE id = ?', [req.params.id]);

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

  const { username, email, role } = req.body || {};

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
      [username, email || '', role || null, req.params.id]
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
    if (Number(req.params.id) === 1) {
      return res.status(400).json({
        success: false,
        message: '默认管理员账号不允许删除',
      });
    }

    await queryAsync('DELETE FROM users WHERE id = ?', [req.params.id]);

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
