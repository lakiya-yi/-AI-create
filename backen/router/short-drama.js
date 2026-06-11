const express = require('express');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const OpenAI = require('openai');
const conn = require('../conn.js');
const aiConfig = require('../config/ai.js');
const { getUploadsDir } = require('../runtime-paths');

const router = express.Router();

const openai = new OpenAI({
  apiKey: aiConfig.apiKey,
  baseURL: aiConfig.baseURL,
});

const STAGES = {
  events: 'events',
  skeleton: 'skeleton',
  adaptation: 'adaptation',
  script: 'script',
  assets: 'assets',
  director: 'director',
  storyboard: 'storyboard',
  videoPrompts: 'video_prompts',
};

const REQUIRED_VIDEO_STAGES = Object.values(STAGES);
const EDITABLE_STAGES = new Set(Object.values(STAGES));
const DEFAULT_CHARACTER_RULE = '如未明确指定人物设定，默认所有主要出镜人物为 18-30 岁亚洲面孔。';
const DISPLAY_LANGUAGE_RULE = '所有用于展示、编辑、审核的生成内容默认使用中文表达。';
const CHARACTER_CONSISTENCY_RULE =
  '同一故事中的同一人物必须保持同一身份与外观底模一致，固定年龄感、脸部特征、发型、体态和核心服装锚点，跨镜头只允许变化动作、表情、机位、景别和场景，不得把同一人物生成成不同的人。';

const STORY_PACKS = [
  {
    key: 'general_vertical_drama',
    label: 'General Vertical Drama',
    summary: 'Fast-emotion vertical short drama with clear hooks and high retention beats.',
    keywords: [],
    narrativeGuidance:
      'Keep every episode centered on one conflict escalation, one emotional turn, and one retention hook.',
    directorGuidance:
      'Prioritize readable blocking, strong emotional beats, and vertical-first framing.',
    assetGuidance:
      'Extract only reusable core assets: protagonists, recurring locations, signature props, and state-changing items.',
    storyboardGuidance:
      'Each shot should advance conflict, reveal emotion, or prepare a reversal.',
    videoPromptGuidance:
      'Write concrete prompts with subject, action, framing, environment, and motion.',
  },
  {
    key: 'sweet_romance',
    label: 'Sweet Romance',
    summary: 'Emotional push-pull, micro expressions, and intimacy built through distance shifts.',
    keywords: ['romance', 'love', 'sweet', 'dating', 'marriage', 'crush', 'cp', '爱情', '甜宠', '恋爱', '先婚后爱', '暗恋', '总裁', '心动'],
    narrativeGuidance:
      'Use restrained expression and emotional push-pull. Let feelings emerge through pauses, glances, and distance changes.',
    directorGuidance:
      'Favor close-up progression, eye-line tension, and distance-based staging.',
    assetGuidance:
      'Prioritize the two leads, emotionally meaningful props, signature costumes, and intimate recurring locations.',
    storyboardGuidance:
      'Build romance through observe, approach, hesitate, retreat, and reconnect.',
    videoPromptGuidance:
      'Emphasize subtle gestures, breathing, gaze direction, and restrained body language.',
  },
  {
    key: 'comedy_humor',
    label: 'Comedy Humor',
    summary: 'Expectation subversion, timing-driven reveals, and strong reaction shots.',
    keywords: ['comedy', 'funny', 'humor', 'joke', 'parody', 'absurd', '搞笑', '喜剧', '反转笑点', '荒诞'],
    narrativeGuidance:
      'Design scenes around setup, delay, escalation, and payoff. Humor should come from character collision and expectation reversal.',
    directorGuidance:
      'Use reaction shots, clean reveals, and timing-sensitive transitions.',
    assetGuidance:
      'Keep recurring comedic props, strong silhouettes, and locations that support visual contrast.',
    storyboardGuidance:
      'Alternate setup coverage with reaction emphasis and save the clearest reveal angle for the punchline.',
    videoPromptGuidance:
      'Describe the comedic action precisely, including who reacts and how the reveal lands.',
  },
  {
    key: 'urban_workplace',
    label: 'Urban Workplace',
    summary: 'Status games, social pressure, and emotional conflict under professional surfaces.',
    keywords: ['office', 'workplace', 'boss', 'company', 'corporate', 'career', '职场', '公司', '总监', '上司', '项目', '升职', '打工'],
    narrativeGuidance:
      'Build conflict from incentives, hierarchy, reputation, and trade-offs.',
    directorGuidance:
      'Frame status through spacing, height, isolation, and interruption.',
    assetGuidance:
      'Extract office zones, meeting spaces, work devices, and rank-signaling props.',
    storyboardGuidance:
      'Shots should make power visible: who controls space, who is cornered, who interrupts.',
    videoPromptGuidance:
      'Describe realistic professional environments and restrained but tense performance beats.',
  },
  {
    key: 'xianxia_fantasy',
    label: 'Xianxia Fantasy',
    summary: 'Destiny, cultivation, ritual atmosphere, and mythic emotional stakes.',
    keywords: ['xianxia', 'fantasy', 'immortal', 'cultivation', 'sect', 'demon', '仙侠', '修仙', '宗门', '天命', '飞升'],
    narrativeGuidance:
      'Treat emotion and fate as linked forces through vows, taboo, sacrifice, and cultivation stakes.',
    directorGuidance:
      'Use composed frames, ritual pacing, and scenic reveal beats.',
    assetGuidance:
      'Prioritize distinctive robes, weapons, magical objects, sect spaces, and transformed states.',
    storyboardGuidance:
      'Balance spectacle with clarity so every fantasy shot still preserves readable action and emotion.',
    videoPromptGuidance:
      'Describe mystical motion, costume flow, environmental energy, and cinematic atmosphere without becoming vague.',
  },
  {
    key: 'mystery_thriller',
    label: 'Mystery Thriller',
    summary: 'Suspicion, hidden information, pressure, and progressive revelation.',
    keywords: ['mystery', 'thriller', 'crime', 'case', 'secret', 'murder', '悬疑', '推理', '案件', '秘密', '真相', '调查'],
    narrativeGuidance:
      'Reveal information in controlled layers. Each scene should add a clue, shift suspicion, or raise the cost of knowing.',
    directorGuidance:
      'Use occlusion, selective emphasis, and perspective control while keeping the viewer oriented.',
    assetGuidance:
      'Extract clue props, evidence states, investigation spaces, and identity-signaling looks.',
    storyboardGuidance:
      'Favor shots that hide and reveal with purpose. Every close shot should point to a clue, lie, or emotional fracture.',
    videoPromptGuidance:
      'Foreground suspicion, clue-bearing actions, and tension in gaze, pacing, and environment.',
  },
];

function queryAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    conn.query(sql, params, (err, data) => {
      if (err) return reject(err);
      resolve(data);
    });
  });
}

function requireLogin(req, res) {
  if (!req.session.user) {
    res.status(401).json({
      success: false,
      message: '请先登录后再使用短剧模块',
    });
    return false;
  }

  return true;
}

function normalizeProject(row) {
  if (!row) return null;
  return {
    ...row,
    target_episode_count: Number(row.target_episode_count || 0),
    episode_duration: Number(row.episode_duration || 0),
  };
}

function parseJsonSafe(value, fallback) {
  try {
    return JSON.parse(value);
  } catch (error) {
    return fallback;
  }
}

function extractJsonArray(text) {
  const raw = String(text || '').trim();
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) return [];
  return parseJsonSafe(match[0], []);
}

function cleanText(value, maxLength = 20000) {
  const text = String(value || '').trim();
  return text.length <= maxLength ? text : text.slice(0, maxLength);
}

function buildStoryPackText(project, chapters = []) {
  const chapterText = chapters.map((chapter) => `${chapter.title || ''}\n${chapter.content || ''}`).join('\n');
  return [
    project?.title || '',
    project?.synopsis || '',
    project?.style || '',
    project?.source_type || '',
    chapterText,
  ]
    .join('\n')
    .toLowerCase();
}

function inferStoryPack(project, chapters = []) {
  const text = buildStoryPackText(project, chapters);
  let bestPack = STORY_PACKS[0];
  let bestScore = 0;

  for (const pack of STORY_PACKS.slice(1)) {
    const score = pack.keywords.reduce((total, keyword) => {
      if (!keyword) return total;
      return text.includes(String(keyword).toLowerCase()) ? total + 1 : total;
    }, 0);

    if (score > bestScore) {
      bestPack = pack;
      bestScore = score;
    }
  }

  return { ...bestPack, confidence: bestScore };
}

