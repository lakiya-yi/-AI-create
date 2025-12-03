var express = require('express');
var router = express.Router();
const conn = require('../mysql/conn.js');
const axios = require('axios'); // 引入axios
// 首页-获取作品列表
router.get('/works', function(req, res, next) {
    // 只获取公开的作品
    const sql = 'SELECT * FROM works WHERE is_public = 1 ORDER BY created_at DESC';
    conn.query(sql, (err, data) => {
        if (err) {
            console.error('获取作品失败：', err);
            return res.status(500).json({ success: false, message: '服务器内部错误' });
        }
        
        // 如果没有作品或作品数量不足，添加一些随机图片作为补充
        if (data.length < 20) {
            const randomImages = generateRandomImages(20 - data.length);
            data = [...data, ...randomImages];
        }
        
        res.json({ success: true, data }); // 统一响应格式，包含success标识
    });
});

// 生成随机图片数据
function generateRandomImages(count) {
    const images = [];
    const categories = ['nature', 'city', 'abstract', 'animals', 'technology'];
    const adjectives = ['beautiful', 'amazing', 'stunning', 'incredible', 'fantastic'];
    
    for (let i = 0; i < count; i++) {
        const category = categories[Math.floor(Math.random() * categories.length)];
        const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
        
        images.push({
            id: `random-${Date.now()}-${i}`,
            title: `${adjective} ${category}`, 
            description: `Randomly generated ${category} image`,
            image_url: `https://picsum.photos/seed/${category}-${Date.now()}-${i}/600/400`,
            prompt: `Generate a ${adjective} ${category} image`,
            tags: [category],
            author: 0,
            views: Math.floor(Math.random() * 1000),
            likes: Math.floor(Math.random() * 100),
            downloads: Math.floor(Math.random() * 50),
            is_public: 1,
            created_at: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
            updated_at: new Date()
        });
    }
    
    return images;
}


