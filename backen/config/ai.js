const aiConfig = {
  baseURL: process.env.AI_BASE_URL || 'https://apihub.agnes-ai.com/v1',
  apiKey: process.env.AI_API_KEY || 'sk-Bs6MLRO7oVbXmmTnaa8EMtURoOSWlg9sKY1JednzqFSuu9hU',
  publicAppBaseURL: process.env.PUBLIC_APP_BASE_URL || 'http://localhost:3000',
  models: {
    chat: process.env.AI_CHAT_MODEL || 'agnes-2.0-flash',
    vision: process.env.AI_VISION_MODEL || process.env.AI_CHAT_MODEL || 'agnes-2.0-flash',
    image: process.env.AI_IMAGE_MODEL || 'agnes-image-2.0-flash',
    video: process.env.AI_VIDEO_MODEL || 'agnes-video-v2.0'
  }
};

module.exports = aiConfig;