function describeStoryPack(project, chapters = []) {
  const pack = inferStoryPack(project, chapters);
  return {
    key: pack.key,
    label: pack.label,
    summary: pack.summary,
    confidence: pack.confidence,
  };
}

function getStoryPackGuidance(stage, pack) {
  if (!pack) return '';

  const stageSpecific = {
    [STAGES.events]:
      'When extracting events, preserve only the beats that matter for retention, escalation, or emotional transformation.',
    [STAGES.skeleton]:
      `Apply this logic to the episode spine: ${pack.narrativeGuidance}`,
    [STAGES.adaptation]:
      `Apply this logic to adaptation choices: ${pack.narrativeGuidance}`,
    [STAGES.script]:
      `Apply this logic to scene writing: ${pack.narrativeGuidance}`,
    [STAGES.assets]:
      `Apply this logic to asset extraction: ${pack.assetGuidance}`,
    [STAGES.director]:
      `Apply this logic to directing decisions: ${pack.directorGuidance}`,
    [STAGES.storyboard]:
      `Apply this logic to storyboard design: ${pack.storyboardGuidance}`,
    [STAGES.videoPrompts]:
      `Apply this logic to video prompting: ${pack.videoPromptGuidance}`,
  };

  return [
    `Detected story pack: ${pack.label}.`,
    `Pack summary: ${pack.summary}`,
    stageSpecific[stage] || '',
  ]
    .filter(Boolean)
    .join('\n');
}

function parseVideoSizeByRatio(videoRatio = '9:16') {
  const ratio = String(videoRatio || '').trim();
  if (ratio === '16:9') return { width: 1280, height: 720 };
  if (ratio === '1:1') return { width: 1024, height: 1024 };
  return { width: 720, height: 1280 };
}

function normalizeVideoFrameCount(durationSeconds, frameRate = 16) {
  const safeDuration = Math.min(Math.max(Number(durationSeconds) || 5, 3), 10);
  const targetFrames = Math.max(Math.ceil(safeDuration * frameRate), 49);
  const normalizedFrames = Math.ceil((targetFrames - 1) / 8) * 8 + 1;
  return {
    safeDuration,
    numFrames: Math.max(normalizedFrames, 49),
  };
}

function hasExplicitDemographicSetting(text = '') {
  const value = String(text || '').toLowerCase();
  if (!value) return false;

  const patterns = [
    /亚洲|东亚|中国|日韩|asian|east asian|chinese|japanese|korean/,
    /\b1[89]\b|\b2\d\b|\b30\b|18-30|18 to 30|young adult|青年|年轻|成年/,
    /白人|黑人|欧美|拉丁|中东|caucasian|white|black|latino|arab/,
    /child|kid|teen|elderly|old|middle-aged|儿童|未成年|少年|中年|老年/,
  ];

  return patterns.some((pattern) => pattern.test(value));
}

function ensureDefaultCharacterRule(text = '') {
  const value = String(text || '').trim();
  if (!value) return DEFAULT_CHARACTER_RULE;
  if (hasExplicitDemographicSetting(value)) return value;
  return `${value}。${DEFAULT_CHARACTER_RULE}`;
}

function normalizeAssetText(value, maxLength = 400) {
  return cleanText(String(value || '').replace(/\s+/g, ' ').trim(), maxLength);
}

function getRoleAssets(assets = []) {
  if (!Array.isArray(assets)) return [];
  return assets.filter((item) => String(item?.type || '').trim() === 'role' && String(item?.name || '').trim());
}

function buildRoleAnchor(asset) {
  const name = normalizeAssetText(asset?.name, 60);
  const description = normalizeAssetText(asset?.description, 220);
  const prompt = normalizeAssetText(asset?.prompt, 260);
  const parts = [description, prompt].filter(Boolean);
  if (!name) return '';
  if (!parts.length) return `${name}：保持同一人物外观底模一致`;
  return `${name}：${parts.join('；')}`;
}

function buildCharacterConsistencyGuide(assets = []) {
  const roleAnchors = getRoleAssets(assets).map(buildRoleAnchor).filter(Boolean).slice(0, 16);
  const lines = [
    `人物一致性总规则：${CHARACTER_CONSISTENCY_RULE}`,
    roleAnchors.length ? `角色统一设定：${roleAnchors.join(' / ')}` : '',
  ].filter(Boolean);
  return lines.join('\n');
}

function buildCharacterConsistencySuffix(prompt = '', assets = []) {
  const guide = buildCharacterConsistencyGuide(assets);
  const value = String(prompt || '').trim();
  if (!guide) return ensureDefaultCharacterRule(value);
  if (!value) return `${DEFAULT_CHARACTER_RULE}。${guide}`;
  if (value.includes(CHARACTER_CONSISTENCY_RULE)) return ensureDefaultCharacterRule(value);
  return ensureDefaultCharacterRule(`${value}。${guide}`);
}

function buildAssetPromptContext(assets = []) {
  const roles = getRoleAssets(assets)
    .map((asset) => ({
      name: normalizeAssetText(asset?.name, 60),
      description: normalizeAssetText(asset?.description, 220),
      prompt: normalizeAssetText(asset?.prompt, 260),
    }))
    .filter((item) => item.name)
    .slice(0, 16);

  const scenes = (Array.isArray(assets) ? assets : [])
    .filter((item) => ['scene', 'tool'].includes(String(item?.type || '').trim()) && String(item?.name || '').trim())
    .map((asset) => ({
      name: normalizeAssetText(asset?.name, 60),
      type: normalizeAssetText(asset?.type, 20),
      description: normalizeAssetText(asset?.description, 180),
    }))
    .slice(0, 24);

  return {
    roles,
    scenes,
    consistencyGuide: buildCharacterConsistencyGuide(assets),
  };
}

function extractVideoStatusPayload(data) {
  const findFirstUrl = (value) => {
    if (!value) return null;
    if (typeof value === 'string') return /^https?:\/\//i.test(value) ? value : null;
    if (Array.isArray(value)) {
      for (const item of value) {
        const found = findFirstUrl(item);
        if (found) return found;
      }
      return null;
    }
    if (typeof value === 'object') {
      const preferredKeys = ['url', 'video_url', 'videoUrl', 'file_url', 'download_url', 'output_url', 'result_url'];
      for (const key of preferredKeys) {
        const found = findFirstUrl(value[key]);
        if (found) return found;
      }
      for (const item of Object.values(value)) {
        const found = findFirstUrl(item);
        if (found) return found;
      }
    }
    return null;
  };

  const taskId = data?.id || data?.task_id || data?.data?.id || data?.data?.task_id || null;
  const videoId = data?.video_id || data?.data?.video_id || null;
  const status = data?.status || data?.data?.status || 'submitted';
  const videoUrl =
    data?.url ||
    data?.video_url ||
    data?.videoUrl ||
    data?.file_url ||
    data?.download_url ||
    data?.output?.url ||
    data?.output?.video_url ||
    data?.output?.videoUrl ||
    data?.data?.url ||
    data?.data?.video_url ||
    data?.data?.videoUrl ||
    findFirstUrl(data?.result) ||
    findFirstUrl(data?.results) ||
    findFirstUrl(data?.outputs) ||
    findFirstUrl(data) ||
    null;

  return {
    taskId,
    videoId,
    status,
    videoUrl,
    progress: Number(data?.progress ?? data?.data?.progress ?? 0) || 0,
    raw: data,
  };
}

function getAiErrorMessage(error) {
  if (error?.code === 'ECONNABORTED') return '视频服务响应较慢，请稍后重试';
  if ([503, 504].includes(error?.response?.status)) return '视频服务暂时繁忙，请稍后重试';
  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.response?.data?.detail ||
    error?.error?.message ||
    error?.message ||
    '未知错误'
  );
}

