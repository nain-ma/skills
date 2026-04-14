---
name: ark-video
description: >
  使用火山引擎方舟（Volcengine Ark）API 生成视频。默认使用 doubao-seedance 模型，支持文生视频、
  图生视频、多模态输入（文本+图片+视频+音频）。当用户提到"生成视频"、"AI 视频"、"做个视频"、
  "文生视频"、"图生视频"、"text to video"、"image to video"、"用豆包做视频"、
  "用 seedance 生成"，或者需要通过文本/图片创建视频时，使用此 skill。
  即使用户只是说"帮我做个 XXX 的视频"或"把这张图变成视频"也应触发。
---

# 火山引擎视频生成

通过火山引擎方舟 API 生成视频。支持纯文本、文本+参考图片、文本+参考视频/音频等多模态输入。
CLI 内部自动处理异步任务轮询，最终下载视频到本地并返回文件路径。

## Setup

首次使用前必须配置 API Key（与 ark-image 共享），否则 CLI 会报错退出。按以下步骤检查和初始化：

1. 运行 `echo $ARK_API_KEY` 检查是否已配置
2. 如果输出为空，再检查 `echo $VOLCENGINE_API_KEY`
3. 如果都为空，向用户询问火山引擎方舟的 API Key
4. 拿到 key 后，帮用户写入 shell 配置并生效：
   ```bash
   echo 'export ARK_API_KEY="用户提供的key"' >> ~/.zshrc && source ~/.zshrc
   ```
5. 写入后验证一下：`echo $ARK_API_KEY` 确认不为空

如果用户已经配置过 ark-image 的 key，这里就无需重复配置了。

## 工作流程

1. 理解用户意图，整理视频描述文案
2. 确认用户是否有参考素材（图片/视频/音频）
3. 确定参数（时长、比例等），用户未指定的用默认值
4. 调用 CLI，等待生成完成（进度信息输出到 stderr）
5. CLI 返回本地视频文件路径，可直接用于二次消费

## 调用方式

```bash
node <skill-path>/scripts/cli.mjs "<视频描述>" [选项]
```

### 参数

| 参数 | 默认值 | 说明 |
|------|--------|------|
| 第一个参数 | (必需) | 视频文本描述 |
| `--image` | (无) | 参考图路径或 URL，可重复（最多 9 张，30MB/张） |
| `--video` | (无) | 参考视频路径或 URL，可重复（最多 3 段，50MB/段） |
| `--audio` | (无) | 参考音频路径或 URL，可重复（最多 3 段，15MB/段） |
| `--ratio` | `16:9` | 画面比例：`16:9`、`9:16`、`1:1` |
| `--duration` | `5` | 视频时长（4-15 秒） |
| `--generate-audio` | (关闭) | 开启自动生成音效/配音（flag，无需值） |
| `--model` | `doubao-seedance-2-0-fast-260128` | 模型 ID |
| `--output` | 系统临时目录 (`$TMPDIR/ark-video`) | 输出目录 |
| `--api-key` | (从环境变量读取) | 临时指定 API Key |

### 示例

```bash
# 纯文生视频
node <skill-path>/scripts/cli.mjs "一只猫在海边奔跑"

# 图生视频
node <skill-path>/scripts/cli.mjs "让图片动起来" --image ./cat.png --duration 8

# 多模态输入
node <skill-path>/scripts/cli.mjs "第一人称广告视频" \
  --image ./pic1.jpg --image ./pic2.jpg \
  --video ./ref.mp4 --audio ./bgm.mp3 \
  --generate-audio --duration 11 --ratio 16:9
```

### 返回

成功时 stdout 输出一行本地文件路径，如：
```
/path/to/scripts/output/video_1713100800000.mp4
```

进度信息（状态轮询）输出到 stderr，不影响 stdout。
失败时 stderr 输出错误信息，退出码非零。

## 本地文件处理

| 类型 | 支持格式 | 本地文件处理方式 |
|------|----------|-----------------|
| 图片 | jpg/png/webp/bmp/gif | 自动转 base64 data URI |
| 视频 | mp4/webm/mov | <10MB 自动转 base64，超过提示用户提供 URL |
| 音频 | mp3/wav/ogg/m4a/aac | <10MB 自动转 base64，超过提示用户提供 URL |

## 参考素材引用

在文本描述中可以用"图片1""视频1""音频1"来引用对应的参考素材（按传入顺序编号）。例如：

```
"全程使用视频1的第一视角构图，全程使用音频1作为背景音乐。首帧为图片1，..."
```

## 注意事项

- 视频生成是异步任务，通常需要几分钟等待
- 默认轮询超时 600 秒（10 分钟），可通过 `--poll-timeout` 调整
- 如果超时，CLI 会输出 task_id，可稍后用同一 task_id 手动查询
