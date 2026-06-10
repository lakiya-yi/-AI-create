const express = require('express');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const OpenAI = require('openai');
const conn = require('../conn.js');
const aiConfig = require('../config/ai.js');
const { getUploadsDir } = require('../runtime-paths');

const router = express.Router();

const openai = new OpenAI({
  apiKey: aiConfig.apiKey,
  baseURL: aiConfig.baseURL,
});

const VIDEO_TASK_RETRIABLE_STATUS_CODES = new Set([408, 409, 425, 429, 500, 502, 503, 504]);
const VIDEO_TASK_RETRIABLE_ERROR_CODES = new Set([
  'ECONNABORTED',
  'ECONNRESET',
  'ECONNREFUSED',
  'EAI_AGAIN',
  'ENETUNREACH',
  'ENOTFOUND',
  'ETIMEDOUT',
]);
const DEFAULT_CHARACTER_RULE = '如未明确指定人物设定，默认所有主要出镜人物为18-30岁的亚洲面孔。';
const DISPLAY_LANGUAGE_RULE = '生成展示内容默认使用中文。';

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
      message: '请先登录后再操作',
    });
    return false;
  }

  return true;
}

function extractImageUrls(response) {
  if (!response?.data || !Array.isArray(response.data)) return [];
  return response.data.map((item) => item?.url).filter(Boolean);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientVideoProviderError(error) {
  const status = error?.response?.status;
  const errorCode = String(error?.code || '').toUpperCase();
  const causeCode = String(error?.cause?.code || '').toUpperCase();

  if (VIDEO_TASK_RETRIABLE_STATUS_CODES.has(status)) {
    return true;
  }

  if (VIDEO_TASK_RETRIABLE_ERROR_CODES.has(errorCode) || VIDEO_TASK_RETRIABLE_ERROR_CODES.has(causeCode)) {
    return true;
  }

  const message = String(error?.message || '').toLowerCase();
  return message.includes('timeout') || message.includes('socket hang up');
}

function getAiErrorMessage(error) {
  if (isTransientVideoProviderError(error)) {
    return '视频服务响应较慢，请稍后重试';
  }

  if ([503, 504].includes(error?.response?.status)) {
    return '视频服务暂时繁忙，请稍后重试';
  }

  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.detail ||
    error?.error?.message ||
    error?.message ||
    '未知错误'
  );
}

function sanitizePromptText(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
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
  const value = sanitizePromptText(text);
  if (!value) return DEFAULT_CHARACTER_RULE;
  if (hasExplicitDemographicSetting(value)) return value;
  return `${value}。${DEFAULT_CHARACTER_RULE}`;
}

function buildCreationCenterPrompt(prompt, mediaType = 'image') {
  const normalizedPrompt = ensureDefaultCharacterRule(prompt);
  const mediaRule =
    mediaType === 'video'
      ? '如果提示词涉及人物表演或镜头内容，请保持人物身份稳定、动作自然、镜头表达清晰。'
      : '如果提示词涉及人物或场景，请保持人物身份稳定、构图清晰、画面自然。';

  return sanitizePromptText(`${DISPLAY_LANGUAGE_RULE} ${normalizedPrompt} ${mediaRule}`);
}

function getDefaultNegativePrompt(mediaType = 'image') {
  const base = [
    'low quality',
    'blurry',
    'distorted face',
    'deformed hands',
    'extra limbs',
    'artifact',
    'text watermark',
    'subtitle',
    'non-asian face',
    'child',
    'elderly',
    'middle-aged',
  ];

  if (mediaType === 'video') {
    base.push('flicker', 'camera shake', 'identity drift');
  }

  return base.join(', ');
}

