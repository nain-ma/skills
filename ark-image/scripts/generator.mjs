/**
 * 火山引擎方舟 - 图片生成器
 * 支持文生图 / 图生图（参考图），下载到本地并返回文件路径
 */

import fs from 'fs';
import os from 'os';
import path from 'path';

const DEFAULT_OUTPUT_DIR = path.join(os.tmpdir(), 'ark-image');
const ENDPOINT = 'https://ark.cn-beijing.volces.com/api/v3/images/generations';
const DEFAULT_MODEL = 'doubao-seedream-5-0-260128';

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

/**
 * 将本地图片文件转为 base64 data URI
 */
function localImageToBase64(filePath) {
  const resolved = path.resolve(filePath);
  const ext = path.extname(resolved).toLowerCase();
  const mimeMap = {
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.png': 'image/png', '.webp': 'image/webp',
    '.bmp': 'image/bmp', '.gif': 'image/gif',
    '.tiff': 'image/tiff', '.tif': 'image/tiff',
  };
  const mime = mimeMap[ext];
  if (!mime) throw new Error(`不支持的图片格式: ${ext}`);

  let buffer;
  try {
    buffer = fs.readFileSync(resolved);
  } catch (err) {
    if (err.code === 'ENOENT') throw new Error(`参考图不存在: ${filePath}`);
    throw err;
  }
  return `data:${mime};base64,${buffer.toString('base64')}`;
}

/**
 * 将图片输入（URL 或本地路径）转为 API 可接受的值
 */
function resolveImageInput(input) {
  if (/^https?:\/\//i.test(input) || /^data:image\//i.test(input)) {
    return input;
  }
  return localImageToBase64(input);
}

/**
 * 从 API 响应中提取图片 URL
 */
function extractImageUrl(response) {
  if (Array.isArray(response.data)) {
    const valid = response.data.find(item =>
      item.url && (!item.error || !Object.keys(item.error).length)
    );
    return valid?.url || null;
  }
  return null;
}

/**
 * 下载图片到本地
 */
async function downloadImage(url, outputDir) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`下载图片失败: ${response.status}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  const filename = `image_${Date.now()}.jpg`;
  const localPath = path.join(outputDir, filename);
  fs.writeFileSync(localPath, buffer);
  return localPath;
}

/**
 * 生成图片并下载到本地
 * @param {string} prompt - 图片描述
 * @param {object} options - 配置选项
 * @returns {Promise<string>} 本地文件路径
 */
export async function generateImage(prompt, options = {}) {
  if (!prompt) throw new Error('提示词不能为空');

  const {
    size = '2048x2048',
    outputDir = DEFAULT_OUTPUT_DIR,
    images = [],
    model = DEFAULT_MODEL,
    apiKey: apiKeyOverride,
  } = options;

  fs.mkdirSync(outputDir, { recursive: true });

  const apiKey = getApiKey(apiKeyOverride);

  const requestBody = {
    model,
    prompt,
    size,
    response_format: 'url',
    watermark: false,
    sequential_image_generation: 'disabled',
    stream: false,
  };

  if (images.length === 1) {
    requestBody.image = resolveImageInput(images[0]);
  } else if (images.length > 1) {
    requestBody.image = images.map(resolveImageInput);
  }

  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API 错误: ${response.status} ${response.statusText}\n${errorText}`);
  }

  const result = await response.json();

  if (result.error) {
    throw new Error(`API 返回错误: ${JSON.stringify(result.error)}`);
  }

  const imageUrl = extractImageUrl(result);
  if (!imageUrl) {
    throw new Error(`未能提取图片 URL，完整响应:\n${JSON.stringify(result, null, 2)}`);
  }

  const localPath = await downloadImage(imageUrl, outputDir);
  return localPath;
}