function isHttpUrl(value = '') {
  try {
    const parsed = new URL(String(value));
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (error) {
    return false;
  }
}

function isLocalUploadUrl(value = '') {
  return /^\/uploads\//i.test(String(value || '').trim());
}

function isVideoTaskId(value = '') {
  return /^(task|video)[_-]/i.test(String(value || '').trim());
}

function buildShortDramaVideoPayload(project, shot, assets = []) {
  const { width, height } = parseVideoSizeByRatio(project.video_ratio);
  const frameRate = 24;
  const shotDuration = Math.min(Number(project.episode_duration || 60), 6);
  const { numFrames } = normalizeVideoFrameCount(shotDuration, frameRate);
  const prompt = buildCharacterConsistencySuffix(String(shot.video_prompt || shot.action || '').trim(), assets);
  const imageUrl = String(shot.image_url || '').trim();
  const negativePrompt = cleanText(
    [
      'low quality',
      'blurry',
      'distorted face',
      'deformed hands',
      'flicker',
      'artifact',
      'extra limbs',
      'text watermark',
      'subtitle',
      'non-asian face',
      'child',
      'elderly',
      'middle-aged',
    ].join(', '),
    600
  );

  const payload = {
    model: aiConfig.models.video,
    prompt,
    width,
    height,
    frame_rate: frameRate,
    num_frames: numFrames,
    negative_prompt: negativePrompt,
  };

  if (imageUrl && isHttpUrl(imageUrl)) {
    payload.image = imageUrl;
    payload.mode = 'ti2vid';
  }

  return payload;
}

function toPublicUploadUrl(fileName) {
  return `/uploads/${fileName}`;
}

function getShortDramaVideoDir() {
  const dir = path.join(getUploadsDir(), 'short-drama');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getUploadPathFromUrl(uploadUrl = '') {
  const cleanUrl = String(uploadUrl || '').split('?')[0];
  const match = cleanUrl.match(/\/uploads\/(.+)$/i);
  if (!match) return null;

  const relativePath = decodeURIComponent(match[1]).replace(/[\\/]+/g, path.sep);
  const uploadsDir = getUploadsDir();
  const resolvedPath = path.resolve(uploadsDir, relativePath);
  if (!resolvedPath.startsWith(path.resolve(uploadsDir))) return null;
  return resolvedPath;
}

function getSafeVideoFileName(prefix, extension = 'mp4') {
  const normalizedExtension = String(extension || 'mp4').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'mp4';
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}.${normalizedExtension}`;
}

async function downloadVideoToLocal(mediaUrl, filePrefix) {
  if (!isHttpUrl(mediaUrl)) {
    throw new Error('当前镜头还没有可下载的视频地址');
  }

  const targetDir = getShortDramaVideoDir();
  const fileName = getSafeVideoFileName(filePrefix, 'mp4');
  const filePath = path.join(targetDir, fileName);

  const response = await axios.get(mediaUrl, {
    responseType: 'stream',
    timeout: 300000,
    headers: {
      'User-Agent': 'lightweight-ai-pioneer/1.0',
    },
  });

  await new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(filePath);
    response.data.pipe(writer);
    writer.on('finish', resolve);
    writer.on('error', reject);
  });

  return {
    filePath,
    publicUrl: toPublicUploadUrl(`short-drama/${fileName}`),
  };
}

async function createVideoTask(payload) {
  const retriableStatusCodes = new Set([429, 500, 502, 503, 504]);
  let lastError = null;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await axios.post(`${aiConfig.baseURL}/videos`, payload, {
        headers: {
          Authorization: `Bearer ${aiConfig.apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 300000,
      });

      const task = extractVideoStatusPayload(response.data);
      if (!task.taskId && !task.videoId && !task.videoUrl) {
        throw new Error('视频服务未返回任务 ID、视频 ID 或视频地址');
      }

      return task;
    } catch (error) {
      lastError = error;
      const status = error?.response?.status;
      const isRetriable = error?.code === 'ECONNABORTED' || retriableStatusCodes.has(status);
      if (!isRetriable || attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }

  throw lastError;
}

async function getVideoTask(taskId) {
  const identifier = String(taskId || '').trim();
  const headers = {
    Authorization: `Bearer ${aiConfig.apiKey}`,
  };

  if (/^video[_-]/i.test(identifier)) {
    const baseOrigin = String(aiConfig.baseURL || '').replace(/\/v1\/?$/i, '');
    const response = await axios.get(`${baseOrigin}/agnesapi`, {
      headers,
      params: {
        video_id: identifier,
        model_name: aiConfig.models.video,
      },
      timeout: 60000,
    });
    return extractVideoStatusPayload(response.data);
  }

  const response = await axios.get(`${aiConfig.baseURL}/videos/${identifier}`, {
    headers,
    timeout: 60000,
  });
  return extractVideoStatusPayload(response.data);
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', args, { windowsHide: true });
    let stderr = '';

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) return resolve();
      reject(new Error(stderr.trim() || `ffmpeg exited with code ${code}`));
    });
  });
}

function hasAudioStream(inputPath) {
  return new Promise((resolve) => {
    const child = spawn(
      'ffprobe',
      [
        '-v',
        'error',
        '-select_streams',
        'a:0',
        '-show_entries',
        'stream=codec_type',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        inputPath,
      ],
      { windowsHide: true }
    );
    let stdout = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.on('error', () => resolve(false));
    child.on('close', (code) => {
      resolve(code === 0 && stdout.toLowerCase().includes('audio'));
    });
  });
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(Math.max(number, min), max);
}

function normalizeEditPlan(plan = {}) {
  return {
    start: clampNumber(plan.start, 0, 3600, 0),
    duration: clampNumber(plan.duration, 1, 600, 0),
    speed: clampNumber(plan.speed, 0.25, 4, 1),
    mute: Boolean(plan.mute),
    volume: clampNumber(plan.volume, 0, 3, 1),
    crop: ['none', '9:16', '16:9', '1:1'].includes(plan.crop) ? plan.crop : 'none',
    caption: String(plan.caption || '').trim().slice(0, 80),
  };
}

