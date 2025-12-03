var express = require('express');
var router = express.Router();
const conn = require('../mysql/conn.js');
const axios = require('axios');
const OpenAI = require('openai'); // 注意：CommonJS环境用require引入，而非import

// 初始化OpenAI客户端
const openai = new OpenAI({
  apiKey: '48955f07-670b-46d2-95ab-06c4258d45f6', // 建议后续迁移到环境变量
  baseURL: 'https://ark.cn-beijing.volces.com/api/v3',
});

// 定义图片生成的路由接口（GET或POST均可，这里用GET示例）
router.get('/ts', async (req, res) => {
  try {
    // 调用OpenAI API生成图片（原main方法的核心逻辑）
    const response = await openai.images.generate({
      model: "doubao-seedream-3-0-t2i-250415", // 推理接入点ID
      prompt: "北欧极简风雪山，晨雾朦胧，8K超写实细节", // 可改为从请求参数获取
      size: "1024x1024",
      response_format: "url"
    });

    // 提取图片URL
    const imageUrl = response.data[0].url;
    console.log("生成的图片URL:", imageUrl);

    // 向客户端返回结果
    res.json({
      success: true,
      message: "图片生成成功",
      imageUrl: imageUrl
    });

  } catch (err) {
    // 错误处理（API调用失败、网络问题等）
    console.error("图片生成失败:", err);
    res.status(500).json({
      success: false,
      message: "图片生成失败",
      error: err.message || "未知错误"
    });
  }
});

// 基于图片生成新图片的接口
router.post('/generate-from-image', async (req, res) => {
  try {
    const { imageUrl, prompt, size = "1024x1024" } = req.body;
    
    if (!imageUrl || !prompt) {
      return res.status(400).json({
        success: false,
        message: "图片URL和提示词为必填项"
      });
    }
    
    // 调用OpenAI API生成图片
    const response = await openai.images.generate({
      model: "doubao-seedream-3-0-t2i-250415",
      prompt: prompt,
      size: size,
      response_format: "url",
      image: imageUrl // 使用参考图片
    });

    // 提取图片URL
    const generatedImageUrl = response.data[0].url;
    console.log("生成的图片URL:", generatedImageUrl);
    
    // 更新关键词统计
    updateKeywordStats(prompt);

    // 向客户端返回结果
    res.json({
      success: true,
      message: "图片生成成功",
      imageUrl: generatedImageUrl
    });

  } catch (err) {
    // 错误处理
    console.error("图片生成失败:", err);
    res.status(500).json({
      success: false,
      message: "图片生成失败",
      error: err.message || "未知错误"
    });
  }
});

router.get('/make/:prompt', async (req, res) => {
    console.log(req.params.prompt);
    const prompt = req.params.prompt;
    
    try { 
        // 调用API生成图片
        const response = await openai.images.generate({
            model: "doubao-seedream-3-0-t2i-250415",
            prompt: prompt,
            size: "1024x1024",
            response_format: "url"
        });

        // 提取图片URL
        const imageUrl = response.data[0].url;
        console.log("生成的图片URL:", imageUrl);

        // 存储到session中
        req.session.imageUrl = imageUrl;
        
        // 返回结果
        res.json({
            success: true,
            message: "图片生成成功",
            imageUrl: imageUrl
        });
    } catch (err) {
        console.error("图片生成失败:", err);
        res.status(500).json({
            success: false,
            message: "图片生成失败",
            error: err.message || "未知错误"
        });
    }
});