function truncateText(value, maxLength = 800) {
  const text = sanitizePromptText(value);
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1)}…`;
}

function extractChatTextContent(message) {
  const content = message?.content;

  if (typeof content === 'string') {
    return content.trim();
  }

  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item?.type === 'text' && typeof item.text === 'string') return item.text;
        return '';
      })
      .join(' ')
      .trim();
  }

  return '';
}

function parseJsonObjectFromText(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return null;

  const jsonTextMatch = text.match(/\{[\s\S]*\}/);
  const jsonText = jsonTextMatch ? jsonTextMatch[0] : text;

  try {
    return JSON.parse(jsonText);
  } catch (error) {
    return null;
  }
}

function fallbackWorkMetadata(prompt, mediaType = 'image') {
  const cleanPrompt = sanitizePromptText(prompt);
  const title = cleanPrompt
    .replace(/[，。！？；、,.!?;:]+/g, ' ')
    .trim()
    .slice(0, 24) || (mediaType === 'video' ? 'AI 视频作品' : 'AI 图片作品');

  const tags = cleanPrompt
    .split(/[,\n，。！？；、\s]+/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 2 && item.length <= 12)
    .slice(0, 6);

  return {
    title,
    tags: [...new Set(tags)].slice(0, 6),
  };
}

async function analyzePromptMetadata(prompt, mediaType = 'image') {
  const cleanPrompt = sanitizePromptText(prompt);
  if (!cleanPrompt) return fallbackWorkMetadata('', mediaType);

  try {
    const completion = await openai.chat.completions.create({
      model: aiConfig.models.chat,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content:
            '你是 AI 创作平台的作品编目助手。请从用户提示词中提取适合保存作品的标题和标签。只返回严格 JSON，不要 markdown，不要解释。',
        },
        {
          role: 'user',
          content: `作品类型：${mediaType === 'video' ? '视频' : '图片'}\n提示词：${cleanPrompt}\n\n返回 JSON 字段：title 字符串，tags 字符串数组。要求：title 为中文或用户提示词主要语言，8-24 字；tags 3-6 个，每个 2-8 字，包含主体、风格、场景、镜头/画风等关键信息。`,
        },
      ],
    });

    const rawText = extractChatTextContent(completion?.choices?.[0]?.message);
    const parsed = parseJsonObjectFromText(rawText);
    const fallback = fallbackWorkMetadata(cleanPrompt, mediaType);
    const title = truncateText(parsed?.title || fallback.title, 40);
    const tags = normalizeTags(parsed?.tags)
      .map((item) => truncateText(item, 12))
      .filter(Boolean)
      .slice(0, 6);

    return {
      title,
      tags: tags.length ? [...new Set(tags)] : fallback.tags,
    };
  } catch (error) {
    console.warn('Prompt metadata analysis failed:', error?.message || error);
    return fallbackWorkMetadata(cleanPrompt, mediaType);
  }
}

async function analyzeReferenceImage(imageUrl) {
  const completion = await openai.chat.completions.create({
    model: aiConfig.models.vision,
    temperature: 0.2,
    messages: [
      {
        role: 'system',
        content:
          '你是图像创作助手。请分析参考图中最适合用于图生图约束的信息，并输出严格 JSON。不要输出 markdown，不要解释。',
      },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text:
              '请提炼这张参考图的关键信息，返回 JSON，字段固定为 subject, scene, composition, palette, lighting, style, texture, mood, preserved_details。每个字段是简短中文字符串，preserved_details 用顿号分隔。只返回 JSON 对象。',
          },
          {
            type: 'image_url',
            image_url: {
              url: imageUrl,
              detail: 'high',
            },
          },
        ],
      },
    ],
  });

  const rawText = extractChatTextContent(completion?.choices?.[0]?.message);
  if (!rawText) return null;

  const parsed = parseJsonObjectFromText(rawText);
  if (!parsed) {
    console.warn('Failed to parse reference image analysis:', rawText);
    return null;
  }

  try {
    return {
      subject: truncateText(parsed?.subject, 120),
      scene: truncateText(parsed?.scene, 120),
      composition: truncateText(parsed?.composition, 160),
      palette: truncateText(parsed?.palette, 120),
      lighting: truncateText(parsed?.lighting, 120),
      style: truncateText(parsed?.style, 120),
      texture: truncateText(parsed?.texture, 120),
      mood: truncateText(parsed?.mood, 120),
      preservedDetails: truncateText(parsed?.preserved_details, 200),
    };
  } catch (error) {
    return null;
  }
}

function buildReferenceAwarePrompt(userPrompt, referenceSummary) {
  const cleanPrompt = buildCreationCenterPrompt(userPrompt, 'image');
  if (!referenceSummary) {
    return cleanPrompt;
  }

  const segments = [
    cleanPrompt,
    referenceSummary.subject ? `保留参考图主体特征：${referenceSummary.subject}` : '',
    referenceSummary.scene ? `延续参考图场景信息：${referenceSummary.scene}` : '',
    referenceSummary.composition ? `保持相近构图与视角：${referenceSummary.composition}` : '',
    referenceSummary.palette ? `沿用参考图色彩关系：${referenceSummary.palette}` : '',
    referenceSummary.lighting ? `延续光线表现：${referenceSummary.lighting}` : '',
    referenceSummary.style ? `保留画面风格：${referenceSummary.style}` : '',
    referenceSummary.texture ? `保留材质与细节质感：${referenceSummary.texture}` : '',
    referenceSummary.mood ? `保持画面情绪：${referenceSummary.mood}` : '',
    referenceSummary.preservedDetails ? `优先保留这些识别特征：${referenceSummary.preservedDetails}` : '',
    '在满足以上参考图特征的前提下，再执行用户的新创意要求，避免偏离主体身份、场景核心元素和整体视觉语言。',
  ].filter(Boolean);

  return truncateText(segments.join('；'), 1800);
}

function buildReferenceAwareVideoPrompt(userPrompt, referenceSummary) {
  const cleanPrompt = buildCreationCenterPrompt(userPrompt, 'video');
  if (!referenceSummary) {
    return cleanPrompt;
  }

  const segments = [
    cleanPrompt,
    referenceSummary.subject ? `视频主体保持为：${referenceSummary.subject}` : '',
    referenceSummary.scene ? `场景延续：${referenceSummary.scene}` : '',
    referenceSummary.composition ? `镜头构图参考：${referenceSummary.composition}` : '',
    referenceSummary.palette ? `色彩风格参考：${referenceSummary.palette}` : '',
    referenceSummary.lighting ? `光线氛围参考：${referenceSummary.lighting}` : '',
    referenceSummary.style ? `整体视觉风格参考：${referenceSummary.style}` : '',
    referenceSummary.texture ? `材质与表面细节参考：${referenceSummary.texture}` : '',
    referenceSummary.mood ? `情绪氛围参考：${referenceSummary.mood}` : '',
    referenceSummary.preservedDetails ? `这些识别特征优先保留：${referenceSummary.preservedDetails}` : '',
    '在保留以上参考图关键信息的前提下生成视频，主体身份和核心场景不要漂移，动作自然，镜头稳定。',
  ].filter(Boolean);

  return truncateText(segments.join('；'), 1800);
}

function parseVideoSize(size = '1152x768') {
  const [widthText, heightText] = String(size).split('x');
  const width = Number(widthText);
  const height = Number(heightText);

  return {
    width: Number.isFinite(width) && width > 0 ? width : 1152,
    height: Number.isFinite(height) && height > 0 ? height : 768,
  };
}

function normalizeVideoFrameCount(durationSeconds, frameRate = 24) {
  const safeDuration = Math.min(Math.max(Number(durationSeconds) || 5, 3), 18);
  const targetFrames = Math.ceil(safeDuration * frameRate);
  const normalizedFrames = Math.ceil((targetFrames - 1) / 8) * 8 + 1;
  const boundedFrames = Math.min(Math.max(normalizedFrames, 81), 441);

  return {
    safeDuration,
    numFrames: boundedFrames,
    actualDuration: Number((boundedFrames / frameRate).toFixed(2)),
  };
}

function isDataUrl(value = '') {
  return /^data:/i.test(String(value).trim());
}

function isLikelyPublicHttpUrl(value = '') {
  try {
    const parsed = new URL(String(value));
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (error) {
    return false;
  }
}

function canProviderReachUrl(value = '') {
  if (!isLikelyPublicHttpUrl(value)) return false;

  const url = String(value);
  return !/localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(url);
}

function getPreferredVideoQueryUrl(videoId) {
  const gatewayBase = String(aiConfig.baseURL || '').replace(/\/v1\/?$/i, '');
  const query = new URLSearchParams({
    video_id: String(videoId || '').trim(),
    model_name: aiConfig.models.video,
  });

  return `${gatewayBase}/agnesapi?${query.toString()}`;
}

async function persistDataUrlMedia(dataUrl, extensionHint = 'png') {
  const uploadDir = getUploadsDir();

  const match = String(dataUrl).match(/^data:(.+?);base64,(.+)$/);
  if (!match) {
    throw new Error('不支持的图片数据格式');
  }

  const mimeType = match[1];
  const base64Data = match[2];
  const extensionFromMime = mimeType.split('/')[1]?.split('+')[0] || extensionHint;
  const fileName = `${Date.now()}_${Math.floor(Math.random() * 10000)}.${extensionFromMime}`;
  const filePath = path.join(uploadDir, fileName);

  await fs.promises.writeFile(filePath, Buffer.from(base64Data, 'base64'));

  return {
    fileName,
    filePath,
    publicUrl: `${aiConfig.publicAppBaseURL}/uploads/${fileName}`,
  };
}

async function resolveVideoReferenceImage(imageUrl) {
  if (!imageUrl) return '';

  if (isDataUrl(imageUrl)) {
    const savedMedia = await persistDataUrlMedia(imageUrl, 'png');
    if (!canProviderReachUrl(savedMedia.publicUrl)) {
      throw new Error('当前环境无法让视频服务访问本地上传图片，请配置 PUBLIC_APP_BASE_URL 为外网可访问地址后再试');
    }
    return savedMedia.publicUrl;
  }

  if (!canProviderReachUrl(imageUrl)) {
    throw new Error('参考图地址需要是视频服务可访问的公网 URL，当前地址无法直接用于图生视频');
  }

  return imageUrl;
}

function readPathValue(source, pathSegments = []) {
  let current = source;

  for (const segment of pathSegments) {
    if (current == null) return undefined;

    if (Array.isArray(current)) {
      if (typeof segment === 'number') {
        current = current[segment];
        continue;
      }

      const firstMatch = current.find((item) => item != null && Object.prototype.hasOwnProperty.call(item, segment));
      current = firstMatch ? firstMatch[segment] : undefined;
      continue;
    }

    if (typeof current !== 'object') return undefined;
    current = current[segment];
  }

  return current;
}

function pickFirstPathValue(source, candidatePaths = []) {
  for (const candidatePath of candidatePaths) {
    const value = readPathValue(source, candidatePath);
    if (value !== undefined && value !== null && value !== '') {
      return value;
    }
  }

  return undefined;
}

function findNestedValue(source, matcher, path = [], seen = new WeakSet()) {
  if (source == null) return undefined;

  if (typeof source !== 'object') {
    return matcher(source, path) ? source : undefined;
  }

  if (seen.has(source)) return undefined;
  seen.add(source);

  if (Array.isArray(source)) {
    for (let index = 0; index < source.length; index += 1) {
      const result = findNestedValue(source[index], matcher, [...path, index], seen);
      if (result !== undefined) return result;
    }
    return undefined;
  }

  for (const [key, value] of Object.entries(source)) {
    const nextPath = [...path, key];
    if (matcher(value, nextPath)) {
      return value;
    }

    const nestedResult = findNestedValue(value, matcher, nextPath, seen);
    if (nestedResult !== undefined) {
      return nestedResult;
    }
  }

  return undefined;
}

function looksLikePublicMediaUrl(value) {
  const text = String(value || '').trim();
  if (!text) return false;

  return (
    /^(https?:)?\/\//i.test(text) ||
    /^data:/i.test(text) ||
    text.startsWith('/uploads/') ||
    text.startsWith('uploads/')
  );
}

function normalizeMediaUrl(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (text.startsWith('//')) return `https:${text}`;
  if (text.startsWith('uploads/')) return `/${text}`;
  return text;
}

function normalizeVideoProgressValue(value) {
  if (value == null || value === '') return null;

  if (typeof value === 'object') {
    const percentValue = value.percent ?? value.percentage ?? value.progress ?? value.process;
    const current = Number(
      value.current ??
      value.completed ??
      value.finished ??
      value.done ??
      value.step ??
      value.processed ??
      value.completed_steps
    );
    const total = Number(value.total ?? value.max ?? value.steps ?? value.total_steps);

    if (Number.isFinite(current) && Number.isFinite(total) && total > 0) {
      return Math.max(0, Math.min(100, Math.round((current / total) * 100)));
    }

    return normalizeVideoProgressValue(percentValue);
  }

  const rawText = String(value).trim();
  if (!rawText) return null;

  const hasPercentSign = rawText.includes('%');
  const numericValue = Number.parseFloat(rawText.replace('%', ''));
  if (!Number.isFinite(numericValue)) return null;

  let normalizedValue = numericValue;
  if (!hasPercentSign && numericValue >= 0 && numericValue <= 1) {
    normalizedValue = numericValue * 100;
  }

  return Math.max(0, Math.min(100, Math.round(normalizedValue)));
}

function normalizeVideoStatus(rawStatus, hasVideoUrl = false) {
  const text = String(rawStatus || '').trim();
  const status = text.toLowerCase();

  if (!status) {
    return hasVideoUrl ? 'succeeded' : 'submitted';
  }

  if (/(fail|error|cancel|reject|expire|timeout|invalid)/.test(status)) {
    return 'failed';
  }

  if (hasVideoUrl || /(success|succeed|complete|completed|done|finish|finished|ready)/.test(status)) {
    return 'succeeded';
  }

  if (/(queue|queued|pending|waiting|created)/.test(status)) {
    return 'queued';
  }

  if (/(process|processing|running|executing|generating|rendering|encoding|transcoding|progress)/.test(status)) {
    return 'processing';
  }

  if (/(submit|submitted|accept|accepted)/.test(status)) {
    return 'submitted';
  }

  return status;
}

function extractVideoStatusPayload(data) {
  const taskId = pickFirstPathValue(data, [
    ['id'],
    ['task_id'],
    ['request_id'],
    ['job_id'],
    ['data', 'id'],
    ['data', 'task_id'],
    ['data', 'request_id'],
    ['data', 'job_id'],
    ['output', 'id'],
    ['output', 'task_id'],
    ['result', 'id'],
    ['result', 'task_id'],
  ]) || findNestedValue(data, (value, path) => {
    const key = String(path[path.length - 1] || '').toLowerCase();
    return ['task_id', 'request_id', 'job_id', 'id'].includes(key) && typeof value === 'string' && value.trim();
  });

  const videoId = pickFirstPathValue(data, [
    ['video_id'],
    ['data', 'video_id'],
    ['output', 'video_id'],
    ['result', 'video_id'],
  ]) || findNestedValue(data, (value, path) => {
    const key = String(path[path.length - 1] || '').toLowerCase();
    return key === 'video_id' && typeof value === 'string' && value.trim();
  });

  const providerStatus = pickFirstPathValue(data, [
    ['status'],
    ['state'],
    ['phase'],
    ['task_status'],
    ['data', 'status'],
    ['data', 'state'],
    ['data', 'phase'],
    ['data', 'task_status'],
    ['output', 'status'],
    ['result', 'status'],
  ]) || findNestedValue(data, (value, path) => {
    const key = String(path[path.length - 1] || '').toLowerCase();
    return ['status', 'state', 'phase', 'task_status'].includes(key) && typeof value === 'string' && value.trim();
  });

  const providerProgress = normalizeVideoProgressValue(
    pickFirstPathValue(data, [
      ['progress'],
      ['percentage'],
      ['percent'],
      ['process'],
      ['data', 'progress'],
      ['data', 'percentage'],
      ['data', 'percent'],
      ['output', 'progress'],
      ['result', 'progress'],
      ['meta', 'progress'],
    ]) || findNestedValue(data, (value, path) => {
      const key = String(path[path.length - 1] || '').toLowerCase();
      return ['progress', 'percentage', 'percent', 'process'].includes(key);
    })
  );

  let videoUrl = pickFirstPathValue(data, [
    ['remixed_from_video_id'],
    ['video_url'],
    ['videoUrl'],
    ['file_url'],
    ['download_url'],
    ['media_url'],
    ['play_url'],
    ['playUrl'],
    ['source_url'],
    ['sourceUrl'],
    ['stream_url'],
    ['streamUrl'],
    ['output', 'video_url'],
    ['output', 'videoUrl'],
    ['output', 'file_url'],
    ['output', 'download_url'],
    ['output', 'url'],
    ['outputs', 0, 'video_url'],
    ['outputs', 0, 'videoUrl'],
    ['outputs', 0, 'file_url'],
    ['outputs', 0, 'download_url'],
    ['outputs', 0, 'url'],
    ['result', 'video_url'],
    ['result', 'videoUrl'],
    ['result', 'file_url'],
    ['result', 'download_url'],
    ['result', 'url'],
    ['results', 0, 'video_url'],
    ['results', 0, 'videoUrl'],
    ['results', 0, 'file_url'],
    ['results', 0, 'download_url'],
    ['results', 0, 'url'],
    ['data', 'video_url'],
    ['data', 'videoUrl'],
    ['data', 'file_url'],
    ['data', 'download_url'],
    ['data', 'media_url'],
    ['data', 'remixed_from_video_id'],
    ['output', 'remixed_from_video_id'],
    ['result', 'remixed_from_video_id'],
    ['data', 'output', 'video_url'],
    ['data', 'output', 'videoUrl'],
    ['data', 'output', 'file_url'],
    ['data', 'output', 'download_url'],
    ['data', 'output', 'url'],
    ['data', 'outputs', 0, 'url'],
    ['data', 'results', 0, 'url'],
  ]);

  if (!looksLikePublicMediaUrl(videoUrl)) {
    videoUrl = findNestedValue(data, (value, path) => {
      const key = String(path[path.length - 1] || '').toLowerCase();
      const pathParts = path.map((part) => String(part).toLowerCase());
      const parentContext = pathParts.slice(0, -1);

      if (!looksLikePublicMediaUrl(value)) return false;

      if (
        [
          'video_url',
          'videourl',
          'file_url',
          'download_url',
          'media_url',
          'play_url',
          'playurl',
          'source_url',
          'sourceurl',
          'stream_url',
          'streamurl',
        ].includes(key)
      ) {
        return true;
      }

      return key === 'url' && parentContext.some((segment) => (
        ['video', 'videos', 'output', 'outputs', 'result', 'results', 'file', 'files', 'media', 'artifact', 'artifacts'].includes(segment)
      ));
    });
  }

  const normalizedVideoUrl = normalizeMediaUrl(videoUrl);
  const normalizedStatus = normalizeVideoStatus(providerStatus, Boolean(normalizedVideoUrl));
  const progress = normalizedStatus === 'succeeded'
    ? 100
    : providerProgress;

  const errorMessage = pickFirstPathValue(data, [
    ['error', 'message'],
    ['error_message'],
    ['detail'],
    ['data', 'error', 'message'],
    ['data', 'error_message'],
    ['output', 'error_message'],
    ['result', 'error_message'],
  ]) || findNestedValue(data, (value, path) => {
    const key = String(path[path.length - 1] || '').toLowerCase();
    return ['error_message', 'errmsg', 'err_msg'].includes(key) && typeof value === 'string' && value.trim();
  });

  return {
    taskId: taskId ? String(taskId).trim() : null,
    videoId: videoId ? String(videoId).trim() : null,
    status: normalizedStatus,
    providerStatus: providerStatus ? String(providerStatus).trim() : normalizedStatus,
    videoUrl: normalizedVideoUrl || null,
    progress,
    providerProgress,
    done: normalizedStatus === 'succeeded' && Boolean(normalizedVideoUrl),
    errorMessage: errorMessage ? String(errorMessage).trim() : '',
    raw: data,
  };
}

function normalizeTags(tags) {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags.filter(Boolean);
  if (typeof tags === 'string') {
    return tags
      .split(/[,\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

async function persistRemoteMedia(mediaUrl, extensionHint) {
  const uploadDir = getUploadsDir();

  const extension = extensionHint || 'bin';
  const fileName = `${Date.now()}_${Math.floor(Math.random() * 10000)}.${extension}`;
  const filePath = path.join(uploadDir, fileName);

  const response = await axios({
    method: 'GET',
    url: mediaUrl,
    responseType: 'stream',
  });

  await new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(filePath);
    response.data.pipe(writer);
    writer.on('finish', resolve);
    writer.on('error', reject);
  });

  return {
    fileName,
    filePath,
    publicUrl: `${aiConfig.publicAppBaseURL}/uploads/${fileName}`,
  };
}

async function createVideoTask(payload) {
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

      return extractVideoStatusPayload(response.data);
    } catch (error) {
      lastError = error;
      const isRetriable = isTransientVideoProviderError(error);

      if (!isRetriable || attempt === 3) {
        throw error;
      }

      const backoffMs = attempt * 2000;
      console.warn(`Video task create attempt ${attempt} failed, retrying in ${backoffMs}ms`, error?.response?.data || error.message);
      await sleep(backoffMs);
    }
  }

  throw lastError;
}

async function getVideoTask(taskId, videoId = '') {
  let lastError = null;
  const trimmedVideoId = String(videoId || '').trim();
  const requestUrl = trimmedVideoId
    ? getPreferredVideoQueryUrl(trimmedVideoId)
    : `${aiConfig.baseURL}/videos/${taskId}`;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await axios.get(requestUrl, {
        headers: {
          Authorization: `Bearer ${aiConfig.apiKey}`,
        },
        timeout: 60000,
      });

      return extractVideoStatusPayload(response.data);
    } catch (error) {
      lastError = error;
      const isRetriable = isTransientVideoProviderError(error);

      if (!isRetriable) {
        throw error;
      }

      if (attempt === 3) {
        console.warn(
          `Video task query attempt ${attempt} timed out for ${taskId}, keeping client polling`,
          error?.response?.data || error?.message || error
        );

        return {
          taskId,
          videoId: trimmedVideoId || null,
          status: 'processing',
          providerStatus: 'supplier_query_retrying',
          videoUrl: null,
          progress: null,
          providerProgress: null,
          done: false,
          errorMessage: getAiErrorMessage(error),
          transientError: true,
          retryAttempt: attempt,
          raw: error?.response?.data || null,
        };
      }

      const backoffMs = attempt * 1500;
      console.warn(
        `Video task query attempt ${attempt} failed for ${trimmedVideoId || taskId}, retrying in ${backoffMs}ms`,
        error?.response?.data || error?.message || error
      );
      await sleep(backoffMs);
    }
  }

  throw lastError;
}

async function updateKeywordStats(prompt) {
  const keywords = String(prompt || '')
    .split(/[,\n，。！？；、\s]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 1);

  for (const keyword of keywords) {
    const result = await queryAsync(
      'UPDATE keywords_stats SET usage_count = usage_count + 1 WHERE keyword = ?',
      [keyword]
    );

    if ((result?.affectedRows || 0) === 0) {
      await queryAsync(
        'INSERT INTO keywords_stats (keyword, usage_count) VALUES (?, ?)',
        [keyword, 1]
      ).catch(async (error) => {
        if (String(error.message || '').includes('UNIQUE')) {
          await queryAsync(
            'UPDATE keywords_stats SET usage_count = usage_count + 1 WHERE keyword = ?',
            [keyword]
          );
          return;
        }
        throw error;
      });
    }
  }
}

async function queryChatHistory(userId, question) {
  const rows = await queryAsync(
    `
      SELECT
        MAX(id) AS id,
        conversation_id,
        MAX(question) AS question,
        MAX(answer) AS answer,
        MAX(created_at) AS created_at
      FROM ai_chat_history
      WHERE user_id = ? AND question = ?
      GROUP BY conversation_id
      ORDER BY datetime(MAX(created_at)) DESC
      LIMIT 1
    `,
    [userId, question]
  );

  return rows[0] || null;
}

async function listUserConversations(userId) {
  return queryAsync(
    `
      SELECT
        conversation_id,
        MIN(created_at) AS started_at,
        MAX(created_at) AS updated_at,
        COUNT(*) AS message_count,
        (
          SELECT content
          FROM ai_chat_history first_msg
          WHERE first_msg.user_id = ai_chat_history.user_id
            AND first_msg.conversation_id = ai_chat_history.conversation_id
            AND first_msg.role = 'user'
          ORDER BY datetime(first_msg.created_at) ASC, first_msg.id ASC
          LIMIT 1
        ) AS title
      FROM ai_chat_history
      WHERE user_id = ?
      GROUP BY conversation_id
      ORDER BY datetime(MAX(created_at)) DESC
    `,
    [userId]
  );
}

async function getConversationMessages(userId, conversationId, limit = 30) {
  return queryAsync(
    `
      SELECT id, conversation_id, question, answer, content, role, created_at
      FROM ai_chat_history
      WHERE user_id = ? AND conversation_id = ?
      ORDER BY datetime(created_at) ASC, id ASC
      LIMIT ?
    `,
    [userId, conversationId, limit]
  );
}

async function deleteConversationMessages(userId, conversationId) {
  return queryAsync(
    `
      DELETE FROM ai_chat_history
      WHERE user_id = ? AND conversation_id = ?
    `,
    [userId, conversationId]
  );
}

function getDefaultChatSystemPrompt() {
  return '你是一个有帮助的 AI 助手。回答简洁、准确，并尽量结合上下文持续对话。';
}

async function buildConversationContextMessages(userId, question, options = {}) {
  const conversationId = String(options.conversationId || '').trim();
  const systemPrompt = String(options.systemPrompt || getDefaultChatSystemPrompt()).trim() || getDefaultChatSystemPrompt();
  const contextLimit = Math.max(1, Math.min(Number(options.contextLimit) || 24, 40));
  const messages = [{ role: 'system', content: systemPrompt }];

  const history = conversationId
    ? await getConversationMessages(userId, conversationId, contextLimit)
    : await getRecentChatHistory(userId, 5);

  for (const item of history) {
    if (item.role === 'user' && item.content) {
      messages.push({ role: 'user', content: item.content });
    } else if (item.role === 'assistant' && item.content) {
      messages.push({ role: 'assistant', content: item.content });
    } else if (item.content) {
      messages.push({ role: item.role || 'user', content: item.content });
    }
  }

  messages.push({ role: 'user', content: question });
  return messages;
}

async function getConversationSummaries(userId) {
  const rows = await listUserConversations(userId);

  return rows.map((item) => ({
    conversation_id: item.conversation_id,
    title: String(item.title || '新对话').trim(),
    message_count: Number(item.message_count || 0),
    created_at: item.started_at,
    updated_at: item.updated_at,
  }));
}

async function getRecentChatHistory(userId, limit = 5) {
  const rows = await queryAsync(
    `
      SELECT *
      FROM ai_chat_history
      WHERE user_id = ?
      ORDER BY datetime(created_at) DESC
      LIMIT ?
    `,
    [userId, limit * 2]
  );

  return rows.reverse();
}

async function saveChatHistory(user, question, answer, conversationId = '') {
  const userId = user.id;
  const createdAt = new Date().toISOString();
  const nextConversationId = conversationId || `${userId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  await queryAsync(
    `
      INSERT INTO ai_chat_history
      (user_id, conversation_id, question, answer, content, role, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [userId, nextConversationId, question, answer, question, 'user', createdAt]
  );

  await queryAsync(
    `
      INSERT INTO ai_chat_history
      (user_id, conversation_id, question, answer, content, role, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [userId, nextConversationId, null, answer, answer, 'assistant', createdAt]
  );

  return nextConversationId;
}

async function buildChatMessages(userId, question, options = {}) {
  const messages = [{ role: 'system', content: '你是一个有帮助的 AI 助手。' }];
  const recentHistory = await getRecentChatHistory(userId, 5);

  for (const item of recentHistory) {
    if (item.role === 'user' && item.question) {
      messages.push({ role: 'user', content: item.question });
    } else if (item.role === 'assistant' && item.answer) {
      messages.push({ role: 'assistant', content: item.answer });
    } else if (item.content) {
      messages.push({ role: item.role || 'user', content: item.content });
    }
  }

  messages.push({ role: 'user', content: question });
  return messages;
}

router.get('/ts', async (req, res) => {
  try {
    const response = await openai.images.generate({
      model: aiConfig.models.image,
      prompt: '北欧极简风雪山，晨雾朦胧，8K超写实细节',
      size: '1024x1024',
    });

    const imageUrls = extractImageUrls(response);
    res.json({
      success: true,
      message: '图片生成成功',
      imageUrl: imageUrls[0] || '',
      images: imageUrls,
    });
  } catch (error) {
    console.error('Image generation test failed:', error);
    res.status(error.status || 500).json({
      success: false,
      message: '图片生成失败',
      error: getAiErrorMessage(error),
    });
  }
});

router.post('/prompt-metadata', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const { prompt, mediaType = 'image' } = req.body || {};
    const cleanPrompt = sanitizePromptText(prompt);

    if (!cleanPrompt) {
      return res.status(400).json({
        success: false,
        message: '提示词不能为空',
      });
    }

    const metadata = await analyzePromptMetadata(cleanPrompt, mediaType === 'video' ? 'video' : 'image');

    res.json({
      success: true,
      data: metadata,
    });
  } catch (error) {
    console.error('Prompt metadata analysis failed:', error);
    res.status(500).json({
      success: false,
      message: '提示词解析失败',
      error: getAiErrorMessage(error),
    });
  }
});

