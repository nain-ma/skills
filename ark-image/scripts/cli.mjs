#!/usr/bin/env node
/**
 * 火山引擎方舟 - 图片生成 CLI
 *
 * 使用方法:
 *   node cli.js "一只可爱的猫"
 *   node cli.js "赛博朋克城市" --size 2K
 *   node cli.js "参考这张图做海报" --image ./ref.png
 *   node cli.js "融合两张风格" --image ./a.png --image ./b.jpg
 */

import { generateImage } from './generator.mjs';

function parseArgs() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    console.log(`
使用方法:
  node cli.js "<提示词>" [选项]

选项:
  --size <尺寸>         图片尺寸 (默认: 2048x2048)
  --image <路径/URL>    参考图，可重复传入
  --output <目录>       输出目录 (默认: ./output)
  --model <模型>        模型 ID (默认: doubao-seedream-5-0-260128)
  --api-key <key>       临时指定 API Key
  --help, -h            显示帮助

示例:
  node cli.js "一只可爱的猫"
  node cli.js "未来城市" --size 2K
  node cli.js "参考图做海报" --image ./ref.png
  node cli.js "融合风格" --image ./a.png --image ./b.jpg

环境变量:
  ARK_API_KEY 或 VOLCENGINE_API_KEY

返回:
  成功时输出本地文件路径（stdout），可直接用于二次消费
`);
    process.exit(0);
  }

  const prompt = args[0];
  const options = {
    images: [],
  };

  for (let i = 1; i < args.length; i++) {
    switch (args[i]) {
      case '--size':    options.size = args[++i]; break;
      case '--image':   options.images.push(args[++i]); break;
      case '--output':  options.outputDir = args[++i]; break;
      case '--model':   options.model = args[++i]; break;
      case '--api-key': options.apiKey = args[++i]; break;
      default:
        console.error(`未知参数: ${args[i]}`);
        process.exit(1);
    }
  }

  return { prompt, options };
}

async function main() {
  try {
    const { prompt, options } = parseArgs();
    const localPath = await generateImage(prompt, options);
    console.log(localPath);
  } catch (error) {
    console.error(`错误: ${error.message}`);
    process.exit(1);
  }
}

main();