// 展示图片的路由 - 方法1: 提供HTML页面展示图片
router.get('/tpshow', (req, res) => {
    if (req.session && req.session.imageUrl) {
        // 返回一个简单的HTML页面来展示图片
        res.send(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>生成的图片</title>
                <style>
                    body { display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #f0f0f0; }
                    .image-container { padding: 20px; background: white; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
                    img { max-width: 100%; height: auto; border-radius: 4px; }
                </style>
            </head>
            <body>
                <div class="image-container">
                    <img src="${req.session.imageUrl}" alt="生成的图片">
                </div>
            </body>
            </html>
        `);
    } else {
        res.json({ 
            success: false,
            message: "没有找到图片URL",
            imageUrl: '' 
        });
    }
})

// 作品保存接口
router.post('/save', async (req, res) => {
    try {
        // 1. 检查用户是否登录
        if (!req.session.user) {
            return res.status(401).json({
                code: 401,
                message: '用户未登录，请先登录'
            });
        }
        
        // 修正：删除多余的id变量定义，或改为正确的赋值方式
        // const id = req.session.user.id;  // 如果需要使用id变量，请正确定义
        
        // 2. 验证请求体数据
        const { title, imageUrl, createTime, tags, prompt, size, count } = req.body;
        if (!title || !imageUrl || !prompt) {
            return res.status(400).json({
                code: 400,
                message: '作品信息不完整，标题、图片地址和提示词为必填项'
            });
        }

        // 3. 下载并保存图片到本地
        const fs = require('fs');
        const path = require('path');
        const axios = require('axios');
        
        // 生成唯一的文件名
        const fileName = `${Date.now()}_${Math.floor(Math.random() * 10000)}.jpg`;
        const uploadDir = path.join(__dirname, '../uploads');
        
        // 确保上传目录存在
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        
        const filePath = path.join(uploadDir, fileName);
        
        try {
            // 下载图片
            const response = await axios({
                method: 'GET',
                url: imageUrl,
                responseType: 'stream'
            });
            
            // 保存图片到本地
            const writer = fs.createWriteStream(filePath);
            response.data.pipe(writer);
            
            // 等待图片保存完成
            await new Promise((resolve, reject) => {
                writer.on('finish', resolve);
                writer.on('error', reject);
            });
            
            console.log('图片保存成功:', filePath);
        } catch (downloadError) {
            console.error('图片下载失败:', downloadError);
            return res.status(500).json({
                code: 500,
                message: '图片下载失败',
            });
        }

        // 4. 准备保存的数据
        const authorId = req.session.user.id;
        const workData = {
            title,
            imageUrl: `http://localhost:3000/uploads/${fileName}`, // 保存绝对路径到数据库
            createdAt: createTime || new Date(),
            tags: tags ? JSON.stringify(tags) : '[]', // 数组转JSON字符串存储
            prompt,
            size: size || '512x512',
            count: count || 1,
            authorId,
            isPublic: 0 // 默认不公开
        };

        // 5. 编写SQL插入语句
        const sql = `
            INSERT INTO works 
            (title, image_url, tags, prompt, author, is_public, created_at) 
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;

        // 6. 执行SQL语句
        conn.query(
            sql,
            [
                workData.title,
                workData.imageUrl,         // 使用本地保存的图片路径
                workData.tags,             // 修复2：添加逗号分隔参数
                workData.prompt,
                workData.authorId,
                workData.isPublic,         // 添加是否公开字段
                workData.createdAt         // 添加创建时间字段
            ],
            (error, results) => {
                if (error) {
                    console.error('数据库插入失败:', error);
                    // 如果数据库插入失败，删除已保存的图片文件
                    if (fs.existsSync(filePath)) {
                        fs.unlinkSync(filePath);
                    }
                    return res.status(500).json({
                        code: 500,
                        message: '保存作品到数据库失败',
                    });
                }

                // 7. 更新关键词统计
                updateKeywordStats(prompt);

                // 8. 插入成功，返回结果
                res.status(200).json({
                    code: 200,
                    message: '作品保存成功',
                    data: {
                        workId: results.insertId, // 使用数据库自动生成的ID
                        ...workData,
                        tags: JSON.parse(workData.tags) // 转回数组格式返回
                    }
                });
            }
        );

    } catch (error) {
        console.error('作品保存流程错误:', error);
        res.status(500).json({
            code: 500,
            message: '服务器内部错误，保存作品失败',
        });
    }
});
    
    
// AI交流


// 聊天测试路由
router.get('/chat/test', async (req, res) => {
  try {
    // 非流式请求
    console.log('----- 标准请求 -----');
    
    // 获取用户最近的聊天历史
    let messages = [{ role: 'system', content: '你是人工智能助手' }];
    
    if (req.session.user) {
      const history = await getRecentChatHistory(req.session.user.id, 5); // 获取最近5条记录
      messages = messages.concat(history.map(item => ({
        role: item.role || (item.question ? 'user' : 'assistant'),
        content: item.question || item.answer
      })));
    }
    
    // 添加当前问题
    messages.push({ role: 'user', content: '常见的十字花科植物有哪些？' });
    
    const completion = await openai.chat.completions.create({
      messages: messages,
      model: 'deepseek-r1-250528',
    });

    console.log(completion.choices[0]?.message?.content);
    res.json({ 
      success: true, 
      response: completion.choices[0]?.message?.content 
    });

  } catch (error) {
    console.error('请求出错:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});
// 实例
// 聊天测试路由
router.get('/chat/query/:question', async (req, res) => {
  try {
    // 检查用户登录状态
    if (!req.session.user) {
      return res.status(401).json({ 
        success: false, 
        message: '用户未登录，请先登录' 
      });
    }

    // 从URL参数获取问题
    const question = decodeURIComponent(req.params.question);
    console.log('接收的问题:', question);

    // 特殊问题处理："我是谁"直接返回用户名
    if (question.trim() === '我是谁') {
      const answer = req.session.user.username;
      // 插入数据库
      await saveChatHistory(
        req.session.user,
        question,
        answer
      );
      req.session.chat = answer;
      return res.json({ 
        success: true, 
        response: answer 
      });
    }

    // 查询历史记录
    const history = await queryChatHistory(question);
    
    if (history) {
      // 有历史记录，直接返回
      req.session.chat = history.answer;
      return res.json({ 
        success: true, 
        response: history.answer 
      });
    }

    // 构建带有上下文的对话历史
    let messages = [{ role: 'system', content: '你是人工智能助手' }];
    
    // 获取用户最近的聊天历史
    const recentHistory = await getRecentChatHistory(req.session.user.id, 5);
    messages = messages.concat(recentHistory.map(item => ({
      role: item.question ? 'user' : 'assistant',
      content: item.question || item.answer
    })));
    
    // 添加当前问题
    messages.push({ role: 'user', content: question });

    // 无历史记录，调用AI模型
    const completion = await openai.chat.completions.create({
      messages: messages,
      model: 'deepseek-r1-250528',
    });

    const answer = completion.choices[0]?.message?.content || '';
    console.log('AI回答:', answer);

    // 保存到数据库
    await saveChatHistory(
      req.session.user,
      question,
      answer
    );

    // 保存到session
    req.session.chat = answer;
    res.json({ 
      success: true, 
      response: answer 
    });
  } catch (error) {
    console.error('请求出错:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// 流式请求路由
router.get('/chat/stream/:question', async (req, res) => {
  try {
    // 检查用户登录状态
    if (!req.session.user) {
      return res.status(401).json({ 
        success: false, 
        message: '用户未登录，请先登录' 
      });
    }

    // 从URL参数获取问题
    const question = decodeURIComponent(req.params.question);
    console.log('接收的流式问题:', question);

    // 特殊问题处理："我是谁"直接返回用户名
    if (question.trim() === '我是谁？') {
      const answer = req.session.user.username;
      // 插入数据库
      await saveChatHistory(
        req.session.user,
        question,
        answer
      );
      
      // 流式返回结果
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      
      res.write(`data: ${JSON.stringify({ content: answer })}\n\n`);
      res.write('data: [DONE]\n\n');
      return res.end();
    }

    // 查询历史记录
    const history = await queryChatHistory(question);
    
    if (history) {
      // 有历史记录，流式返回
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      
      res.write(`data: ${JSON.stringify({ content: history.answer })}\n\n`);
      res.write('data: [DONE]\n\n');
      return res.end();
    }

    // 构建带有上下文的对话历史
    let messages = [{ role: 'system', content: '你是人工智能助手' }];
    
    // 获取用户最近的聊天历史
    const recentHistory = await getRecentChatHistory(req.session.user.id, 5);
    messages = messages.concat(recentHistory.map(item => ({
      role: item.question ? 'user' : 'assistant',
      content: item.question || item.answer
    })));
    
    // 添加当前问题
    messages.push({ role: 'user', content: question });

    // 无历史记录，调用流式AI模型
    const stream = await openai.chat.completions.create({
      messages: messages,
      model: 'deepseek-r1-250528',
      stream: true,
    });

    // 用于拼接完整回答
    let fullAnswer = '';

    // 设置响应头以支持流式输出
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // 流式返回数据
    for await (const part of stream) {
      const content = part.choices[0]?.delta?.content || '';
      if (content) {
        fullAnswer += content;
        process.stdout.write(content);
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }
    
    process.stdout.write('\n');
    res.write('data: [DONE]\n\n');
    res.end();
    
    // 保存完整回答到数据库
    await saveChatHistory(
      req.session.user,
      question,
      fullAnswer
    );
    
    // 保存到session
    req.session.chat = fullAnswer;
  } catch (error) {
    console.error('流式请求出错:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// 获取回答的路由
router.get('/answer', (req, res) => {
  if (req.session && req.session.chat) {
    res.json({ 
      success: true,
      response: req.session.chat 
    });
  } else {
    res.json({ 
      success: false,
      response: '' 
    });
  }
});

// 获取热门关键词统计
router.get('/keywords/stats', (req, res) => {
  const limit = parseInt(req.query.limit) || 20;
  
  const sql = `
    SELECT keyword, usage_count 
    FROM keywords_stats 
    ORDER BY usage_count DESC 
    LIMIT ?
  `;
  
  conn.query(sql, [limit], (err, data) => {
    if (err) {
      console.error('获取关键词统计失败：', err);
      return res.status(500).json({ 
        success: false, 
        message: '服务器内部错误' 
      });
    }
    
    res.json({ 
      success: true, 
      data 
    });
  });
});

// 获取协同过滤推荐
router.get('/recommendations', async (req, res) => {
  try {
    // 检查用户是否登录
    if (!req.session.user) {
      // 未登录用户返回热门作品
      const sql = `
        SELECT * FROM works 
        WHERE is_public = 1 
        ORDER BY likes DESC, views DESC 
        LIMIT 20
      `;
      
      conn.query(sql, (err, data) => {
        if (err) {
          console.error('获取推荐作品失败：', err);
          return res.status(500).json({ 
            success: false, 
            message: '服务器内部错误' 
          });
        }
        
        res.json({ 
          success: true, 
          data,
          message: '基于热度的推荐'
        });
      });
      
      return;
    }
    
    // 登录用户实现协同过滤推荐
    const userId = req.session.user.id;
    
    // 获取用户的历史行为（点赞、下载、浏览的作品）
    const userBehaviorSql = `
      SELECT w.id, w.tags, w.likes, w.views, w.downloads
      FROM works w
      LEFT JOIN (
        SELECT work_id, COUNT(*) as view_count FROM work_views WHERE user_id = ? GROUP BY work_id
      ) views ON w.id = views.work_id
      WHERE w.author = ? OR views.view_count > 0 OR w.likes > 0
    `;
    
    conn.query(userBehaviorSql, [userId, userId], async (err, userData) => {
      if (err) {
        console.error('获取用户行为数据失败：', err);
        return res.status(500).json({ 
          success: false, 
          message: '服务器内部错误' 
        });
      }
      
      // 获取所有公开作品
      const allWorksSql = `SELECT id, tags, likes, views, downloads FROM works WHERE is_public = 1`;
      conn.query(allWorksSql, async (err, allWorksData) => {
        if (err) {
          console.error('获取所有作品数据失败：', err);
          return res.status(500).json({ 
            success: false, 
            message: '服务器内部错误' 
          });
        }
        
        // 简单的协同过滤算法实现
        const recommendations = await calculateCollaborativeFiltering(userData, allWorksData, userId);
        
        res.json({ 
          success: true, 
          data: recommendations,
          message: '基于协同过滤的个性化推荐'
        });
      });
    });
  } catch (error) {
    console.error('推荐系统错误:', error);
    res.status(500).json({ 
      success: false, 
      message: '推荐系统错误' 
    });
  }
});

// 协同过滤算法实现
async function calculateCollaborativeFiltering(userData, allWorksData, userId) {
  // 简化的协同过滤算法
  // 1. 基于用户行为计算相似度
  // 2. 推荐相似用户喜欢的作品
  
  // 提取用户偏好标签
  const userTags = {};
  userData.forEach(work => {
    if (work.tags) {
      try {
        const tags = JSON.parse(work.tags);
        tags.forEach(tag => {
          userTags[tag] = (userTags[tag] || 0) + 1;
        });
      } catch (e) {
        // 处理标签解析错误
        const tag = work.tags;
        userTags[tag] = (userTags[tag] || 0) + 1;
      }
    }
  });
  
  // 计算作品得分
  const scoredWorks = allWorksData.map(work => {
    let score = 0;
    
    // 基于标签匹配度评分
    if (work.tags) {
      try {
        const tags = JSON.parse(work.tags);
        tags.forEach(tag => {
          if (userTags[tag]) {
            score += userTags[tag];
          }
        });
      } catch (e) {
        // 处理标签解析错误
        const tag = work.tags;
        if (userTags[tag]) {
          score += userTags[tag];
        }
      }
    }
    
    // 基于受欢迎程度评分
    score += (work.likes || 0) * 0.1;
    score += (work.views || 0) * 0.05;
    score += (work.downloads || 0) * 0.2;
    
    return {
      ...work,
      score
    };
  });
  
  // 按得分排序并返回前20个推荐
  return scoredWorks
    .sort((a, b) => b.score - a.score)
    .slice(0, 20)
    .map(work => ({
      id: work.id,
      score: work.score
    }));
}

// 获取聊天历史的路由
router.get('/history', (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ 
        success: false, 
        message: '用户未登录，请先登录' 
      });
    }

    // 使用用户ID查询历史记录
    const userId = req.session.user.id;
    
    // 查询该用户的历史记录
    const sql = 'SELECT * FROM ai_chat_history WHERE user_id = ? ORDER BY created_at DESC';
    conn.query(sql, [userId], (err, data) => {
      if (err) {
        console.error('获取历史记录失败：', err);
        return res.status(500).json({ 
          success: false, 
          message: '服务器内部错误' 
        });
      }
      
      // 格式化数据以适应前端显示
      const formattedData = data.map(item => ({
        id: item.id,
        role: item.role,
        content: item.content || item.question || item.answer,
        created_at: item.created_at
      }));
      
      res.json({ 
        success: true, 
        data: formattedData 
      });
    });
  } catch (error) {
    console.error('历史记录查询错误:', error);
    res.status(500).json({ 
      success: false, 
      message: '服务器内部错误' 
    });
  }
});

// 封装：查询聊天历史
function queryChatHistory(question) {
  return new Promise((resolve, reject) => {
    const sql = 'SELECT * FROM ai_chat_history WHERE question = ? LIMIT 1';
    conn.query(sql, [question], (err, data) => {
      if (err) {
        console.error('查询历史记录错误：', err);
        return reject(err);
      }
      // 存在记录返回第一条，否则返回null
      resolve(data.length > 0 ? data[0] : null);
    });
  });
}

// 封装：获取用户最近的聊天历史
function getRecentChatHistory(userId, limit = 5) {
  return new Promise((resolve, reject) => {
    const sql = `
      SELECT * FROM ai_chat_history 
      WHERE user_id = ? 
      ORDER BY created_at DESC 
      LIMIT ?
    `;
    conn.query(sql, [userId, limit * 2], (err, data) => {
      if (err) {
        console.error('查询聊天历史错误：', err);
        return reject(err);
      }
      // 按时间顺序排列
      resolve(data.reverse());
    });
  });
}

// 封装：保存聊天历史
function saveChatHistory(user, question, answer) {
  return new Promise((resolve, reject) => {
    const userId = user.id; // 现在直接使用用户ID
    const createdAt = new Date();
    
    const sql = `
      INSERT INTO ai_chat_history 
      (user_id, question, answer, content, role, created_at) 
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    
    conn.query(
      sql,
      [userId, question, answer, question, 'user', createdAt],
      (err, results) => {
        if (err) {
          console.error('保存聊天记录错误：', err);
          return reject(err);
        }
        
        // 保存AI的回答
        conn.query(
          sql,
          [userId, null, answer, answer, 'assistant', createdAt],
          (err, results) => {
            if (err) {
              console.error('保存AI回答错误：', err);
              return reject(err);
            }
            resolve(results);
          }
        );
      }
    );
  });
}

// 封装：更新关键词统计
function updateKeywordStats(prompt) {
  // 提取关键词（简单实现，实际应用中可以使用NLP技术）
  const keywords = prompt.split(/[,，\s]+/).filter(word => word.length > 1);
  
  // 为每个关键词更新统计
  keywords.forEach(keyword => {
    const sql = `
      INSERT INTO keywords_stats (keyword, usage_count) 
      VALUES (?, 1) 
      ON DUPLICATE KEY UPDATE usage_count = usage_count + 1
    `;
    
    conn.query(sql, [keyword], (err, results) => {
      if (err) {
        console.error('更新关键词统计错误：', err);
      }
    });
  });
}

module.exports = router;