// 登录API
router.post('/user/login', (req, res) => {
  const { username, password } = req.body;

  // 1. 基础参数校验
  if (!username || !password) {
    return res.json({
      success: false,
      message: '用户名和密码不能为空'
    });
  }

  // 2. 数据库查询（参数化查询防SQL注入）
  const sql = 'select * from users where username = ?';
  conn.query(sql, [username], (err, data) => {
    if (err) {
      console.error('登录查询错误：', err);
      return res.status(500).json({ success: false, message: '服务器内部错误' });
    }

    // 3. 判断用户是否存在
    if (data.length === 0) {
      return res.json({ success: false, message: '用户名不存在' });
    }

    // 4. 验证密码（实际开发需用bcrypt加密对比，此处保留原逻辑）
    const user = data[0];
    if (user.password !== password) {
      return res.json({ success: false, message: '密码错误' });
    }

    // 5. 登录成功，存储session（需确保已配置express-session中间件）
    req.session.user = {
      id: user.id,
      username: user.username,
      role: user.role || 'user'
    };

    // 6. 返回成功响应
    res.json({
      success: true,
      message: '登录成功',
      user: {
        id: user.id,
        username: user.username,
        role: user.role || 'user'
      }
    });
  });
});
// 用户作品
router.get('/mywork', function(req, res, next) {
    // 1. 先检查用户是否登录（session中是否存在user信息）
    if (!req.session.user) {
        // 未登录时返回401未授权响应
        return res.status(401).json({
            success: false,
            message: '用户未登录，请先登录'
        });
    }

    // 2. 已登录时，获取当前用户的id（修正属性访问方式）
    const authorId = req.session.user.id; // 正确访问user的id属性

    // 3. 查询该用户的作品
    const checkSql = 'select * from works where author = ?';
    conn.query(checkSql, [authorId], (err, data) => {
        if (err) {
            console.error('查询作品错误：', err); // 修正日志描述（非注册查询）
            return res.status(500).json({ 
                success: false, 
                message: '服务器内部错误' 
            });
        } else {
            // 4. 返回查询到的作品数据
            res.json({ 
                success: true, 
                data: data // 返回作品列表
            });
        }
    });
});
// 注册API
router.post('/user/regist', (req, res) => { // 仅需post方法接收注册数据
  const { username, password } = req.body;

  // 1. 基础参数校验
  if (!username || !password) {
    return res.json({ success: false, message: '用户名和密码不能为空' });
  }

  // 2. 先查询用户是否已存在（参数化查询防注入）
  const checkSql = 'select * from users where username = ?';
  conn.query(checkSql, [username], (err, data) => {
    if (err) {
      console.error('注册查询错误：', err);
      return res.status(500).json({ success: false, message: '服务器内部错误' });
    }

    // 3. 处理查询结果
    if (data.length > 0) {
      // 用户已存在
      return res.json({ success: false, message: '该用户已存在！' });
    } else {
      // 用户不存在，执行注册（参数化插入防注入）
      const insertSql = 'insert into users (username, password) values (?, ?)'; // 明确字段，避免字段顺序问题
      conn.query(insertSql, [username, password], (err, result) => {
        if (err) {
          console.error('注册插入错误：', err);
          return res.status(500).json({ success: false, message: '注册失败，请重试' });
        }
        // 注册成功，返回用户信息（result.insertId为新插入的id）
        res.json({
          success: true,
          message: '注册成功',
          user: {
            id: result.insertId,
            username: username,
            role: 'user' // 默认为普通用户
          }
        });
      });
    }
  });
});
// 用户作品删除
router.get('/work-del/:id', async function(req, res){
  // 根据客户端传递过来的id从MongoDB数据库中查询对应的产品
  console.log(req.params.id);
 const delid = req.params.id;
 conn.query(`delete from works where id = '${delid}'`,(err,data)=>{
 	if(err) throw err;
 	res.send({error:0,message:'删除成功！'});	
 })
})
// 用户作品下载
router.post('/works/:id/download', (req, res) => {
  const query = 'SELECT title, image_url FROM works WHERE id = ?';
  
  console.log(`收到下载请求，作品ID: ${req.params.id}`);
  
  conn.query(query, [req.params.id], async (error, results) => {
    if (error) {
      console.error('数据库查询错误:', error);
      return res.status(500).json({ 
        error: '数据库查询失败',
        message: error.message 
      });
    }
    
    if (results.length === 0) {
      console.log(`未找到ID为 ${req.params.id} 的作品`);
      return res.status(404).json({ 
        error: '作品不存在',
        message: `未找到ID为 ${req.params.id} 的作品` 
      });
    }
    
    const work = results[0];
    console.log(`找到作品: ${work.title}, 图片URL: ${work.image_url}`);
    
    if (!work.image_url) {
      console.log(`作品 ${work.title} 没有图片URL`);
      return res.status(404).json({ 
        error: '未找到图片文件',
        message: '该作品没有关联的图片文件' 
      });
    }

    try {
      console.log(`开始从URL获取图片: ${work.image_url}`);
      
      const response = await axios.get(work.image_url, {
        responseType: 'arraybuffer'
      });
      
      const imageBuffer = response.data;
      
      // 对文件名进行编码，避免非法字符
      const filename = encodeURIComponent(work.title || '作品') + '.jpg';
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      console.log(`成功获取图片，开始下载: ${work.title}`);
      
      res.send(imageBuffer);
      
    } catch (fetchError) {
      console.error('图片获取错误:', fetchError);
      res.status(500).json({ 
        error: '图片获取失败',
        message: fetchError.message 
      });
    }
  });
});
// 获取用户列表
router.get('/users', function(req, res, next) {
    conn.query('select * from users ',(err,data)=>{
        if(err) {
            console.error('获取用户失败：', err);
            return res.status(500).json({ success: false, message: '服务器内部错误' });
        }
        res.json({ success: true, data }); // 统一响应格式，包含success标识
    })
});