router.post('/generate-from-image', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const { imageUrl, prompt, size = '1024x1024' } = req.body || {};

    if (!imageUrl || !prompt) {
      return res.status(400).json({
        success: false,
        message: '参考图和提示词不能为空',
      });
    }

    let referenceSummary = null;
    try {
      referenceSummary = await analyzeReferenceImage(imageUrl);
    } catch (analysisError) {
      console.warn('Reference image analysis failed, fallback to original prompt:', analysisError);
    }

    const enhancedPrompt = buildReferenceAwarePrompt(prompt, referenceSummary);

    const response = await openai.images.generate({
      model: aiConfig.models.image,
      prompt: enhancedPrompt,
      size,
      tags: ['img2img'],
      extra_body: {
        image: [imageUrl],
        response_format: 'url',
      },
    });

    const images = extractImageUrls(response);
    await updateKeywordStats(prompt);

    res.json({
      success: true,
      message: '图片生成成功',
      imageUrl: images[0] || '',
      images,
      promptUsed: enhancedPrompt,
      referenceSummary,
    });
  } catch (error) {
    console.error('Image-to-image generation failed:', error);
    res.status(error.status || 500).json({
      success: false,
      message: '图片生成失败',
      error: getAiErrorMessage(error),
    });
  }
});

router.get('/make/:prompt', async (req, res) => {
  try {
    const prompt = decodeURIComponent(req.params.prompt || '');
    if (!prompt.trim()) {
      return res.status(400).json({
        success: false,
        message: '提示词不能为空',
      });
    }

    const promptToUse = buildCreationCenterPrompt(prompt, 'image');
    const response = await openai.images.generate({
      model: aiConfig.models.image,
      prompt: promptToUse,
      size: '1024x1024',
    });

    const images = extractImageUrls(response);
    req.session.imageUrl = images[0] || '';
    await updateKeywordStats(prompt);

    res.json({
      success: true,
      message: '图片生成成功',
      imageUrl: images[0] || '',
      images,
      promptUsed: promptToUse,
    });
  } catch (error) {
    console.error('Text-to-image generation failed:', error);
    res.status(error.status || 500).json({
      success: false,
      message: '图片生成失败',
      error: getAiErrorMessage(error),
    });
  }
});

