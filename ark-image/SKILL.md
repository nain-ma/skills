---
name: ark-image
description: >
  使用火山引擎方舟（Volcengine Ark）API 生成图片。默认使用 doubao-seedream-5-0 模型，支持文生图和
  图生图（参考图）。当用户提到"生成图片"、"AI 画图"、"画一张"、"生成一张图"、"文生图"、
  "text to image"、"用豆包画"、"用 seedream 生成"，或者需要通过文本描述创建图片时，使用此 skill。
  即使用户只是说"帮我画个 XXX"或"生成一个 XXX 的图片"也应触发。
---

# 火山引擎图片生成

通过火山引擎方舟 API 将文本描述转化为高质量图片，自动下载到本地并返回文件路径。

## Setup

首次使用前必须配置 API Key，否则 CLI 会报错退出。按以下步骤检查和初始化：

1. 运行 `echo $ARK_API_KEY` 检查是否已配置
2. 如果输出为空，再检查 `echo $VOLCENGINE_API_KEY`
3. 如果都为空，向用户询问火山引擎方舟的 API Key
4. 拿到 key 后，帮用户写入 shell 配置并生效：
   ```bash
   echo 'export ARK_API_KEY="用户提供的key"' >> ~/.zshrc && source ~/.zshrc
   ```
5. 写入后验证一下：`echo $ARK_API_KEY` 确认不为空

### 切换 API Key

用户说"换个 key"或"用另一个账号"时：
- **临时切换**：通过 `--api-key` 参数指定
- **永久切换**：修改 `~/.zshrc` 中的 `ARK_API_KEY` 值

## 工作流程

1. 理解用户意图，提炼/优化 prompt
2. 确定参数（模型、分辨率等），用户未指定的用默认值
3. 调用 CLI 生成图片
4. CLI 自动下载图片到本地，返回本地文件路径
5. 向用户展示结果（本地路径可直接用于发飞书消息等二次消费）

## 调用方式

```bash
node <skill-path>/scripts/cli.mjs "<提示词>" [选项]
```

### 参数

| 参数 | 默认值 | 说明 |
|------|--------|------|
| 第一个参数 | (必需) | 图片文本描述 |
| `--size` | `2048x2048` | 分辨率：`512x512`、`1024x1024`、`2048x2048`、`2K` 等 |
| `--image` | (无) | 参考图路径或 URL，可重复传入多次 |
| `--model` | `doubao-seedream-5-0-260128` | 模型 ID |
| `--output` | 系统临时目录 (`$TMPDIR/ark-image`) | 输出目录 |
| `--api-key` | (从环境变量读取) | 临时指定 API Key |

### 示例

```bash
# 文生图
node <skill-path>/scripts/cli.mjs "一只可爱的猫"

# 指定分辨率
node <skill-path>/scripts/cli.mjs "未来城市" --size 2K

# 图生图（本地参考图）
node <skill-path>/scripts/cli.mjs "参考这张图做海报" --image ./ref.png

# 多张参考图
node <skill-path>/scripts/cli.mjs "融合两张风格" --image ./a.png --image ./b.jpg
```

### 返回

成功时 stdout 输出一行本地文件路径，如：
```
/path/to/scripts/output/image_1713100800000.jpg
```

失败时 stderr 输出错误信息，退出码非零。

## Prompt 优化建议

帮助用户优化描述时，可以从这些维度补充细节：
- **主体**：具体描述画面中的物体/人物/场景
- **风格**：写实、动漫、油画、水彩、赛博朋克、像素风等
- **渲染**：光线追踪、OC 渲染、景深、动态模糊等
- **氛围**：暗黑、明亮、梦幻、暖色调、冷色调等
- **构图**：广角、特写、俯视、仰视、对称构图等
- **品质**：超高清、8K、细节丰富、质感真实等

用户给出简短描述时，主动补充这些关键词可以显著提升生成质量。但要先和用户确认方向，不要擅自改变用户意图。