async function buildAiEditPlan(instruction, shot) {
  const fallback = normalizeEditPlan({});
  const text = String(instruction || '').trim();
  if (!text) return fallback;

  const completion = await openai.chat.completions.create({
    model: aiConfig.models.chat,
    temperature: 0.1,
    messages: [
      {
        role: 'system',
        content: [
          'You convert natural language video edit instructions into JSON only.',
          'Return a JSON object with fields: start, duration, speed, mute, volume, crop, caption.',
          'crop must be one of none, 9:16, 16:9, 1:1.',
          'Do not output markdown.',
        ].join('\n'),
      },
      {
        role: 'user',
        content: JSON.stringify({
          instruction: text,
          shot: {
            episode_no: shot.episode_no,
            shot_no: shot.shot_no,
            scene: shot.scene,
            action: shot.action,
            dialogue: shot.dialogue,
            camera: shot.camera,
            video_prompt: shot.video_prompt,
          },
        }),
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content || '{}';
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  const parsed = parseJsonSafe(jsonMatch ? jsonMatch[0] : raw, {});
  return normalizeEditPlan(parsed);
}

function buildFfmpegEditArgs(inputPath, outputPath, plan) {
  const args = ['-y'];

  if (plan.start > 0) args.push('-ss', String(plan.start));
  if (plan.duration > 0) args.push('-t', String(plan.duration));
  args.push('-i', inputPath);

  const videoFilters = [];
  if (plan.crop === '9:16') {
    videoFilters.push('crop=ih*9/16:ih');
  } else if (plan.crop === '16:9') {
    videoFilters.push('crop=iw:iw*9/16');
  } else if (plan.crop === '1:1') {
    videoFilters.push('crop=min(iw\\,ih):min(iw\\,ih)');
  }

  if (plan.speed !== 1) {
    videoFilters.push(`setpts=${(1 / plan.speed).toFixed(5)}*PTS`);
  }

  if (plan.caption) {
    const safeCaption = plan.caption.replace(/[\\:']/g, '\\$&');
    videoFilters.push(`drawtext=text='${safeCaption}':x=(w-text_w)/2:y=h-(text_h*2):fontsize=30:fontcolor=white:borderw=2`);
  }

  if (videoFilters.length) {
    args.push('-vf', videoFilters.join(','));
  }

  if (plan.mute) {
    args.push('-an');
  } else {
    const audioFilters = [];
    if (plan.speed !== 1) {
      const speed = plan.speed;
      if (speed >= 0.5 && speed <= 2) {
        audioFilters.push(`atempo=${speed}`);
      }
    }
    if (plan.volume !== 1) {
      audioFilters.push(`volume=${plan.volume}`);
    }
    if (audioFilters.length) {
      args.push('-af', audioFilters.join(','));
    }
  }

  args.push(outputPath);
  return args;
}

function serializeTags(tags) {
  if (!tags) return '[]';
  if (Array.isArray(tags)) return JSON.stringify(tags.map((tag) => String(tag || '').trim()).filter(Boolean));
  if (typeof tags === 'string') {
    return JSON.stringify(
      tags
        .split(/[,\n]+/)
        .map((tag) => tag.trim())
        .filter(Boolean)
    );
  }
  return '[]';
}

function getTargetVideoSize(videoRatio = '9:16') {
  const { width, height } = parseVideoSizeByRatio(videoRatio);
  return { width, height };
}

function escapeDrawText(value = '') {
  return String(value || '').replace(/[\\:']/g, '\\$&');
}

function buildEditorClipArgs(inputPath, outputPath, plan, targetSize, hasAudio) {
  const args = ['-y'];
  if (plan.start > 0) args.push('-ss', String(plan.start));
  if (plan.duration > 0) args.push('-t', String(plan.duration));
  args.push('-i', inputPath);
  const needsSilentAudio = plan.mute || !hasAudio;
  if (needsSilentAudio) {
    args.push('-f', 'lavfi', '-t', String(plan.duration || 6), '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100');
  }

  const videoFilters = [];
  if (plan.crop === '9:16') {
    videoFilters.push('crop=ih*9/16:ih');
  } else if (plan.crop === '16:9') {
    videoFilters.push('crop=iw:iw*9/16');
  } else if (plan.crop === '1:1') {
    videoFilters.push('crop=min(iw\\,ih):min(iw\\,ih)');
  }
  if (plan.speed !== 1) {
    videoFilters.push(`setpts=${(1 / plan.speed).toFixed(5)}*PTS`);
  }
  if (plan.caption) {
    videoFilters.push(`drawtext=text='${escapeDrawText(plan.caption)}':x=(w-text_w)/2:y=h-(text_h*2):fontsize=30:fontcolor=white:borderw=2`);
  }
  videoFilters.push(`scale=${targetSize.width}:${targetSize.height}:force_original_aspect_ratio=decrease`);
  videoFilters.push(`pad=${targetSize.width}:${targetSize.height}:(ow-iw)/2:(oh-ih)/2`);
  videoFilters.push('setsar=1');
  videoFilters.push('fps=30');
  videoFilters.push('format=yuv420p');

  args.push('-vf', videoFilters.join(','));
  args.push('-map', '0:v:0');
  if (needsSilentAudio) {
    args.push('-map', '1:a:0');
  } else {
    const audioFilters = [];
    if (plan.speed !== 1 && plan.speed >= 0.5 && plan.speed <= 2) audioFilters.push(`atempo=${plan.speed}`);
    if (plan.volume !== 1) audioFilters.push(`volume=${plan.volume}`);
    if (audioFilters.length) args.push('-af', audioFilters.join(','));
    args.push('-map', '0:a:0');
  }
  args.push(
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-ar',
    '44100',
    '-ac',
    '2',
    '-b:a',
    '128k',
    '-shortest',
    '-movflags',
    '+faststart',
    outputPath
  );
  return args;
}

function buildEditorConcatArgs(filePaths = [], outputPath) {
  const args = ['-y'];
  filePaths.forEach((filePath) => {
    args.push('-i', filePath);
  });

  const inputs = filePaths.map((_, index) => `[${index}:v:0][${index}:a:0]`).join('');
  args.push(
    '-filter_complex',
    `${inputs}concat=n=${filePaths.length}:v=1:a=1[outv][outa]`,
    '-map',
    '[outv]',
    '-map',
    '[outa]',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-ar',
    '44100',
    '-ac',
    '2',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    outputPath
  );
  return args;
}

async function insertExportedWork(userId, project, videoUrl, payload, timelineLength) {
  const createdAt = new Date().toISOString();
  const title = cleanText(payload.title || `${project.title || 'AI短剧'} 剪辑版`, 120);
  const description = cleanText(payload.description || `由 AI 短剧剪辑台导出的 ${timelineLength} 段成片。`, 1000);
  const prompt = cleanText(payload.prompt || [project.title, project.synopsis, project.style].filter(Boolean).join('\n'), 6000) || title;
  const tags = serializeTags(payload.tags || ['AI短剧', '剪辑台', project.title].filter(Boolean));

  const result = await queryAsync(
    `
      INSERT INTO works
      (
        title, description, image_url, video_url, media_type,
        tags, prompt, author, is_public, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      title,
      description,
      null,
      videoUrl,
      'video',
      tags,
      prompt,
      userId,
      Number(payload.isPublic) ? 1 : 0,
      createdAt,
      createdAt,
    ]
  );

  return {
    id: result.insertId,
    title,
    description,
    video_url: videoUrl,
    media_type: 'video',
    tags: parseJsonSafe(tags, []),
    prompt,
    author: userId,
    is_public: Number(payload.isPublic) ? 1 : 0,
    created_at: createdAt,
    updated_at: createdAt,
  };
}

function normalizeEditorTimeline(items = []) {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => ({
      clipId: cleanText(item?.clipId || '', 120),
      storyboardId: Number(item?.storyboardId || item?.id),
      start: item?.start,
      duration: item?.duration,
      speed: item?.speed,
      mute: item?.mute,
      volume: item?.volume,
      crop: item?.crop,
      caption: cleanText(item?.caption || '', 200),
    }))
    .filter((item) => Number.isInteger(item.storyboardId) && item.storyboardId > 0)
    .slice(0, 60);
}

async function fetchProjectForUser(projectId, user) {
  const rows = await queryAsync(
    `
      SELECT *
      FROM short_drama_projects
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `,
    [projectId, user.id]
  );
  return normalizeProject(rows[0]);
}

async function getChapters(projectId) {
  return queryAsync(
    `
      SELECT *
      FROM short_drama_chapters
      WHERE project_id = ?
      ORDER BY chapter_order ASC, id ASC
    `,
    [projectId]
  );
}

async function getOutputs(projectId) {
  const rows = await queryAsync(
    `
      SELECT *
      FROM short_drama_outputs
      WHERE project_id = ?
      ORDER BY id ASC
    `,
    [projectId]
  );

  return rows.reduce((acc, item) => {
    acc[item.stage] = {
      content: item.content,
      meta: parseJsonSafe(item.meta_json || '{}', {}),
      updated_at: item.updated_at,
    };
    return acc;
  }, {});
}

async function getAssets(projectId) {
  return queryAsync(
    `
      SELECT *
      FROM short_drama_assets
      WHERE project_id = ?
      ORDER BY type ASC, id ASC
    `,
    [projectId]
  );
}

async function getStoryboards(projectId) {
  return queryAsync(
    `
      SELECT *
      FROM short_drama_storyboards
      WHERE project_id = ?
      ORDER BY episode_no ASC, shot_no ASC, id ASC
    `,
    [projectId]
  );
}

async function upsertOutput(projectId, stage, content, meta = {}) {
  await queryAsync(
    `
      INSERT INTO short_drama_outputs (project_id, stage, content, meta_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT(project_id, stage) DO UPDATE SET
        content = excluded.content,
        meta_json = excluded.meta_json,
        updated_at = CURRENT_TIMESTAMP
    `,
    [projectId, stage, content, JSON.stringify(meta)]
  );
}

async function updateProjectStatus(projectId, status) {
  await queryAsync(
    `
      UPDATE short_drama_projects
      SET status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `,
    [status, projectId]
  );
}

async function generateText(systemPrompt, userPrompt, temperature = 0.7) {
  const completion = await openai.chat.completions.create({
    model: aiConfig.models.chat,
    temperature,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  return completion.choices[0]?.message?.content?.trim() || '';
}

function buildProjectContext(project, chapters, outputs = {}) {
  const storyPack = inferStoryPack(project, chapters);
  const chapterText = chapters
    .map((chapter) => {
      const title = chapter.title ? `《${chapter.title}》` : `第 ${chapter.chapter_order} 章`;
      return `${title}\n${cleanText(chapter.content, 6000)}`;
    })
    .join('\n\n');

  return [
    `项目标题：${project.title}`,
    `来源类型：${project.source_type}`,
    `目标集数：${project.target_episode_count}`,
    `单集时长：${project.episode_duration} 秒`,
    `视频画幅：${project.video_ratio}`,
    `识别题材：${storyPack.label}`,
    `题材摘要：${storyPack.summary}`,
    `展示语言规则：${DISPLAY_LANGUAGE_RULE}`,
    `人物默认规则：${DEFAULT_CHARACTER_RULE}`,
    `人物一致性规则：${CHARACTER_CONSISTENCY_RULE}`,
    `视觉风格：${project.style || '未指定'}`,
    `项目简介：${project.synopsis || '未填写'}`,
    outputs[STAGES.events]?.content ? `事件提炼：\n${outputs[STAGES.events].content}` : '',
    outputs[STAGES.skeleton]?.content ? `故事骨架：\n${outputs[STAGES.skeleton].content}` : '',
    outputs[STAGES.adaptation]?.content ? `改编策略：\n${outputs[STAGES.adaptation].content}` : '',
    outputs[STAGES.script]?.content ? `剧本：\n${outputs[STAGES.script].content}` : '',
    outputs[STAGES.director]?.content ? `导演手册：\n${outputs[STAGES.director].content}` : '',
    outputs[STAGES.storyboard]?.content ? `分镜表：\n${outputs[STAGES.storyboard].content}` : '',
    chapterText ? `原始文本：\n${chapterText}` : '',
  ]
    .filter(Boolean)
    .join('\n\n---\n\n');
}

function getStagePrompt(stage, project, chapters = []) {
  const storyPack = inferStoryPack(project, chapters);
  const common = [
    'You are a senior AI short drama writer and production planner.',
    'Output should be directly usable for the next stage.',
    'All display-ready content must be written in Chinese unless a field explicitly requires another language.',
    'If a character demographic is not explicitly specified, default to 18-30-year-old Asian faces for all major on-screen characters.',
    'The same character must keep the same identity and appearance model across all shots. Do not change face, hairstyle, body shape, or core outfit anchors for the same named role.',
    getStoryPackGuidance(stage, storyPack),
  ]
    .filter(Boolean)
    .join('\n');

  const prompts = {
    [STAGES.events]: {
      system: `${common}\nExtract adaptation-ready events from source material.`,
      user:
        `请按章节提炼核心事件并输出 Markdown 表格。字段：章节、涉及角色、核心事件、主线关系、信息密度、预估集长、情绪强度。预估集长请贴近 ${project.episode_duration} 秒短剧节奏。`,
    },
    [STAGES.skeleton]: {
      system: `${common}\nTurn events into a short drama skeleton.`,
      user:
        `请生成 ${project.target_episode_count} 集短剧骨架，包含：总钩子、主角成长线、每集爆点、冲突升级路径、结尾悬念、保留与删改说明。`,
    },
    [STAGES.adaptation]: {
      system: `${common}\nDesign a short drama adaptation strategy.`,
      user:
        '请输出改编策略，包含：核心改编原则、删减与合并方案、人物关系强化方式、前三秒开场钩子、追更点设计、视觉制作约束。',
    },
    [STAGES.script]: {
      system: `${common}\nWrite shootable short drama scripts.`,
      user:
        `请按 ${project.target_episode_count} 集输出可拍摄短剧剧本。每集包含：标题、目标时长、场景、关键动作、画面描述、对白、转场、声音或旁白建议。`,
    },
    [STAGES.director]: {
      system: `${common}\nCreate a director playbook.`,
      user:
        '请基于剧本输出导演规划，包含：整体基调、镜头语言、角色表演方向、场景调度、资产生产优先级、分镜制作规则。',
    },
    [STAGES.videoPrompts]: {
      system: `${common}\nConvert storyboards into video prompts.`,
      user:
        '请按每个镜头输出视频提示词 JSON 数组，字段：episode_no, shot_no, action_cn, video_prompt, camera_motion, duration_seconds, negative_prompt。除字段名外，所有字段内容都使用中文；如未明确指定人物设定，默认所有主要人物为 18-30 岁亚洲面孔。同名角色跨镜头必须保持同一外观底模一致，不得把同一人物写成不同长相、不同发型或不同体态的人。',
    },
  };

  return prompts[stage] || null;
}

async function runTextStage(project, chapters, outputs, stage) {
  const prompt = getStagePrompt(stage, project, chapters);
  if (!prompt) throw new Error('不支持的生成阶段');
  const context = buildProjectContext(project, chapters, outputs);
  const content = await generateText(prompt.system, `${context}\n\n任务：${prompt.user}`);
  await upsertOutput(project.id, stage, content, {
    model: aiConfig.models.chat,
    storyPack: describeStoryPack(project, chapters),
  });
  return content;
}

async function runAssetStage(project, chapters, outputs) {
  const context = buildProjectContext(project, chapters, outputs);
  const storyPack = inferStoryPack(project, chapters);
  const content = await generateText(
    [
      'You are an asset extraction assistant for short drama production.',
      'Return JSON array only.',
      DISPLAY_LANGUAGE_RULE,
      'If a character demographic is not explicitly specified, default to 18-30-year-old Asian faces for all major on-screen characters.',
      'For role assets, write reusable identity anchors so the same character can stay visually consistent across all later storyboard and video shots.',
      `Current genre: ${storyPack.label}. ${storyPack.assetGuidance}`,
    ].join('\n'),
    `${context}\n\n请提取角色、场景、道具资产，返回 JSON 数组。每项字段：name,type,description,prompt。type 只能是 role、scene、tool。所有字段内容都使用中文；角色类资产如未明确指定人物设定，默认写成 18-30 岁亚洲面孔。对 role 类型，description 和 prompt 必须写成可复用的人物统一设定，至少覆盖身份、年龄感、脸部特征、发型、体态、核心服装锚点，并保证后续所有分镜都按同一底模延续。`,
    0.3
  );

  const assets = extractJsonArray(content)
    .filter((item) => item && item.name && ['role', 'scene', 'tool'].includes(item.type))
    .map((item) => ({
      name: String(item.name || '').trim(),
      type: String(item.type || '').trim(),
      description: String(item.description || '').trim(),
      prompt: String(item.prompt || '').trim(),
    }))
    .slice(0, 80);

  await queryAsync('DELETE FROM short_drama_assets WHERE project_id = ?', [project.id]);

  for (const asset of assets) {
    await queryAsync(
      `
        INSERT INTO short_drama_assets
        (project_id, name, type, description, prompt, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `,
      [project.id, asset.name, asset.type, asset.description, asset.prompt]
    );
  }

  await upsertOutput(project.id, STAGES.assets, assets.length ? JSON.stringify(assets, null, 2) : content, {
    model: aiConfig.models.chat,
    parsedCount: assets.length,
    storyPack: describeStoryPack(project, chapters),
  });

  return {
    content: assets.length ? JSON.stringify(assets, null, 2) : content,
    assets: await getAssets(project.id),
  };
}

async function runStoryboardStage(project, chapters, outputs) {
  const context = buildProjectContext(project, chapters, outputs);
  const assets = await getAssets(project.id);
  const storyPack = inferStoryPack(project, chapters);
  const assetPromptContext = buildAssetPromptContext(assets);
  const content = await generateText(
    [
      'You are a storyboard director for AI short drama production.',
      'Return JSON array only.',
      DISPLAY_LANGUAGE_RULE,
      'If a character demographic is not explicitly specified, default to 18-30-year-old Asian faces for all major on-screen characters.',
      'The same named character must remain the same person across every storyboard shot.',
      'Treat role assets as fixed character base models. Reuse the same face, hairstyle, body shape, and core outfit anchors for every later shot of that role.',
      `Current genre: ${storyPack.label}. ${storyPack.storyboardGuidance}`,
    ].join('\n'),
    `${context}\n\n可用资产：${JSON.stringify(assets)}\n\n角色统一设定参考：${JSON.stringify(assetPromptContext.roles)}\n\n人物一致性硬约束：${assetPromptContext.consistencyGuide}\n\n请输出分镜 JSON 数组。每项字段：episode_no,shot_no,scene,action,dialogue,camera,image_prompt,video_prompt。所有字段内容都使用中文；如未明确指定人物设定，默认所有主要人物为 18-30 岁亚洲面孔。每集控制在 5-10 个镜头。凡是同名角色重复出镜，image_prompt 与 video_prompt 都必须沿用该角色资产中的统一设定，只改动作、表情、景别、镜头和场景，不得改人物身份和长相。`,
    0.4
  );

  const storyboards = extractJsonArray(content)
    .filter((item) => item && item.episode_no && item.shot_no)
    .map((item) => ({
      episode_no: Number(item.episode_no || 1),
      shot_no: Number(item.shot_no || 1),
      scene: String(item.scene || '').trim(),
      action: String(item.action || '').trim(),
      dialogue: String(item.dialogue || '').trim(),
      camera: String(item.camera || '').trim(),
      image_prompt: buildCharacterConsistencySuffix(String(item.image_prompt || '').trim(), assets),
      video_prompt: buildCharacterConsistencySuffix(String(item.video_prompt || item.video_prompt_en || '').trim(), assets),
    }))
    .slice(0, 120);

  await queryAsync('DELETE FROM short_drama_storyboards WHERE project_id = ?', [project.id]);

  for (const item of storyboards) {
    await queryAsync(
      `
        INSERT INTO short_drama_storyboards
        (
          project_id, episode_no, shot_no, scene, action, dialogue,
          camera, image_prompt, video_prompt, created_at, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `,
      [
        project.id,
        item.episode_no,
        item.shot_no,
        item.scene,
        item.action,
        item.dialogue,
        item.camera,
        item.image_prompt,
        item.video_prompt,
      ]
    );
  }

  await upsertOutput(project.id, STAGES.storyboard, storyboards.length ? JSON.stringify(storyboards, null, 2) : content, {
    model: aiConfig.models.chat,
    parsedCount: storyboards.length,
    storyPack: describeStoryPack(project, chapters),
  });

  return {
    content: storyboards.length ? JSON.stringify(storyboards, null, 2) : content,
    storyboards: await getStoryboards(project.id),
  };
}

function sanitizeAssetInput(items = []) {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => ({
      name: cleanText(item?.name || '', 120),
      type: ['role', 'scene', 'tool'].includes(String(item?.type || '').trim()) ? String(item.type).trim() : 'role',
      description: cleanText(item?.description || '', 1200),
      prompt: cleanText(item?.prompt || '', 2000),
    }))
    .filter((item) => item.name);
}

function sanitizeStoryboardInput(items = []) {
  if (!Array.isArray(items)) return [];
  return items
    .map((item, index) => ({
      episode_no: Math.max(1, Math.min(Number(item?.episode_no) || 1, 999)),
      shot_no: Math.max(1, Math.min(Number(item?.shot_no) || index + 1, 999)),
      scene: cleanText(item?.scene || '', 600),
      action: cleanText(item?.action || '', 2000),
      dialogue: cleanText(item?.dialogue || '', 1200),
      camera: cleanText(item?.camera || '', 600),
      image_prompt: cleanText(item?.image_prompt || '', 4000),
      video_prompt: cleanText(item?.video_prompt || '', 4000),
      image_url: cleanText(item?.image_url || '', 1200),
      video_url: cleanText(item?.video_url || '', 1200),
    }))
    .filter((item) => item.scene || item.action || item.dialogue || item.video_prompt);
}

async function replaceAssets(projectId, items = []) {
  await queryAsync('DELETE FROM short_drama_assets WHERE project_id = ?', [projectId]);
  for (const item of items) {
    await queryAsync(
      `
        INSERT INTO short_drama_assets
        (project_id, name, type, description, prompt, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `,
      [projectId, item.name, item.type, item.description, item.prompt]
    );
  }
  return getAssets(projectId);
}

async function replaceStoryboards(projectId, items = []) {
  await queryAsync('DELETE FROM short_drama_storyboards WHERE project_id = ?', [projectId]);
  for (const item of items) {
    await queryAsync(
      `
        INSERT INTO short_drama_storyboards
        (
          project_id, episode_no, shot_no, scene, action, dialogue,
          camera, image_prompt, video_prompt, image_url, video_url,
          created_at, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `,
      [
        projectId,
        item.episode_no,
        item.shot_no,
        item.scene,
        item.action,
        item.dialogue,
        item.camera,
        item.image_prompt,
        item.video_prompt,
        item.image_url,
        item.video_url,
      ]
    );
  }
  return getStoryboards(projectId);
}

async function resolveStoryboardVideo(project, storyboardId) {
  const rows = await queryAsync(
    `
      SELECT *
      FROM short_drama_storyboards
      WHERE id = ? AND project_id = ?
      LIMIT 1
    `,
    [storyboardId, project.id]
  );

  const shot = rows[0];
  if (!shot) {
    const error = new Error('镜头不存在');
    error.statusCode = 404;
    throw error;
  }

  const currentVideo = String(shot.video_url || '').trim();
  if (!currentVideo) {
    const error = new Error('该镜头还没有视频');
    error.statusCode = 400;
    throw error;
  }

  if (isLocalUploadUrl(currentVideo)) {
    const localPath = getUploadPathFromUrl(currentVideo);
    if (!localPath || !fs.existsSync(localPath)) {
      const error = new Error('本地视频文件不存在');
      error.statusCode = 404;
      throw error;
    }
    return {
      shot,
      saved: false,
      localPath,
      publicUrl: currentVideo,
    };
  }

  if (isVideoTaskId(currentVideo)) {
    const task = await getVideoTask(currentVideo);
    if (!task.videoUrl) {
      const error = new Error(`视频任务仍在处理中：${task.status || 'submitted'}`);
      error.statusCode = 409;
      error.data = task;
      throw error;
    }

    const downloaded = await downloadVideoToLocal(task.videoUrl, `project${project.id}_shot${shot.id}`);
    await queryAsync(
      `
        UPDATE short_drama_storyboards
        SET video_url = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND project_id = ?
      `,
      [downloaded.publicUrl, shot.id, project.id]
    );

    return {
      shot: { ...shot, video_url: downloaded.publicUrl },
      saved: true,
      localPath: downloaded.filePath,
      publicUrl: downloaded.publicUrl,
    };
  }

  if (isHttpUrl(currentVideo)) {
    const downloaded = await downloadVideoToLocal(currentVideo, `project${project.id}_shot${shot.id}`);
    await queryAsync(
      `
        UPDATE short_drama_storyboards
        SET video_url = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND project_id = ?
      `,
      [downloaded.publicUrl, shot.id, project.id]
    );
    return {
      shot: { ...shot, video_url: downloaded.publicUrl },
      saved: true,
      localPath: downloaded.filePath,
      publicUrl: downloaded.publicUrl,
    };
  }

  const error = new Error('无法识别当前视频地址');
  error.statusCode = 400;
  throw error;
}

async function refreshStoryboardVideoStatus(project, storyboardId) {
  const rows = await queryAsync(
    `
      SELECT *
      FROM short_drama_storyboards
      WHERE id = ? AND project_id = ?
      LIMIT 1
    `,
    [storyboardId, project.id]
  );
  const shot = rows[0];
  if (!shot) throw new Error('镜头不存在');

  const currentVideo = String(shot.video_url || '').trim();
  if (!currentVideo) {
    return {
      kind: 'empty',
      status: 'idle',
      progress: 0,
      taskId: '',
      videoUrl: '',
      raw: null,
      storyboards: await getStoryboards(project.id),
    };
  }

  if (isLocalUploadUrl(currentVideo)) {
    return {
      kind: 'local',
      status: 'completed',
      progress: 100,
      taskId: '',
      videoUrl: currentVideo,
      raw: null,
      storyboards: await getStoryboards(project.id),
    };
  }

  if (isHttpUrl(currentVideo) && !isVideoTaskId(currentVideo)) {
    return {
      kind: 'remote',
      status: 'completed',
      progress: 100,
      taskId: '',
      videoUrl: currentVideo,
      raw: null,
      storyboards: await getStoryboards(project.id),
    };
  }

  const task = await getVideoTask(currentVideo);
  if (task.videoUrl) {
    await queryAsync(
      `
        UPDATE short_drama_storyboards
        SET video_url = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND project_id = ?
      `,
      [task.videoUrl, shot.id, project.id]
    );
  }

  return {
    kind: task.videoUrl ? 'remote' : 'task',
    status: task.status || 'unknown',
    progress: task.videoUrl ? 100 : Number(task.progress || 0),
    taskId: currentVideo,
    videoUrl: task.videoUrl || '',
    raw: task.raw,
    storyboards: await getStoryboards(project.id),
  };
}

router.get('/projects', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const data = await queryAsync(
      `
        SELECT *
        FROM short_drama_projects
        WHERE user_id = ?
        ORDER BY datetime(updated_at) DESC, id DESC
      `,
      [req.session.user.id]
    );

    res.json({
      success: true,
      data: data.map(normalizeProject),
    });
  } catch (error) {
    console.error('Failed to list short drama projects:', error);
    res.status(500).json({ success: false, message: '获取短剧项目失败' });
  }
});

router.post('/projects', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const payload = req.body || {};
    const title = String(payload.title || '').trim();
    const sourceText = String(payload.sourceText || '').trim();

    if (!title) {
      return res.status(400).json({ success: false, message: '项目标题不能为空' });
    }

    if (!sourceText) {
      return res.status(400).json({ success: false, message: '短剧原文或创意不能为空' });
    }

    const result = await queryAsync(
      `
        INSERT INTO short_drama_projects
        (
          user_id, title, source_type, synopsis, style,
          target_episode_count, episode_duration, video_ratio,
          status, created_at, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `,
      [
        req.session.user.id,
        title,
        String(payload.sourceType || 'original').trim(),
        String(payload.synopsis || '').trim(),
        String(payload.style || '').trim(),
        Math.max(1, Math.min(Number(payload.targetEpisodeCount) || 3, 24)),
        Math.max(15, Math.min(Number(payload.episodeDuration) || 60, 180)),
        String(payload.videoRatio || '9:16').trim(),
      ]
    );

    await queryAsync(
      `
        INSERT INTO short_drama_chapters
        (project_id, chapter_order, title, content, created_at, updated_at)
        VALUES (?, 1, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `,
      [result.insertId, title, sourceText]
    );

    const project = await fetchProjectForUser(result.insertId, req.session.user);
    res.status(201).json({
      success: true,
      message: '短剧项目已创建',
      data: project,
    });
  } catch (error) {
    console.error('Failed to create short drama project:', error);
    res.status(500).json({ success: false, message: '创建短剧项目失败' });
  }
});

router.get('/projects/:projectId', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    const [chapters, outputs, assets, storyboards] = await Promise.all([
      getChapters(project.id),
      getOutputs(project.id),
      getAssets(project.id),
      getStoryboards(project.id),
    ]);

    res.json({
      success: true,
      data: {
        project,
        chapters,
        outputs,
        assets,
        storyboards,
      },
    });
  } catch (error) {
    console.error('Failed to fetch short drama project:', error);
    res.status(500).json({ success: false, message: '获取短剧项目详情失败' });
  }
});

router.put('/projects/:projectId', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    const payload = req.body || {};
    await queryAsync(
      `
        UPDATE short_drama_projects
        SET title = ?, synopsis = ?, style = ?, target_episode_count = ?,
            episode_duration = ?, video_ratio = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
      `,
      [
        String(payload.title || project.title).trim(),
        String(payload.synopsis ?? project.synopsis ?? '').trim(),
        String(payload.style ?? project.style ?? '').trim(),
        Math.max(1, Math.min(Number(payload.targetEpisodeCount) || project.target_episode_count, 24)),
        Math.max(15, Math.min(Number(payload.episodeDuration) || project.episode_duration, 180)),
        String(payload.videoRatio || project.video_ratio || '9:16').trim(),
        project.id,
        req.session.user.id,
      ]
    );

    if (payload.sourceText != null) {
      await queryAsync(
        `
          UPDATE short_drama_chapters
          SET content = ?, updated_at = CURRENT_TIMESTAMP
          WHERE project_id = ? AND chapter_order = 1
        `,
        [String(payload.sourceText || '').trim(), project.id]
      );
    }

    res.json({
      success: true,
      message: '短剧项目已保存',
      data: await fetchProjectForUser(project.id, req.session.user),
    });
  } catch (error) {
    console.error('Failed to update short drama project:', error);
    res.status(500).json({ success: false, message: '保存短剧项目失败' });
  }
});

router.delete('/projects/:projectId', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    await queryAsync('DELETE FROM short_drama_projects WHERE id = ? AND user_id = ?', [project.id, req.session.user.id]);
    res.json({ success: true, message: '短剧项目已删除' });
  } catch (error) {
    console.error('Failed to delete short drama project:', error);
    res.status(500).json({ success: false, message: '删除短剧项目失败' });
  }
});

router.post('/projects/:projectId/generate/:stage', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    const stage = String(req.params.stage || '').trim();
    const chapters = await getChapters(project.id);
    const outputs = await getOutputs(project.id);
    let result;

    await updateProjectStatus(project.id, `generating_${stage}`);

    if (stage === STAGES.assets) {
      result = await runAssetStage(project, chapters, outputs);
    } else if (stage === STAGES.storyboard) {
      result = await runStoryboardStage(project, chapters, outputs);
    } else {
      const content = await runTextStage(project, chapters, outputs, stage);
      result = {
        content,
        meta: (await getOutputs(project.id))[stage]?.meta || {},
      };
    }

    await updateProjectStatus(project.id, `done_${stage}`);

    res.json({
      success: true,
      message: '阶段生成完成',
      data: {
        stage,
        ...result,
      },
    });
  } catch (error) {
    console.error('Short drama stage generation failed:', error);
    res.status(500).json({
      success: false,
      message: error.message || '短剧阶段生成失败',
    });
  }
});

router.post('/projects/:projectId/generate-videos', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    const outputs = await getOutputs(project.id);
    const missingStages = REQUIRED_VIDEO_STAGES.filter((stage) => !outputs[stage]?.content);
    if (missingStages.length) {
      return res.status(400).json({
        success: false,
        message: '请先完成全部工作流后再生成视频',
        data: { missingStages },
      });
    }

    const storyboardIds = Array.isArray(req.body?.storyboardIds)
      ? req.body.storyboardIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)
      : [];

    if (!storyboardIds.length) {
      return res.status(400).json({ success: false, message: '请至少选择一个分镜' });
    }

    const uniqueIds = [...new Set(storyboardIds)].slice(0, 12);
    const placeholders = uniqueIds.map(() => '?').join(',');
    const storyboards = await queryAsync(
      `
        SELECT *
        FROM short_drama_storyboards
        WHERE project_id = ? AND id IN (${placeholders})
        ORDER BY episode_no ASC, shot_no ASC, id ASC
      `,
      [project.id, ...uniqueIds]
    );

    if (!storyboards.length) {
      return res.status(400).json({ success: false, message: '未找到可生成的视频分镜' });
    }

    const assets = await getAssets(project.id);
    const results = [];

    await updateProjectStatus(project.id, 'generating_videos');

    for (const shot of storyboards) {
      const prompt = String(shot.video_prompt || shot.action || '').trim();
      if (!prompt) {
        results.push({
          id: shot.id,
          episode_no: shot.episode_no,
          shot_no: shot.shot_no,
          success: false,
          message: '该分镜缺少视频提示词',
        });
        continue;
      }

      try {
        const task = await createVideoTask(buildShortDramaVideoPayload(project, shot, assets));
        const storedVideoValue = task.videoUrl || task.videoId || task.taskId || '';
        await queryAsync(
          `
            UPDATE short_drama_storyboards
            SET video_url = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND project_id = ?
          `,
          [storedVideoValue, shot.id, project.id]
        );

        results.push({
          id: shot.id,
          episode_no: shot.episode_no,
          shot_no: shot.shot_no,
          success: true,
          videoId: task.videoId,
          taskId: task.taskId,
          status: task.status,
          videoUrl: task.videoUrl,
        });
      } catch (error) {
        results.push({
          id: shot.id,
          episode_no: shot.episode_no,
          shot_no: shot.shot_no,
          success: false,
          message: getAiErrorMessage(error),
        });
      }
    }

    await updateProjectStatus(project.id, 'videos_submitted');

    res.json({
      success: true,
      message: '视频生成任务已提交',
      data: {
        results,
        storyboards: await getStoryboards(project.id),
      },
    });
  } catch (error) {
    console.error('Short drama video generation failed:', error);
    res.status(500).json({
      success: false,
      message: getAiErrorMessage(error),
    });
  }
});

router.put('/projects/:projectId/outputs/:stage', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    const stage = String(req.params.stage || '').trim();
    if (!EDITABLE_STAGES.has(stage)) {
      return res.status(400).json({ success: false, message: '不支持的阶段' });
    }

    const content = cleanText(req.body?.content || '', 120000);
    if (!content) {
      return res.status(400).json({ success: false, message: '阶段内容不能为空' });
    }

    const existingOutputs = await getOutputs(project.id);
    const previousMeta = existingOutputs[stage]?.meta || {};
    const meta = {
      ...previousMeta,
      updatedBy: 'manual',
      updatedAt: new Date().toISOString(),
    };

    await upsertOutput(project.id, stage, content, meta);
    await updateProjectStatus(project.id, `edited_${stage}`);

    res.json({
      success: true,
      message: '阶段内容已保存',
      data: {
        stage,
        output: (await getOutputs(project.id))[stage],
      },
    });
  } catch (error) {
    console.error('Failed to update short drama output:', error);
    res.status(500).json({ success: false, message: '保存阶段内容失败' });
  }
});

router.put('/projects/:projectId/assets', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    const assets = sanitizeAssetInput(req.body?.assets || []);
    const savedAssets = await replaceAssets(project.id, assets);

    await upsertOutput(project.id, STAGES.assets, savedAssets.length ? JSON.stringify(savedAssets, null, 2) : '[]', {
      updatedBy: 'manual',
      updatedAt: new Date().toISOString(),
      parsedCount: savedAssets.length,
    });
    await updateProjectStatus(project.id, 'edited_assets');

    res.json({
      success: true,
      message: '资产表已保存',
      data: {
        assets: savedAssets,
        output: (await getOutputs(project.id))[STAGES.assets],
      },
    });
  } catch (error) {
    console.error('Failed to update short drama assets:', error);
    res.status(500).json({ success: false, message: '保存资产表失败' });
  }
});

router.put('/projects/:projectId/storyboards', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    const storyboards = sanitizeStoryboardInput(req.body?.storyboards || []);
    const savedStoryboards = await replaceStoryboards(project.id, storyboards);

    await upsertOutput(project.id, STAGES.storyboard, savedStoryboards.length ? JSON.stringify(savedStoryboards, null, 2) : '[]', {
      updatedBy: 'manual',
      updatedAt: new Date().toISOString(),
      parsedCount: savedStoryboards.length,
    });
    await updateProjectStatus(project.id, 'edited_storyboard');

    res.json({
      success: true,
      message: '分镜表已保存',
      data: {
        storyboards: savedStoryboards,
        output: (await getOutputs(project.id))[STAGES.storyboard],
      },
    });
  } catch (error) {
    console.error('Failed to update short drama storyboards:', error);
    res.status(500).json({ success: false, message: '保存分镜表失败' });
  }
});

router.post('/projects/:projectId/storyboards/:storyboardId/save-video', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    const resolved = await resolveStoryboardVideo(project, Number(req.params.storyboardId));
    const storyboards = await getStoryboards(project.id);

    res.json({
      success: true,
      message: resolved.saved ? '视频已保存到本地' : '视频已在本地',
      data: {
        videoUrl: resolved.publicUrl,
        storyboards,
      },
    });
  } catch (error) {
    console.error('Short drama video save failed:', error.response?.data || error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: getAiErrorMessage(error),
      data: error.data,
    });
  }
});

router.get('/projects/:projectId/storyboards/:storyboardId/video-status', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    const result = await refreshStoryboardVideoStatus(project, Number(req.params.storyboardId));
    res.json({
      success: true,
      message: result.videoUrl ? '视频状态已更新' : `视频任务状态：${result.status}`,
      data: result,
    });
  } catch (error) {
    console.error('Short drama video status refresh failed:', error.response?.data || error);
    res.status(500).json({
      success: false,
      message: getAiErrorMessage(error),
    });
  }
});

router.post('/projects/:projectId/storyboards/:storyboardId/regenerate-video', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    const rows = await queryAsync(
      `
        SELECT *
        FROM short_drama_storyboards
        WHERE id = ? AND project_id = ?
        LIMIT 1
      `,
      [Number(req.params.storyboardId), project.id]
    );

    const shot = rows[0];
    if (!shot) {
      return res.status(404).json({ success: false, message: '镜头不存在' });
    }

    const prompt = String(shot.video_prompt || shot.action || '').trim();
    if (!prompt) {
      return res.status(400).json({ success: false, message: '该镜头缺少视频提示词，无法重新生成' });
    }

    const assets = await getAssets(project.id);
    const task = await createVideoTask(buildShortDramaVideoPayload(project, shot, assets));
    const storedVideoValue = task.videoUrl || task.videoId || task.taskId || '';
    await queryAsync(
      `
        UPDATE short_drama_storyboards
        SET video_url = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND project_id = ?
      `,
      [storedVideoValue, shot.id, project.id]
    );

    res.json({
      success: true,
      message: task.videoUrl ? '视频已重新生成' : '视频任务已重新提交',
      data: {
        videoId: task.videoId,
        taskId: task.taskId,
        status: task.status,
        videoUrl: task.videoUrl,
        storyboards: await getStoryboards(project.id),
      },
    });
  } catch (error) {
    console.error('Short drama video regenerate failed:', error.response?.data || error);
    res.status(error.response?.status || 500).json({
      success: false,
      message: getAiErrorMessage(error),
    });
  }
});

router.post('/projects/:projectId/storyboards/:storyboardId/edit-video', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    const instruction = String(req.body?.instruction || '').trim();
    if (!instruction) {
      return res.status(400).json({ success: false, message: '请输入剪辑要求' });
    }

    const resolved = await resolveStoryboardVideo(project, Number(req.params.storyboardId));
    const plan = await buildAiEditPlan(instruction, resolved.shot);
    const outputFileName = getSafeVideoFileName(`project${project.id}_shot${resolved.shot.id}_edited`, 'mp4');
    const outputPath = path.join(getShortDramaVideoDir(), outputFileName);
    const outputUrl = toPublicUploadUrl(`short-drama/${outputFileName}`);

    await runFfmpeg(buildFfmpegEditArgs(resolved.localPath, outputPath, plan));

    await queryAsync(
      `
        UPDATE short_drama_storyboards
        SET video_url = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND project_id = ?
      `,
      [outputUrl, resolved.shot.id, project.id]
    );

    res.json({
      success: true,
      message: '视频剪辑完成',
      data: {
        videoUrl: outputUrl,
        editPlan: plan,
        storyboards: await getStoryboards(project.id),
      },
    });
  } catch (error) {
    console.error('Short drama video edit failed:', error);
    res.status(500).json({
      success: false,
      message: error.message || '视频剪辑失败',
    });
  }
});

router.post('/projects/:projectId/editor/export', async (req, res) => {
  if (!requireLogin(req, res)) return;

  const generatedFiles = [];

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    const payload = req.body || {};
    const normalizedTimeline = normalizeEditorTimeline(payload.timeline);

    if (!normalizedTimeline.length) {
      return res.status(400).json({ success: false, message: '请先把分镜视频拖入剪辑台' });
    }

    const targetSize = getTargetVideoSize(project.video_ratio);
    const outputDir = getShortDramaVideoDir();

    for (let index = 0; index < normalizedTimeline.length; index += 1) {
      const clip = normalizedTimeline[index];
      const resolved = await resolveStoryboardVideo(project, clip.storyboardId);
      const plan = normalizeEditPlan(clip);
      const clipName = getSafeVideoFileName(`project${project.id}_editor_clip${index + 1}`, 'mp4');
      const clipPath = path.join(outputDir, clipName);
      const clipHasAudio = await hasAudioStream(resolved.localPath);

      await runFfmpeg(buildEditorClipArgs(resolved.localPath, clipPath, plan, targetSize, clipHasAudio));
      generatedFiles.push(clipPath);
    }

    const outputName = getSafeVideoFileName(`project${project.id}_editor_export`, 'mp4');
    const outputPath = path.join(outputDir, outputName);
    const outputUrl = toPublicUploadUrl(`short-drama/${outputName}`);

    await runFfmpeg(buildEditorConcatArgs(generatedFiles, outputPath));

    const work = await insertExportedWork(req.session.user.id, project, outputUrl, payload, normalizedTimeline.length);
    await updateProjectStatus(project.id, 'editor_exported');

    res.json({
      success: true,
      message: '剪辑成片已导出并保存到我的作品',
      data: {
        videoUrl: outputUrl,
        work,
        storyboards: await getStoryboards(project.id),
      },
    });
  } catch (error) {
    console.error('Short drama editor export failed:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || '剪辑成片导出失败',
    });
  } finally {
    for (const filePath of generatedFiles) {
      fs.promises.unlink(filePath).catch(() => {});
    }
  }
});

router.get('/projects/:projectId/workflow', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const project = await fetchProjectForUser(req.params.projectId, req.session.user);
    if (!project) {
      return res.status(404).json({ success: false, message: '短剧项目不存在' });
    }

    const [chapters, outputs, assets, storyboards] = await Promise.all([
      getChapters(project.id),
      getOutputs(project.id),
      getAssets(project.id),
      getStoryboards(project.id),
    ]);

    res.json({
      success: true,
      data: {
        project,
        chapters,
        outputs,
        assets,
        storyboards,
        stages: Object.values(STAGES),
      },
    });
  } catch (error) {
    console.error('Failed to fetch short drama workflow:', error);
    res.status(500).json({ success: false, message: '获取短剧工作流失败' });
  }
});

module.exports = router;
