---
name: ark-image
description: >
  使用火山引擎方舟 API 生成图片（doubao-seedream 模型），支持文生图和图生图。
  触发词：生成图片, 画图, 画一张, 文生图, 图生图, AI画图, text to image,
  生成配图, 生成封面, 生成插图, 用豆包画, 用seedream生成, 帮我画个,
  生成一张图, 做一张图, 做个图片
---

# 图片生成

通过 `node <skill-path>/scripts/cli.mjs` 根据文字描述生成图片，自动下载到本地并返回文件路径。

## Setup

首次使用前检查 API Key：

```bash
echo $ARK_API_KEY    # 或 echo $VOLCENGINE_API_KEY
```

如果为空，向用户要 key 后写入配置：

```bash
echo 'export ARK_API_KEY="用户的key"' >> ~/.zshrc && source ~/.zshrc
```

切换 key：`--api-key` 临时指定，或修改 `~/.zshrc` 永久切换。

## Quick Reference

```bash
node <skill-path>/scripts/cli.mjs "<提示词>" [选项]
```

| 参数 | 说明 | 必需 | 默认值 |
|------|------|------|--------|
| 第一个参数 | 图片描述（越详细效果越好） | 是 | - |
| `--size` | 分辨率 | 否 | `2048x2048` |
| `--image` | 参考图路径或 URL，可重复 | 否 | - |
| `--model` | 模型 ID | 否 | `doubao-seedream-5-0-260128` |
| `--output` | 输出目录 | 否 | `$TMPDIR/ark-image` |
| `--api-key` | 临时指定 API Key | 否 | 环境变量 |

### 返回

成功时 stdout 输出一行本地文件路径，可直接用于发飞书消息等二次消费。
失败时 stderr 输出错误信息，退出码 `1`。

## 尺寸选择

| 用途 | 推荐 size | 说明 |
|------|----------|------|
| 通用高清 | `2048x2048` | 默认值，正方形 |
| 横屏壁纸、Banner | `2560x1440` | 宽屏横向 |
| 竖屏海报、手机壁纸 | `1440x2560` | 竖屏 |
| 超高清 | `2K` | 2K 分辨率 |
| 快速预览 | `1024x1024` | 速度快，适合测试 |
| 小图标/缩略图 | `512x512` | 最小 |

## 使用示例

```bash
# 文生图
node <skill-path>/scripts/cli.mjs "一只可爱的橘猫在阳光下打盹，暖色调，柔和光线"

# 指定分辨率
node <skill-path>/scripts/cli.mjs "赛博朋克城市夜景" --size 2K

# 图生图（参考本地图片）
node <skill-path>/scripts/cli.mjs "参考这张图做一张海报" --image ./ref.png

# 多张参考图融合
node <skill-path>/scripts/cli.mjs "融合两张图的风格" --image ./a.png --image ./b.jpg

# 指定输出目录
node <skill-path>/scripts/cli.mjs "山水画" --output ~/Downloads
```

## Prompt 优化指南

好的 prompt 应该包含多个维度的描述，维度越多效果越好：

| 维度 | 示例关键词 | 说明 |
|------|-----------|------|
| 主体 | 一只猫、一座城堡、一个女孩 | 画面的核心内容 |
| 场景 | 海边、森林、星空下、室内 | 主体所在的环境 |
| 风格 | 写实、动漫、油画、水彩、像素风 | 整体画风 |
| 渲染 | 光线追踪、OC渲染、景深、动态模糊 | 技术质感关键词 |
| 氛围 | 暗黑、梦幻、温暖、赛博朋克 | 情绪和色调 |
| 构图 | 广角、特写、俯视、对称构图 | 镜头视角 |
| 品质 | 超高清、8K、细节丰富、质感真实 | 输出质量 |

用户给出简短描述时，主动补充这些维度可以显著提升效果。但要先和用户确认方向，不要擅自改变意图。

## Common Mistakes

| 错误 | 正确做法 |
|------|----------|
| prompt 过于简短（如"猫"） | 描述 主体 + 场景 + 风格 + 色调，越详细越好 |
| 横屏用途用了默认正方形尺寸 | 根据用途从尺寸选择表中挑选 |
| 本地参考图路径写错 | 先确认文件存在，支持 jpg/png/webp/bmp/gif |
| prompt 中包含品牌名、真实人物 | 用描述性语言替代，避免版权问题 |
| 失败后不看错误信息直接重试 | 读 stderr 错误信息，常见原因：key 无效、prompt 违规 |
| 生成后忘记展示给用户 | 用 Read 工具读取返回的本地路径，展示图片给用户 |
