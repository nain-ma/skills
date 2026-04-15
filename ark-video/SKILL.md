---
name: ark-video
description: >
  使用火山引擎方舟 API 生成视频（doubao-seedance 模型），支持文生视频、图生视频、
  多模态输入（文本+图片+视频+音频参考）。
  触发词：生成视频, AI视频, 做个视频, 文生视频, 图生视频, text to video,
  image to video, 用豆包做视频, 用seedance生成, 帮我做个视频,
  把这张图变成视频, 做一个视频, 视频生成
---

# 视频生成

通过 `node <skill-path>/scripts/cli.mjs` 生成视频，支持多模态输入。
CLI 内部自动处理异步任务轮询，下载视频到本地并返回文件路径。

## Setup

与 ark-image 共享 API Key。如未配置：

```bash
echo $ARK_API_KEY    # 检查是否已有
echo 'export ARK_API_KEY="用户的key"' >> ~/.zshrc && source ~/.zshrc
```

## Quick Reference

```bash
node <skill-path>/scripts/cli.mjs "<视频描述>" [选项]
```

| 参数 | 说明 | 必需 | 默认值 |
|------|------|------|--------|
| 第一个参数 | 视频描述（越详细效果越好） | 是 | - |
| `--image` | 参考图路径或 URL，可重复 | 否 | - |
| `--video` | 参考视频路径或 URL，可重复 | 否 | - |
| `--audio` | 参考音频路径或 URL，可重复 | 否 | - |
| `--ratio` | 画面比例 | 否 | `16:9` |
| `--duration` | 视频时长（秒） | 否 | `5` |
| `--generate-audio` | 自动生成音效（flag） | 否 | 关闭 |
| `--model` | 模型 ID | 否 | `doubao-seedance-2-0-fast-260128` |
| `--output` | 输出目录 | 否 | `$TMPDIR/ark-video` |
| `--api-key` | 临时指定 API Key | 否 | 环境变量 |

### 返回

成功时 stdout 输出一行本地视频文件路径。
进度信息输出到 stderr（不影响 stdout），失败退出码 `1`。

## 画面比例选择

| 用途 | 推荐 ratio | 说明 |
|------|-----------|------|
| 横屏视频、广告 | `16:9` | 默认值，最常用 |
| 竖屏短视频（抖音/快手） | `9:16` | 手机竖屏 |
| 正方形视频（社交媒体） | `1:1` | Instagram 等 |

## 时长选择

| 用途 | 推荐 duration | 说明 |
|------|--------------|------|
| 快速预览、GIF 替代 | `4-5` | 生成速度最快 |
| 产品展示、短广告 | `8` | 中等时长 |
| 完整广告、宣传片 | `11-15` | 最长，等待时间也最长 |

## 素材上限

| 类型 | 最多数量 | 单个大小上限 | 本地文件处理 |
|------|---------|------------|-------------|
| 图片 | 9 张 | 30MB | 自动转 base64 |
| 视频 | 3 段 | 50MB | <10MB 转 base64，超过需提供 URL |
| 音频 | 3 段 | 15MB | <10MB 转 base64，超过需提供 URL |

## 使用示例

```bash
# 纯文生视频
node <skill-path>/scripts/cli.mjs "一只猫在海边奔跑，阳光洒在海面上"

# 图生视频（把图片"动起来"）
node <skill-path>/scripts/cli.mjs "让图片中的场景缓缓动起来" --image ./photo.png --duration 8

# 多素材 + 音效
node <skill-path>/scripts/cli.mjs "第一人称广告视频，首帧为图片1" \
  --image ./pic1.jpg --image ./pic2.jpg \
  --video ./ref.mp4 --audio ./bgm.mp3 \
  --generate-audio --duration 11

# 竖屏短视频
node <skill-path>/scripts/cli.mjs "美食制作过程" --ratio 9:16 --duration 8

# 指定输出目录
node <skill-path>/scripts/cli.mjs "城市延时摄影" --output ~/Downloads
```

## 素材引用规则

在文本描述中用"图片1""视频1""音频1"引用对应素材（按 `--image`/`--video`/`--audio` 传入顺序编号）：

```
"全程使用视频1的第一视角构图，使用音频1作为背景音乐。首帧为图片1，..."
```

## Common Mistakes

| 错误 | 正确做法 |
|------|----------|
| prompt 只写"让图片动起来" | 描述**怎么动**：镜头推进、人物转头、云层流动 |
| 不传 `--image` 却在 prompt 中说"图片1" | 引用素材前必须通过 `--image` 传入 |
| 本地视频文件超过 10MB 直接传路径 | 大文件需先上传到可访问的 URL 再传 URL |
| 竖屏短视频用了默认 16:9 | 抖音/快手等竖屏场景用 `--ratio 9:16` |
| 设置过长 duration 然后等不及 | 先用 5 秒测试效果，满意后再加长时长 |
| 忘记加 `--generate-audio` | 需要音效/配音时必须显式加这个 flag |
| 生成超时就放弃 | stderr 会输出 task_id，可用 `--poll-timeout` 加大超时 |
