/**
 * 火山引擎方舟 - 视频生成器
 * 支持文生视频 / 图生视频 / 多模态输入，异步任务轮询，下载到本地并返回文件路径
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';

const DEFAULT_OUTPUT_DIR = path.join(os.tmpdir(), 'ark-video');
const BASE_URL = 'https://ark.cn-beijing.volces.com/api/v3';
const DEFAULT_MODEL = 'doubao-seedance-2-0-fast-260128';
const MAX_INLINE_SIZE = 10 * 1024 * 1024; // 10MB，超过则提示用户提供 URL

function getApiKey(override) {
  const key = override || process.env.ARK_API_KEY || process.env.VOLCENGINE_API_KEY;
  if (!key) {
    throw new Error(
      'API Key 未配置。请运行以下命令设置:\n' +
      '  echo \'export ARK_API_KEY="your-key"\' >> ~/.zshrc && source ~/.zshrc\n' +
      '或通过 --api-key 参数临时指定'
    );
  }
  return key;
}

function log(msg) {
  process.stderr.write(`${msg}\n`);
}

// ─── 本地文件处理 ───

const IMAGE_MIMES = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp',
  '.bmp': 'image/bmp', '.gif': 'image/gif',
};

const VIDEO_MIMES = {
  '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mov': 'video/quicktime', '.avi': 'video/x-msvideo',
};

const AUDIO_MIMES = {
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.ogg': 'audio/ogg', '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
};

/**
 * 将本地文件转为 base64 data URI
 * 如果文件超过 MAX_INLINE_SIZE，抛出错误提示用户提供 URL
 */
function localFileToBase64(filePath, mimeMap, typeName) {
  const resolved = path.resolve(filePath);
  const ext = path.extname(resolved).toLowerCase();
  const mime = mimeMap[ext];
  if (!mime) throw new Error(`不支持的${typeName}格式: ${ext}`);

  let stat;
  try {
    stat = fs.statSync(resolved);
  } catch (err) {
    if (err.code === 'ENOENT') throw new Error(`${typeName}文件不存在: ${filePath}`);
    throw err;
  }

  if (stat.size > MAX_INLINE_SIZE) {
    const sizeMB = (stat.size / 1024 / 1024).toFixed(1);
    throw new Error(
      `${typeName}文件过大 (${sizeMB}MB > 10MB)，请先上传到可访问的 URL，然后传入 URL 而非本地路径`
    );
  }

  const buffer = fs.readFileSync(resolved);
  return `data:${mime};base64,${buffer.toString('base64')}`;
}

/**
 * 解析输入值：URL 直接返回，本地路径转 base64
 */
function resolveInput(input, mimeMap, typeName) {
  if (/^https?:\/\//i.test(input) || /^data:/i.test(input)) {
    return input;
  }
  return localFileToBase64(input, mimeMap, typeName);
}

// ─── Content 数组构建 ───

/**
 * 从 CLI 参数构建 content 数组
 */
export function buildContent(text, { images = [], videos = [], audios = [] } = {}) {
  const content = [];

  // 文本描述必须在第一个
  content.push({ type: 'text', text });

  for (const img of images) {
    content.push({
      type: 'image_url',
      image_url: { url: resolveInput(img, IMAGE_MIMES, '图片') },
      role: 'reference_image',
    });
  }

  for (const vid of videos) {
    content.push({
      type: 'video_url',
      video_url: { url: resolveInput(vid, VIDEO_MIMES, '视频') },
      role: 'reference_video',
    });
  }

  for (const aud of audios) {
    content.push({
      type: 'audio_url',
      audio_url: { url: resolveInput(aud, AUDIO_MIMES, '音频') },
      role: 'reference_audio',
    });
  }

  return content;
}

// ─── API 调用 ───

/**
 * 创建视频生成任务
 * @returns {Promise<string>} task_id
 */
async function createTask(content, options = {}) {
  const {
    model = DEFAULT_MODEL,
    ratio = '16:9',
    duration = 5,
    generateAudio = false,
    apiKey,
  } = options;

  const key = getApiKey(apiKey);

  const requestBody = {
    model,
    content,
    ratio,
    duration,
    watermark: false,
    generate_audio: generateAudio,
  };

  log(`正在创建视频生成任务 (模型: ${model}, 时长: ${duration}s, 比例: ${ratio})...`);

  const response = await fetch(`${BASE_URL}/contents/generations/tasks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`,
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`创建任务失败: ${response.status} ${response.statusText}\n${errorText}`);
  }

  const result = await response.json();

  if (result.error) {
    throw new Error(`API 返回错误: ${JSON.stringify(result.error)}`);
  }

  const taskId = result.id;
  if (!taskId) {
    throw new Error(`未能获取 task_id，完整响应:\n${JSON.stringify(result, null, 2)}`);
  }

  log(`任务已创建: ${taskId}`);
  return taskId;
}

