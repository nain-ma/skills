#!/usr/bin/env node
/**
 * 火山引擎方舟 - 视频生成 CLI
 *
 * 使用方法:
 *   node cli.js "一只猫在海边奔跑"
 *   node cli.js "让图片动起来" --image ./cat.png --duration 8
 *   node cli.js "广告视频" --image ./a.png --image ./b.png --video ./ref.mp4 --audio ./bgm.mp3 --generate-audio
 */

import { generateVideo } from './generator.mjs';

function parseArgs() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    console.log(`
使用方法:
  node cli.js "<视频描述>" [选项]

选项:
  --image <路径/URL>       参考图，可重复传入（最多 9 张）
  --video <路径/URL>       参考视频，可重复传入（最多 3 段）
  --audio <路径/URL>       参考音频，可重复传入（最多 3 段）
  --ratio <比例>           画面比例: 16:9, 9:16, 1:1 (默认: 16:9)
  --duration <秒>          视频时长: 4-15 (默认: 5)
  --generate-audio         开启自动生成音效/配音
  --model <模型>           模型 ID (默认: doubao-seedance-2-0-fast-260128)
  --output <目录>          输出目录 (默认: ./output)
  --api-key <key>          临时指定 API Key
  --poll-interval <秒>     轮询间隔 (默认: 10)
  --poll-timeout <秒>      轮询超时 (默认: 600)
  --help, -h               显示帮助

示例:
  node cli.js "一只猫在海边奔跑"
  node cli.js "让图片动起来" --image ./cat.png --duration 8
  node cli.js "广告" --image ./a.png --image ./b.png --video ./ref.mp4 --generate-audio --duration 11

本地文件说明:
  图片: 支持 jpg/png/webp/bmp/gif，自动转 base64
  视频: 支持 mp4/webm/mov，<10MB 自动转 base64，超过请提供 URL
  音频: 支持 mp3/wav/ogg/m4a/aac，<10MB 自动转 base64，超过请提供 URL

环境变量:
  ARK_API_KEY 或 VOLCENGINE_API_KEY

返回:
  成功时输出本地文件路径（stdout），进度信息输出到 stderr
`);
    process.exit(0);
  }

  const text = args[0];
  const options = {
    images: [],
    videos: [],
    audios: [],
    generateAudio: false,
  };

  for (let i = 1; i < args.length; i++) {
    switch (args[i]) {
      case '--image':          options.images.push(args[++i]); break;
      case '--video':          options.videos.push(args[++i]); break;
      case '--audio':          options.audios.push(args[++i]); break;
      case '--ratio':          options.ratio = args[++i]; break;
      case '--duration':       options.duration = Number(args[++i]); break;
      case '--generate-audio': options.generateAudio = true; break;
      case '--model':          options.model = args[++i]; break;
      case '--output':         options.outputDir = args[++i]; break;
      case '--api-key':        options.apiKey = args[++i]; break;
      case '--poll-interval':  options.pollInterval = Number(args[++i]); break;
      case '--poll-timeout':   options.pollTimeout = Number(args[++i]); break;
      default:
        console.error(`未知参数: ${args[i]}`);
        process.exit(1);
    }
  }

  return { text, options };
}

async function main() {
  try {
    const { text, options } = parseArgs();
    const localPath = await generateVideo(text, options);
    console.log(localPath);
  } catch (error) {
    console.error(`错误: ${error.message}`);
    process.exit(1);
  }
}

main();