router.get('/tpshow', (req, res) => {
  if (!req.session?.imageUrl) {
    return res.json({
      success: false,
      message: '没有可展示的图片',
      imageUrl: '',
    });
  }

  res.send(`
    <!DOCTYPE html>
    <html lang="zh-CN">
      <head>
        <meta charset="UTF-8" />
        <title>生成结果</title>
        <style>
          body {
            margin: 0;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            background: #111827;
            color: #fff;
            font-family: Arial, sans-serif;
          }
          .image-container {
            max-width: 90vw;
            padding: 24px;
            background: rgba(255, 255, 255, 0.06);
            border-radius: 20px;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.35);
          }
          img {
            display: block;
            max-width: 100%;
            border-radius: 16px;
          }
        </style>
      </head>
      <body>
        <div class="image-container">
          <img src="${req.session.imageUrl}" alt="生成图片" />
        </div>
      </body>
    </html>
  `);
});

router.get('/download-media', async (req, res) => {
  try {
    const mediaUrl = String(req.query.url || '');
    const fileName = String(req.query.fileName || 'media');

    if (!mediaUrl || !isLikelyPublicHttpUrl(mediaUrl)) {
      return res.status(400).json({
        success: false,
        message: '无效的下载地址',
      });
    }

    const response = await axios.get(mediaUrl, {
      responseType: 'stream',
      timeout: 300000,
      headers: {
        'User-Agent': 'lightweight-ai-pioneer/1.0',
      },
    });

    const contentType = response.headers['content-type'] || 'application/octet-stream';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
    response.data.pipe(res);
  } catch (error) {
    console.error('Media download proxy failed:', error.response?.data || error);
    res.status(error.response?.status || 500).json({
      success: false,
      message: '下载资源失败',
      error: getAiErrorMessage(error),
    });
  }
});