/**
 * 轮询任务状态直到完成
 * @returns {Promise<object>} 完成后的完整响应
 */
async function pollTask(taskId, options = {}) {
  const {
    apiKey,
    interval = 10,
    timeout = 600,
  } = options;

  const key = getApiKey(apiKey);
  let elapsed = 0;

  while (elapsed < timeout) {
    const response = await fetch(`${BASE_URL}/contents/generations/tasks/${taskId}`, {
      headers: { 'Authorization': `Bearer ${key}` },
    });

    if (!response.ok) {
      throw new Error(`查询任务失败: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    const status = result.status || 'unknown';

    switch (status) {
      case 'succeeded':
        log(`任务完成!`);
        return result;

      case 'failed':
        throw new Error(`任务失败 (task_id: ${taskId})\n${JSON.stringify(result, null, 2)}`);

      case 'expired':
      case 'cancelled':
        throw new Error(`任务已${status === 'expired' ? '过期' : '取消'} (task_id: ${taskId})`);

      case 'queued':
      case 'running':
      default:
        log(`状态: ${status}，已等待 ${elapsed}s...`);
        await new Promise(r => setTimeout(r, interval * 1000));
        elapsed += interval;
        break;
    }
  }

  throw new Error(`轮询超时 (${timeout}s)，任务可能仍在进行中。task_id: ${taskId}，可稍后手动查询`);
}

/**
 * 从任务结果中提取视频 URL
 */
function extractVideoUrl(result) {
  // 尝试多种可能的响应结构
  if (result.content?.video_url) return result.content.video_url;
  if (result.output?.video_url) return result.output.video_url;
  if (result.data?.video_url) return result.data.video_url;
  if (result.video_url) return result.video_url;

  // 在 content 数组中查找
  if (Array.isArray(result.content)) {
    for (const item of result.content) {
      if (item.type === 'video_url' && item.video_url?.url) return item.video_url.url;
      if (item.url && /\.(mp4|webm|mov)/i.test(item.url)) return item.url;
    }
  }

  // 兜底：在整个 JSON 中找视频 URL
  const json = JSON.stringify(result);
  const match = json.match(/"(https?:\/\/[^"]+\.(?:mp4|webm|mov)[^"]*)"/);
  if (match) return match[1];

  return null;
}

/**
 * 下载视频到本地
 */
async function downloadVideo(url, outputDir) {
  log(`正在下载视频...`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`下载视频失败: ${response.status}`);
  }

  const urlExt = path.extname(new URL(url).pathname).toLowerCase();
  const ext = Object.keys(VIDEO_MIMES).includes(urlExt) ? urlExt : '.mp4';

  const filename = `video_${Date.now()}${ext}`;
  const localPath = path.join(outputDir, filename);

  await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(localPath));
  log(`视频已保存: ${localPath}`);
  return localPath;
}

// ─── 主入口 ───

/**
 * 生成视频并下载到本地
 * @param {string} text - 视频文本描述
 * @param {object} options - 配置
 * @returns {Promise<string>} 本地文件路径
 */
export async function generateVideo(text, options = {}) {
  if (!text) throw new Error('视频描述不能为空');

  const {
    images = [],
    videos = [],
    audios = [],
    model = DEFAULT_MODEL,
    ratio = '16:9',
    duration = 5,
    generateAudio = false,
    outputDir = DEFAULT_OUTPUT_DIR,
    apiKey,
    pollInterval = 10,
    pollTimeout = 600,
  } = options;

  fs.mkdirSync(outputDir, { recursive: true });

  const content = buildContent(text, { images, videos, audios });
  const taskId = await createTask(content, { model, ratio, duration, generateAudio, apiKey });
  const result = await pollTask(taskId, { apiKey, interval: pollInterval, timeout: pollTimeout });

  const videoUrl = extractVideoUrl(result);
  if (!videoUrl) {
    log(`完整响应:\n${JSON.stringify(result, null, 2)}`);
    throw new Error('未能从响应中提取视频 URL');
  }

  const localPath = await downloadVideo(videoUrl, outputDir);
  return localPath;
}