router.get('/stats', (req, res) => {
  // 1. 验证用户登录状态
  if (!req.session.user) {
    return res.status(401).json({
      success: false,
      message: '用户未登录，请先登录'
    });
  }

  // 2. 验证用户权限（仅管理员可访问）
  if (req.session.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: '没有权限访问统计数据'
    });
  }

  // 3. 执行多表查询获取统计数据
  // 3.1 查询用户总数
  const userSql = 'SELECT COUNT(*) AS userCount FROM users';
  
  // 3.2 查询作品总数
  const workSql = 'SELECT COUNT(*) AS workCount FROM works';
  
  // 3.3 查询今日生成作品数（假设表中有created_at字段）
  const today = new Date().toISOString().split('T')[0]; // 获取今天的日期（YYYY-MM-DD）
  const todaySql = `SELECT COUNT(*) AS todayCount FROM works WHERE DATE(created_at) = '${today}'`;

  // 执行查询
  conn.query(userSql, (userErr, userData) => {
    if (userErr) {
      console.error('查询用户总数失败:', userErr);
      return res.status(500).json({
        success: false,
        message: '获取统计数据失败'
      });
    }

    conn.query(workSql, (workErr, workData) => {
      if (workErr) {
        console.error('查询作品总数失败:', workErr);
        return res.status(500).json({
          success: false,
          message: '获取统计数据失败'
        });
      }

      conn.query(todaySql, (todayErr, todayData) => {
        if (todayErr) {
          console.error('查询今日生成作品数失败:', todayErr);
          return res.status(500).json({
            success: false,
            message: '获取统计数据失败'
          });
        }

        // 整理统计结果
        const stats = {
          userCount: userData[0].userCount || 0,
          workCount: workData[0].workCount || 0,
          todayCount: todayData[0].todayCount || 0
        };

        // 返回统计数据
        res.json({
          success: true,
          data: stats
        });
      });
    });
  });
});
// admin
router.post('/update/:id',  (req, res) => { // 核心修正1：用PUT方法匹配前端请求
  console.log(req.body);
  const uid = req.params.id;
  const { username, role,email } = req.body;
  conn.query(`update users set username = '${username}',email = '${email}' where id = '${uid}'`,(err,data)=>{
  	if(err) throw err;
  	res.send({error:0,message:'修改成功！'});	
  })

});
// 删除用户
router.get('/del/:id', (req, res) => {
 console.log(req.params.id);
 const delid = req.params.id;
 conn.query(`delete from users where id = '${delid}'`,(err,data)=>{
 	if(err) throw err;
 	res.send({error:0,message:'删除成功！'});	
 })
});

// 更新作品信息
router.put('/works/:id', (req, res) => {
  // 检查用户是否登录
  if (!req.session.user) {
    return res.status(401).json({
      success: false,
      message: '用户未登录，请先登录'
    });
  }
  
  const workId = req.params.id;
  const { title, description, tags, is_public } = req.body;
  
  // 验证参数
  if (!title) {
    return res.status(400).json({
      success: false,
      message: '作品标题不能为空'
    });
  }
  
  // 构建更新SQL
  let sql = 'UPDATE works SET title = ?';
  let params = [title];
  
  if (description !== undefined) {
    sql += ', description = ?';
    params.push(description);
  }
  
  if (tags !== undefined) {
    // 将标签数组转换为JSON字符串
    let tagsString = '[]';
    if (Array.isArray(tags)) {
      // 过滤空标签并去重
      const filteredTags = tags.filter(tag => tag && tag.trim() !== '').map(tag => tag.trim());
      const uniqueTags = [...new Set(filteredTags)];
      tagsString = JSON.stringify(uniqueTags);
    } else if (typeof tags === 'string' && tags.trim() !== '') {
      tagsString = JSON.stringify([tags.trim()]);
    }
    sql += ', tags = ?';
    params.push(tagsString);
  }
  
  if (is_public !== undefined) {
    sql += ', is_public = ?';
    params.push(is_public);
  }
  
  sql += ' WHERE id = ? AND author = ?';
  params.push(workId, req.session.user.id);
  
  // 执行更新
  conn.query(sql, params, (err, result) => {
    if (err) {
      console.error('更新作品失败:', err);
      return res.status(500).json({
        success: false,
        message: '更新作品失败'
      });
    }
    
    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: '作品不存在或无权限修改'
      });
    }
    
    res.json({
      success: true,
      message: '作品信息更新成功'
    });
  });
});



module.exports = router;