router.post('/save', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const {
      title,
      description = '',
      imageUrl = '',
      videoUrl = '',
      mediaType = 'image',
      createTime,
      tags = [],
      prompt,
      isPublic = 0,
    } = req.body || {};

    const normalizedMediaType = mediaType === 'video' ? 'video' : 'image';
    const mediaUrl = normalizedMediaType === 'video' ? videoUrl : imageUrl;

    if (!title || !prompt || !mediaUrl) {
      return res.status(400).json({
        code: 400,
        success: false,
        message: '标题、提示词和媒体地址不能为空',
      });
    }

    let savedMedia = null;

    try {
      savedMedia = await persistRemoteMedia(
        mediaUrl,
        normalizedMediaType === 'video' ? 'mp4' : 'jpg'
      );
    } catch (error) {
      console.error('Failed to persist generated media:', error);
      return res.status(500).json({
        code: 500,
        success: false,
        message: normalizedMediaType === 'video' ? '视频保存失败' : '图片保存失败',
      });
    }

    const createdAt = createTime || new Date().toISOString();
    const serializedTags = JSON.stringify(normalizeTags(tags));

    const result = await queryAsync(
      `
        INSERT INTO works
        (
          title,
          description,
          image_url,
          video_url,
          media_type,
          tags,
          prompt,
          author,
          is_public,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        title,
        description,
        normalizedMediaType === 'image' ? savedMedia.publicUrl : null,
        normalizedMediaType === 'video' ? savedMedia.publicUrl : null,
        normalizedMediaType,
        serializedTags,
        prompt,
        req.session.user.id,
        Number(isPublic) ? 1 : 0,
        createdAt,
        createdAt,
      ]
    );

    await updateKeywordStats(prompt);

    res.status(200).json({
      code: 200,
      success: true,
      message: '作品保存成功',
      data: {
        workId: result.insertId,
        title,
        description,
        image_url: normalizedMediaType === 'image' ? savedMedia.publicUrl : null,
        video_url: normalizedMediaType === 'video' ? savedMedia.publicUrl : null,
        media_type: normalizedMediaType,
        tags: JSON.parse(serializedTags),
        prompt,
        author: req.session.user.id,
        is_public: Number(isPublic) ? 1 : 0,
        created_at: createdAt,
      },
    });
  } catch (error) {
    console.error('Failed to save work:', error);
    res.status(500).json({
      code: 500,
      success: false,
      message: '保存作品失败',
      error: error.message,
    });
  }
});

router.get('/chat/test', async (req, res) => {
  try {
    const messages = [{ role: 'system', content: '你是一个有帮助的 AI 助手。' }];

    if (req.session.user) {
      const history = await getRecentChatHistory(req.session.user.id, 5);
      for (const item of history) {
        if (item.role === 'user' && item.question) {
          messages.push({ role: 'user', content: item.question });
        } else if (item.role === 'assistant' && item.answer) {
          messages.push({ role: 'assistant', content: item.answer });
        }
      }
    }

    messages.push({ role: 'user', content: '常见的十字花科植物有哪些？' });

    const completion = await openai.chat.completions.create({
      messages,
      model: aiConfig.models.chat,
    });

    res.json({
      success: true,
      response: completion.choices[0]?.message?.content || '',
    });
  } catch (error) {
    console.error('Chat test failed:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

router.get('/chat/query/:question', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const question = decodeURIComponent(req.params.question || '').trim();
    if (!question) {
      return res.status(400).json({
        success: false,
        message: '问题不能为空',
      });
    }

    if (question === '我是谁？' || question === '我是谁') {
      const answer = req.session.user.username;
      await saveChatHistory(req.session.user, question, answer);
      req.session.chat = answer;

      return res.json({
        success: true,
        response: answer,
      });
    }

      const history = await queryChatHistory(req.session.user.id, question);
    if (history?.answer) {
      req.session.chat = history.answer;
      return res.json({
        success: true,
        response: history.answer,
      });
    }

    const messages = await buildChatMessages(req.session.user.id, question);
    const completion = await openai.chat.completions.create({
      messages,
      model: aiConfig.models.chat,
    });

    const answer = completion.choices[0]?.message?.content || '';
    await saveChatHistory(req.session.user, question, answer);
    req.session.chat = answer;

    res.json({
      success: true,
      response: answer,
    });
  } catch (error) {
    console.error('Chat query failed:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

router.get('/chat/stream/:question', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const question = decodeURIComponent(req.params.question || '').trim();
    if (!question) {
      return res.status(400).json({
        success: false,
        message: '问题不能为空',
      });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    if (question === '我是谁？' || question === '我是谁') {
      const answer = req.session.user.username;
      await saveChatHistory(req.session.user, question, answer);
      req.session.chat = answer;
      res.write(`data: ${JSON.stringify({ content: answer })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }

    const history = await queryChatHistory(req.session.user.id, question);
    if (history?.answer) {
      res.write(`data: ${JSON.stringify({ content: history.answer })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
      req.session.chat = history.answer;
      return;
    }

    const messages = await buildChatMessages(req.session.user.id, question);
    const stream = await openai.chat.completions.create({
      messages,
      model: aiConfig.models.chat,
      stream: true,
    });

    let fullAnswer = '';

    for await (const part of stream) {
      const content = part.choices[0]?.delta?.content || '';
      if (!content) continue;
      fullAnswer += content;
      res.write(`data: ${JSON.stringify({ content })}\n\n`);
    }

    res.write('data: [DONE]\n\n');
    res.end();

    await saveChatHistory(req.session.user, question, fullAnswer);
    req.session.chat = fullAnswer;
  } catch (error) {
    console.error('Streaming chat failed:', error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: error.message,
      });
      return;
    }

    res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
    res.end();
  }
});

router.get('/answer', (req, res) => {
  res.json({
    success: Boolean(req.session?.chat),
    response: req.session?.chat || '',
  });
});

router.get('/keywords/stats', async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(Number(req.query.limit) || 20, 100));
    const data = await queryAsync(
      `
        SELECT keyword, usage_count
        FROM keywords_stats
        ORDER BY usage_count DESC, keyword ASC
        LIMIT ?
      `,
      [limit]
    );

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error('Failed to fetch keyword stats:', error);
    res.status(500).json({
      success: false,
      message: '获取关键词统计失败',
    });
  }
});

router.get('/recommendations', async (req, res) => {
  try {
    if (!req.session.user) {
      const data = await queryAsync(
        `
          SELECT id, title, image_url, video_url, media_type, tags, likes, views, downloads
          FROM works
          WHERE is_public = 1
          ORDER BY likes DESC, views DESC, downloads DESC
          LIMIT 20
        `
      );

      return res.json({
        success: true,
        data,
        message: '基于热度的推荐结果',
      });
    }

    const userId = req.session.user.id;
    const [userData, allWorksData] = await Promise.all([
      queryAsync(
        `
          SELECT w.id, w.tags, w.likes, w.views, w.downloads
          FROM works w
          LEFT JOIN (
            SELECT work_id, COUNT(*) AS view_count
            FROM work_views
            WHERE user_id = ?
            GROUP BY work_id
          ) views ON w.id = views.work_id
          WHERE w.author = ? OR COALESCE(views.view_count, 0) > 0 OR w.likes > 0
        `,
        [userId, userId]
      ),
      queryAsync(
        `
          SELECT id, title, image_url, video_url, media_type, tags, likes, views, downloads
          FROM works
          WHERE is_public = 1
        `
      ),
    ]);

    const tagWeights = {};

    for (const work of userData) {
      let tags = [];
      try {
        tags = Array.isArray(work.tags) ? work.tags : JSON.parse(work.tags || '[]');
      } catch (error) {
        tags = normalizeTags(work.tags);
      }

      for (const tag of tags) {
        tagWeights[tag] = (tagWeights[tag] || 0) + 1;
      }
    }

    const recommendations = allWorksData
      .map((work) => {
        let workTags = [];
        try {
          workTags = Array.isArray(work.tags) ? work.tags : JSON.parse(work.tags || '[]');
        } catch (error) {
          workTags = normalizeTags(work.tags);
        }

        let score = 0;
        for (const tag of workTags) {
          score += tagWeights[tag] || 0;
        }
        score += (work.likes || 0) * 0.1;
        score += (work.views || 0) * 0.05;
        score += (work.downloads || 0) * 0.2;

        return {
          ...work,
          score,
        };
      })
      .sort((left, right) => right.score - left.score)
      .slice(0, 20);

    res.json({
      success: true,
      data: recommendations,
      message: '个性化推荐结果',
    });
  } catch (error) {
    console.error('Recommendation query failed:', error);
    res.status(500).json({
      success: false,
      message: '获取推荐失败',
    });
  }
});

router.get('/history', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const data = await queryAsync(
      `
        SELECT
          MAX(id) AS id,
          conversation_id,
          MAX(question) AS question,
          MAX(answer) AS answer,
          MAX(created_at) AS created_at
        FROM ai_chat_history
        WHERE user_id = ?
        GROUP BY conversation_id
        ORDER BY datetime(MAX(created_at)) DESC
      `,
      [req.session.user.id]
    );

    res.json({
      success: true,
      data: data.map((item) => ({
        id: item.id,
        conversation_id: item.conversation_id,
        role: 'conversation',
        question: item.question,
        answer: item.answer,
        content: item.question || item.answer,
        created_at: item.created_at,
        create_time: item.created_at,
      })),
    });
  } catch (error) {
    console.error('Failed to fetch chat history:', error);
    res.status(500).json({
      success: false,
      message: '获取聊天历史失败',
    });
  }
});

router.get('/history/:conversationId', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const conversationId = String(req.params.conversationId || '').trim();
    if (!conversationId) {
      return res.status(400).json({
        success: false,
        message: '会话 ID 不能为空',
      });
    }

    const data = await getConversationMessages(req.session.user.id, conversationId, 200);

    res.json({
      success: true,
      data: data.map((item) => ({
        id: item.id,
        conversation_id: item.conversation_id,
        role: item.role,
        content: item.content || '',
        question: item.question || '',
        answer: item.answer || '',
        created_at: item.created_at,
      })),
    });
  } catch (error) {
    console.error('Failed to fetch conversation detail:', error);
    res.status(500).json({
      success: false,
      message: '获取会话详情失败',
    });
  }
});

router.delete('/history/:conversationId', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const conversationId = String(req.params.conversationId || '').trim();
    if (!conversationId) {
      return res.status(400).json({
        success: false,
        message: '会话 ID 不能为空',
      });
    }

    await deleteConversationMessages(req.session.user.id, conversationId);

    res.json({
      success: true,
      message: '会话删除成功',
    });
  } catch (error) {
    console.error('Failed to delete conversation:', error);
    res.status(500).json({
      success: false,
      message: '删除会话失败',
    });
  }
});

router.get('/chat/conversations', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const data = await getConversationSummaries(req.session.user.id);
    res.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error('Failed to fetch conversation summaries:', error);
    res.status(500).json({
      success: false,
      message: '获取会话列表失败',
    });
  }
});

router.post('/chat/query', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const question = String(req.body?.question || '').trim();
    const conversationId = String(req.body?.conversationId || '').trim();
    const systemPrompt = String(req.body?.systemPrompt || '').trim();

    if (!question) {
      return res.status(400).json({
        success: false,
        message: '问题不能为空',
      });
    }

    const messages = await buildConversationContextMessages(req.session.user.id, question, {
      conversationId,
      systemPrompt,
    });

    const completion = await openai.chat.completions.create({
      messages,
      model: aiConfig.models.chat,
    });

    const answer = completion.choices[0]?.message?.content || '';
    const savedConversationId = await saveChatHistory(req.session.user, question, answer, conversationId);
    req.session.chat = answer;

    res.json({
      success: true,
      data: {
        conversationId: savedConversationId,
        answer,
      },
    });
  } catch (error) {
    console.error('Conversation chat query failed:', error);
    res.status(500).json({
      success: false,
      message: error.message || '聊天失败',
    });
  }
});

router.post('/chat/stream', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const question = String(req.body?.question || '').trim();
    const conversationId = String(req.body?.conversationId || '').trim();
    const systemPrompt = String(req.body?.systemPrompt || '').trim();

    if (!question) {
      return res.status(400).json({
        success: false,
        message: '问题不能为空',
      });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const messages = await buildConversationContextMessages(req.session.user.id, question, {
      conversationId,
      systemPrompt,
    });

    const stream = await openai.chat.completions.create({
      messages,
      model: aiConfig.models.chat,
      stream: true,
    });

    let fullAnswer = '';

    for await (const part of stream) {
      const content = part.choices[0]?.delta?.content || '';
      if (!content) continue;
      fullAnswer += content;
      res.write(`data: ${JSON.stringify({ content })}\n\n`);
    }

    const savedConversationId = await saveChatHistory(req.session.user, question, fullAnswer, conversationId);
    req.session.chat = fullAnswer;

    res.write(`data: ${JSON.stringify({ done: true, conversationId: savedConversationId })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    console.error('Conversation streaming chat failed:', error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: error.message || '聊天失败',
      });
      return;
    }

    res.write(`data: ${JSON.stringify({ error: error.message || '聊天失败' })}\n\n`);
    res.end();
  }
});

router.post('/generate-video', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const {
      prompt,
      size = '1152x768',
      duration = 5,
      imageUrl = '',
    } = req.body || {};

    if (!prompt) {
      return res.status(400).json({
        success: false,
        message: '提示词不能为空',
      });
    }

    const { width, height } = parseVideoSize(size);
    const frameRate = 24;
    const { safeDuration, numFrames, actualDuration } = normalizeVideoFrameCount(duration, frameRate);
    let resolvedImageUrl = '';
    let referenceSummary = null;
    let promptToUse = buildCreationCenterPrompt(prompt, 'video');
    let usedReferenceFallback = false;

    if (imageUrl) {
      try {
        resolvedImageUrl = await resolveVideoReferenceImage(imageUrl);
      } catch (referenceError) {
        console.warn('Video reference image is not directly reachable, fallback to prompt enhancement:', referenceError.message);
        referenceSummary = await analyzeReferenceImage(imageUrl).catch((analysisError) => {
          console.warn('Video reference analysis failed:', analysisError);
          return null;
        });
        promptToUse = buildReferenceAwareVideoPrompt(prompt, referenceSummary);
        usedReferenceFallback = true;
      }
    }

    const payload = {
      model: aiConfig.models.video,
      prompt: promptToUse,
      width,
      height,
      frame_rate: frameRate,
      num_frames: numFrames,
      negative_prompt: getDefaultNegativePrompt('video'),
    };

    if (resolvedImageUrl) {
      payload.image = resolvedImageUrl;
      payload.mode = 'ti2vid';
    }

    const task = await createVideoTask(payload);
    await updateKeywordStats(prompt);

    res.json({
      success: true,
      message: imageUrl ? '图生视频任务已提交' : '文生视频任务已提交',
      taskId: task.taskId,
      videoId: task.videoId,
      status: task.status,
      providerStatus: task.providerStatus,
      videoUrl: task.videoUrl,
      progress: task.progress,
      providerProgress: task.providerProgress,
      done: task.done,
      errorMessage: task.errorMessage,
      promptUsed: promptToUse,
      duration: actualDuration,
      numFrames,
      frameRate,
      requestedDuration: safeDuration,
      data: task.raw,
    });
  } catch (error) {
    console.error('Video generation failed:', error.response?.data || error);
    res.status(error.response?.status || 500).json({
      success: false,
      message: '视频生成失败',
      error: getAiErrorMessage(error),
    });
  }
});

router.get('/generate-video/:taskId', async (req, res) => {
  if (!requireLogin(req, res)) return;

  try {
    const { taskId } = req.params;
    if (!taskId) {
      return res.status(400).json({
        success: false,
        message: '缺少任务 ID',
      });
    }

    const task = await getVideoTask(taskId, req.query.videoId);

    res.json({
      success: true,
      taskId: task.taskId || taskId,
      videoId: task.videoId || String(req.query.videoId || '').trim() || null,
      status: task.status,
      providerStatus: task.providerStatus,
      videoUrl: task.videoUrl,
      progress: task.progress,
      providerProgress: task.providerProgress,
      done: task.done,
      errorMessage: task.errorMessage,
      transientError: Boolean(task.transientError),
      retryAttempt: task.retryAttempt || 0,
      data: task.raw,
    });
  } catch (error) {
    console.error('Video task query failed:', error.response?.data || error);
    res.status(error.response?.status || 500).json({
      success: false,
      message: '查询视频任务失败',
      error: getAiErrorMessage(error),
    });
  }
});

module.exports = router;
