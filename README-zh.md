<p align="center">
  <img src="assets/banner.png" alt="Cognify AI — 多智能体互动课堂平台" width="760"/>
</p>

<h1 align="center">Cognify AI</h1>

<p align="center">
  一键生成沉浸式多智能体互动课堂 — Built by NISS。
</p>

<p align="center">
  <a href="./CONSTRUCTED_2026.md"><img src="https://img.shields.io/badge/ConstructEd_2026-Submission_Ready-6D28D9?style=for-the-badge" alt="ConstructEd 2026"/></a>
  <img src="https://img.shields.io/badge/Built_by-NISS-0F172A?style=for-the-badge" alt="Built by NISS"/>
  <img src="https://img.shields.io/badge/Railway-Always_On_Backend-0B0D0E?style=flat-square&logo=railway&logoColor=white" alt="Railway Ready"/>
  <br/>
  <img src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js" alt="Next.js"/>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white" alt="React"/>
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript"/>
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS"/>
</p>

<p align="center">
  <a href="./README.md">English</a> | <a href="./README-zh.md">简体中文</a> | <a href="./CONSTRUCTED_2026.md">ConstructEd 2026 参赛指南</a>
  <br/>
  <a href="#-快速开始">快速开始</a> · <a href="#lemonade-local-ai">Lemonade</a> · <a href="#funasr-local-asr">FunASR</a> · <a href="#-功能特性">功能特性</a> · <a href="#-使用场景">使用场景</a> · <a href="#-agent-工作台集成">Agent Skill</a>
</p>

## 📖 项目简介

**Cognify AI** 是一个 AI 多智能体互动课堂平台，能够将任何主题或学习资料转化为丰富的互动学习体验。基于多智能体协作引擎，它可以自动生成演示幻灯片、诊断测验、交互式模拟实验和项目制学习（PBL）工作台——由 AI 教师和 AI 同学进行语音讲解、白板绘图，并与你展开实时苏格拉底式讨论。内置标准 Skill（`skills/cognify-ai/`），可在 OpenClaw、Codex 等 Agent 工作台中使用。

### 核心亮点

- **一键生成课堂** — 描述一个主题或上传 PDF / 讲义，AI 自动完成大纲与分场景内容构建
- **多智能体课堂** — AI 老师和智能体同学实时授课、讨论、互动提问
- **丰富的场景类型** — 幻灯片、诊断测验、HTML 交互式模拟、项目制学习（PBL）与职业任务引擎
- **白板 & 语音** — 智能体实时绘制图表、书写公式、语音讲解与聚光灯引导
- **灵活导出** — 保留全部场景的 `.pptx`、可离线播放的独立 `.html` 文件、`.cognify.zip` 课堂归档，以及由 `render-service/` 渲染的 MP4 视频
- **[Agent 工作台集成](#-agent-工作台集成)** — 支持标准 `SKILL.md` 格式，可接入 OpenClaw 及兼容编码 / 对话工作台

## 🚀 快速开始

### 环境要求

- **Node.js** >= 22.19
- **pnpm** >= 10
- **PostgreSQL** 16——课程保存在服务端。本地开发可用 `pnpm db:up` 在 Docker 中启动数据库，并确保工作区包 `@cognify-ai/*` 与依赖已安装。

### 1. 安装依赖

```bash
pnpm install
```

### 2. 配置

```bash
cp.env.example.env.local             # API Key 与服务端选项
cp cognify-ai.example.yml cognify-ai.yml  # 服务端使用哪些模型
```

复制出的示例只需要在 `.env.local` 中设置 `OPENAI_API_KEY`（也可以把其中的服务商换成你有 key 的那家）；其余内容都已注释，需要时再打开。`cognify-ai.yml` 声明服务端可以调用的**服务商**（账号），并为每个**槽位**（一处用到 AI 的地方：大纲、幻灯片内容、语音合成、联网搜索……）指定模型。Key 留在 `.env.local` 里，通过 `${VAR}` 引用：

```yaml
providers:
  openai:
    preset: openai
    apiKey: ${OPENAI_API_KEY}      # 在 .env.local 里写 OPENAI_API_KEY=sk-...
  anthropic:
    preset: anthropic
    apiKey: ${ANTHROPIC_API_KEY}

slots:
  llm: openai:gpt-5.5              # 默认对话模型
  course.outline: anthropic:claude-sonnet-4-6
  video: null                      # 关闭某项能力
```

写进文件的槽位是服务端默认值；除非用 `lock` 锁定或设置 `allowUserKeys: false`，用户可以在 Web 端的模型设置里修改它们，或接入自己的服务。服务启动时会校验该文件，出错时会指出出错的字段（YAML 语法错误则指出行号）。

| 说明 | 实现参考 |
| --- | --- |
| 槽位、预设、回退模型、`lock`、`allowUserKeys`、`COGNIFY_AI_SECRET_KEY` | `lib/server/model-config/cognify-ai-yml.ts` |
| 所有环境变量说明 | `.env.example` |

**支持的服务商：** OpenAI、Azure OpenAI、Anthropic、Amazon Bedrock、Google Gemini、DeepSeek、通义千问 Qwen、Kimi、MiniMax、Grok (xAI)、OpenRouter、TokenDance、豆包、腾讯混元 / TokenHub、小米 MiMo、智谱 GLM、Ollama、[Lemonade](#lemonade-local-ai) 与 [FunASR](#funasr-local-asr)（本地），以及任何兼容 OpenAI API 的服务。

> [!TIP]
> **推荐配置：** 打开全部模态时 Cognify AI 效果最好——配图、语音讲解、视频片段、联网检索与网页抓取都会参与生成。Token Plan 可以用一个 Key 配置该套餐支持的能力（见下方示例），默认模型选 `deepseek-v4.1-flash` 这类速度快、长上下文的模型即可。

<details>
<summary><b>更多示例</b>：Token Plan、小米 MiMo 与智谱 GLM、Amazon Bedrock</summary>

MiniMax Token Plan 快速示例（一个 Key 同时覆盖对话、图像、视频、TTS 与联网搜索；`tokendance` 用法相同）：

```yaml
providers:
  minimax:
    preset: minimax
    apiKey: ${MINIMAX_API_KEY}

slots:
  llm: minimax:MiniMax-M3
  image: minimax                   # 只写服务商 ID：使用该套餐的默认模型
  video: minimax
  tts: minimax
  webSearch: minimax
```

TokenDance 快速示例（默认模型选速度快、长上下文的模型）：

```yaml
providers:
  tokendance:
    preset: tokendance
    apiKey: ${TOKENDANCE_API_KEY}

slots:
  llm: tokendance:deepseek-v4.1-flash
  image: tokendance
  video: tokendance
  tts: tokendance
  webSearch: tokendance
```

小米 MiMo Token Plan 与智谱 GLM 快速示例：

```yaml
providers:
  mimo:
    preset: xiaomi
    apiKey: ${MIMO_API_KEY}
    baseUrl: https://token-plan-cn.xiaomimimo.com/v1
  glm:
    preset: glm
    apiKey: ${GLM_API_KEY}
    baseUrl: https://open.bigmodel.cn/api/paas/v4   # 国际站用 https://api.z.ai/api/paas/v4

slots:
  llm: mimo:mimo-v2.5-pro
  course.content: glm:glm-5.1
```

新加坡或欧洲 Token Plan 集群可分别使用 `https://token-plan-sgp.xiaomimimo.com/v1`、`https://token-plan-ams.xiaomimimo.com/v1`。

Amazon Bedrock 快速示例：

```yaml
providers:
  bedrock:
    preset: bedrock
    models: [us.anthropic.claude-sonnet-5, us.anthropic.claude-opus-4-8]

slots:
  llm: bedrock:us.anthropic.claude-sonnet-5
```

Bedrock 使用 AWS 环境凭证或 AWS SDK 凭证链，区域取自 `BEDROCK_REGION`（例如在 `.env.local` 中设置 `BEDROCK_REGION=us-east-1`）。临时凭证可设置 `AWS_ACCESS_KEY_ID`、`AWS_SECRET_ACCESS_KEY` 和 `AWS_SESSION_TOKEN`，也可以使用运行环境可用的 AWS profile / role。

</details>

### 3. 启动数据库

```bash
pnpm db:up
```

然后取消 `.env.local` 中本地 `DATABASE_URL` 这一行的注释。如果启动数据库时通过 `COGNIFY_AI_DB_PORT` 指定了其他端口，请把连接地址的端口改成相同的值：

```env
DATABASE_URL=postgres://cognify_ai:cognify-ai-dev@127.0.0.1:5432/cognify_ai
```

`pnpm db:up` 会在 `127.0.0.1:5432` 上启动一个开发用 PostgreSQL（可用 `COGNIFY_AI_DB_PORT` 换端口）。它是单独的 Compose 项目 `cognify-ai-dev-db`（本机所有检出共用），有自己的容器和数据卷，不会影响 `docker compose up` 栈的数据库。`pnpm db:down` 停止它并保留数据。也可以使用任何其他 PostgreSQL。

### 4. 启动

```bash
pnpm dev
```

打开 **http://localhost:3000** 开始学习！未设置 `DATABASE_URL` 时服务会拒绝启动，并提示如何提供（见[服务端持久化](#服务端持久化postgresql)）。

### 5. 生产环境构建

```bash
pnpm build && DATABASE_URL=postgres://... pnpm start
```

请让服务作为常驻进程运行（进程管理器或容器）：课程生成在其中进行，浏览器离开页面后仍会继续。

### Docker 部署

```bash
cp.env.example.env.local
# 编辑 .env.local 填入你的 API Key，然后：
docker compose up --build
```

打开 **http://localhost:3000**。整套服务是两个容器：应用和 PostgreSQL。课程、生成的媒体和运行时会话保存在命名卷 `cognify-ai-postgres` 与 `cognify-ai-data` 中，`docker compose down` 和重新构建后依然保留；`docker compose down -v` 会删除它们。如需用 `cognify-ai.yml` 配置模型，请从 `cognify-ai.example.yml` 复制出该文件，并在 Compose 中挂载；否则启动后在模型设置里接入模型服务即可。

Compose 部署默认面向个人安装（[单用户模式](#服务端持久化postgresql)），监听本地端口。如需对外开放，请先加上保护：

1. 在 `.env.local` 中设置足够长的随机 `ACCESS_CODE`（[详情](#可选access_code共享部署)）。没有它时，任何能访问该端口的人都拥有整个课程库，可以编辑甚至删除。
2. 首次启动前，把 `PERSISTENCE_POSTGRES_PASSWORD` 设为只含字母和数字的随机值。
3. 发布到网络地址：

   ```bash
   COGNIFY_AI_PUBLISH_ADDRESS=0.0.0.0 docker compose up -d --build
   ```

<details>
<summary><b>慢速网络构建加速参数</b></summary>

Docker 构建支持两个可选参数：

- `ALPINE_MIRROR` 接收不带 `https://` 的 Alpine 镜像站主机名。
- `NPM_REGISTRY` 接收完整的 npm registry URL。

使用示例：

```bash
ALPINE_MIRROR=mirrors.aliyun.com \
NPM_REGISTRY=https://registry.npmmirror.com \
docker compose up --build
```

</details>

### 服务端持久化（PostgreSQL）

Cognify AI 把课程保存在服务端。课程文档、文件夹、对话历史、学习者会话和生成的媒体保存在 PostgreSQL 中（媒体也可放在 S3），由应用自身在 `/api/persistence` 提供服务。浏览器只保留属于该设备的数据，如设置、播放进度和缓存；**设置 → 清除本地缓存**不会动服务端的任何数据。

- **必须提供 `DATABASE_URL`。** 没有它服务会输出修复方法并以退出码 `1` 退出。Compose 会自动设置；本地开发可用 [`pnpm db:up`](#3-启动数据库) 启动数据库。
- **旧版本保存在浏览器中的课程**会在每个浏览器首次打开升级后的应用时自动导入一次，浏览器中的原始数据保持不变。
- **配置无效时服务不会启动**，会输出一行 `[boot]` 原因，而不是留下一个对每个请求都返回 `500` 的进程。

**课程归谁所有。** 每个请求都会解析为一个所有者，每个所有者有自己的课程库。请选择一种身份模式：

| 模式 | 设置 | 课程库 |
| --- | --- | --- |
| 单用户（Compose 默认） | `OWNER_SINGLE_USER=true` | 所有能访问服务的人共用一个；请用 `ACCESS_CODE` 或回环地址保护 |
| 共享团队 | `PERSISTENCE_SHARED_OWNER_ID=<id>`，并同时设置 `ACCESS_CODE` | 访问码背后的团队共用一个 |
| 匿名（两者都不设置时的默认） | 无 | 每个浏览器 cookie 一个；换一个浏览器看到的是空课程库 |
| 自有账号 | 在 `instrumentation.ts` 中注册所有者认证方法 | 每个登录账号一个 |

请确保在首次启动前配置好身份模式与 `DATABASE_URL`，完整配置变量可参考 `.env.example`。

### 可选：ACCESS_CODE（共享部署）

为部署添加站点级密码保护，在 `.env.local` 中设置：

```env
ACCESS_CODE=your-secret-code
```

请使用足够长的随机值（至少 16 个字符）：它是保护部署的唯一密钥。设置后，访客需要输入密码才能使用，所有 API 路由也会受到保护。未设置时（`.env.example` 的默认），`middleware.ts` 不校验任何凭证，所有路由（包括 API）均可访问。验证结果以签名令牌保存在 HTTP-only cookie 中，有效期 7 天；只有在可信反向代理之后并设置 `TRUST_PROXY_HEADERS=true` 时才会限流。

<a id="lemonade-local-ai"></a>

### 可选：Lemonade（本地 AI 服务商）

Cognify AI 支持将 Lemonade 作为本地 OpenAI 兼容服务商使用，可用于 LLM、图像生成、TTS 和 ASR，不需要 API Key。

本地启动 Lemonade 后，在 Cognify AI 中配置：

```yaml
providers:
  lemonade:
    preset: lemonade
    baseUrl: http://localhost:13305/v1
  lemonade-tts:
    preset: lemonade-tts
    baseUrl: http://localhost:13305/v1
  lemonade-asr:
    preset: lemonade-asr
    baseUrl: http://localhost:13305/v1
  lemonade-image:
    preset: lemonade-image
    baseUrl: http://localhost:13305/v1

slots:
  llm: lemonade:Gemma-4-26B-A4B-it-GGUF
  tts: lemonade-tts
  asr: lemonade-asr
  image: lemonade-image
```

<a id="funasr-local-asr"></a>

### 可选：FunASR（本地语音识别）

Cognify AI 可以通过 FunASR 的 OpenAI 兼容服务完成本地转写。内置 provider 支持 SenseVoiceSmall、Paraformer 和 Fun-ASR-Nano，无需 API Key。

```bash
python -m pip install torch torchaudio
python -m pip install "funasr==1.4.0" fastapi uvicorn python-multipart
# NVIDIA GPU 上运行 Fun-ASR-Nano 时再安装 vLLM
python -m pip install vllm
funasr-server --device cuda --model fun-asr-nano
```

将 Cognify AI 指向该服务：

```yaml
providers:
  funasr:
    preset: funasr-asr
    baseUrl: http://localhost:8000/v1

slots:
  asr: funasr
```

纯 CPU 环境可运行 `funasr-server --device cpu --model sensevoice`。生产部署方式参见 [FunASR 部署指南](https://github.com/modelscope/FunASR#deploy)。

### 可选：MP4 视频导出（渲染服务）

“导出视频”菜单在浏览器内构建一个自包含的 [Hyperframes](https://www.npmjs.com/package/@hyperframes/producer) 项目。要把它变成 MP4 需要 Chromium + FFmpeg（Node 22），因此运行在独立的 `render-service` 容器中，而不在应用内。

它是可选的，通过 `video-export` compose profile 启动：

```bash
docker compose --profile video-export up --build
```

升级时，请在升级应用的同时或之前升级渲染服务：渲染任务绑定到所有者，新旧版本混用时会拒绝请求。

### 可选：MinerU（增强文档解析）

[MinerU](https://github.com/opendatalab/MinerU) 提供更强的表格、公式和 OCR 解析能力。你可以使用 [MinerU 官方 API](https://mineru.net/) 或[自行部署](https://opendatalab.github.io/MinerU/quick_start/docker_deployment/)。

在 `cognify-ai.yml` 中声明它并分配给 `document` 槽位：官方 API 使用 `mineru-cloud`，自行部署的实例使用 `mineru` 并填写其 `baseUrl`。

```yaml
providers:
  mineru:
    preset: mineru-cloud
    apiKey: ${PDF_MINERU_CLOUD_API_KEY}

slots:
  document: mineru
```

### 可选：MiniCPM-OCR（文档解析）

[MiniCPM-OCR](https://github.com/OpenBMB/MiniCPM-OCR) 是 OpenBMB 推出的轻量开源 OCR 模型，支持文字、表格、公式和版面解析。可以使用托管 API（需要 API Key），也可以把 `baseUrl` 指向官方 SDK 提供的 MiniCPM-OCR Web Demo（路由位于 `/api` 下）。

```yaml
providers:
  minicpm-ocr:
    preset: minicpm-ocr
    apiKey: ${PDF_MINICPM_OCR_API_KEY}

slots:
  document: minicpm-ocr
```

### 可选：VoxCPM2（自托管 TTS，支持音色克隆）

[VoxCPM2](https://github.com/OpenBMB/VoxCPM) 是 OpenBMB 开源的 TTS 模型，支持声音克隆。Cognify AI 自带适配器，把 VoxCPM 跑在自己机器上即可对接。

**1. 部署 VoxCPM 后端。** 三种部署形态，背后是同一套 Cognify AI 适配器，在 `cognify-ai.yml` 中用 `options.backend` 选择（见第 2 步）。

| 后端 | 接口 | 适用场景 |
| --- | --- | --- |
| **vLLM-Omni** | `/v1/audio/speech` | OpenAI 兼容的语音接口，适合 GPU 服务器 |
| **Python API** | `/tts/upload` | 官方 VoxCPM Python 运行时（FastAPI） |
| **Nano-vLLM** | `/generate` | 轻量级 Nano-vLLM FastAPI 部署 |

每种后端的具体启动步骤见 [VoxCPM 仓库](https://github.com/OpenBMB/VoxCPM)。

**2. 在 Cognify AI 中配置。** VoxCPM2 运行在你自己的网络中，因此由部署在 `cognify-ai.yml` 中配置（不需要 API Key）；工作区不能在 **设置 → 模型服务** 中添加它：

```yaml
providers:
  voxcpm:
    preset: voxcpm-tts
    baseUrl: http://localhost:8000/v1
    options:
      backend: vllm-omni          # vllm-omni（默认）| python-api | nano-vllm

slots:
  tts: voxcpm
```

音色注册只在 `vllm-omni` 后端可用；`python-api` 和 `nano-vllm` 会随每次请求发送音色提示。

**3. 管理音色。** 把 VoxCPM2 分配给 `tts` 槽位后，打开 **设置 → 模型服务 → 语音合成 → VoxCPM2**（只有 `tts` 解析到 `voxcpm-tts` 服务商时才会出现音色管理）。三种音色模式：

<img src="assets/voxcpm/voxcpm-voice-manager.png" width="85%" alt="VoxCPM2 音色管理：Auto / Prompt / Clone 三种模式" />

- **Auto Voice**（默认）：合成时根据每个智能体的人设动态生成 voice prompt，零配置。
- **Prompt 音色**：用自然语言描述音色，例如 *"温暖的女性教师嗓音，平静而鼓励，中等音调"*。
- **Clone 音色**：上传一段参考音频或在浏览器里录一段。音频保存在当前浏览器（IndexedDB）中，每次合成时发给后端。

---

## ✨ 功能特性

### 深度交互模式（新功能）

**被动听讲？❌  动手探索！✅**

爱因斯坦说过：*"玩耍是最高形式的研究。"*

**标准模式**快速生成课堂内容，而**深度交互模式**更进一步——创建交互式、可探索、动手的学习体验。学生不只是观看知识，而是调整实验、观察模拟、主动探索原理。

#### 五种交互界面

<table>
<tr>
<td width="50%" valign="top">

**🌐 3D 可视化**

三维可视化呈现，让抽象结构更直观。

<img src="assets/interactive_mode/3D_interactive.gif" width="100%"/>

</td>
<td width="50%" valign="top">

**⚙️ 模拟实验**

流程模拟和实验环境，观察动态变化和结果。

<img src="assets/interactive_mode/simulation_interactive.gif" width="100%"/>

</td>
</tr>
<tr>
<td width="50%" valign="top">

**🎮 游戏**

知识小游戏，通过交互挑战加深理解和记忆。

<img src="assets/interactive_mode/game_interactive.gif" width="100%"/>

</td>
<td width="50%" valign="top">

**🧭 思维导图**

结构化知识组织，帮助学习者建立整体概念框架。

<img src="assets/interactive_mode/mindmap_interactive.gif" width="100%"/>

</td>
</tr>
<tr>
<td width="50%" valign="top">

**💻 在线编程**

浏览器内编码和即时运行，边写边学边迭代。

<img src="assets/interactive_mode/code_interactive.gif" width="100%"/>

</td>
<td width="50%" valign="top">

</td>
</tr>
</table>

#### AI 教师引导

AI 教师可以主动操作界面引导学生——高亮关键区域、设置条件、提供提示、在恰当时机引导注意力。

<img src="assets/interactive_mode/teacher_action_interative.gif" width="100%"/>

#### 多设备适配

所有生成的交互界面完全响应式——桌面、平板、手机均可使用。

<table>
<tr>
<td width="50%" align="center">

**桌面**

<img src="assets/interactive_mode/desktop_interactive.png" width="90%"/>

</td>
<td width="50%" align="center" rowspan="2">

**手机**

<img src="assets/interactive_mode/phone_interactive.png" width="45%"/>

</td>
</tr>
<tr>
<td width="50%" align="center">

**iPad**

<img src="assets/interactive_mode/ipad_interactive.png" width="90%"/>

</td>
</tr>
</table>

### 课堂生成

描述你想学习的内容，或附上参考材料。Cognify AI 的两阶段流水线自动完成剩余工作：

| 阶段 | 说明 |
|------|------|
| **大纲生成** | AI 分析你的输入，生成结构化的课堂大纲 |
| **场景生成** | 每个大纲条目生成为丰富的场景——幻灯片、测验、交互模块或 PBL 活动 |

### 课堂组件

<table>
<tr>
<td width="50%" valign="top">

**🎓 幻灯片（Slides）**

AI 老师配合聚光灯和激光笔动作进行语音讲解——如同真实课堂。

<img src="assets/slides.gif" width="100%"/>

</td>
<td width="50%" valign="top">

**🧪 测验（Quiz）**

交互式测验（单选 / 多选 / 简答），支持 AI 实时判分和反馈。

<img src="assets/quiz.gif" width="100%"/>

</td>
</tr>
<tr>
<td width="50%" valign="top">

**🔬 交互式模拟（Interactive）**

基于 HTML 的交互实验，用于可视化、动手学习——物理模拟器、流程图等。

<img src="assets/interactive.gif" width="100%"/>

</td>
<td width="50%" valign="top">

**🏗️ 项目制学习（PBL）**

选择一个角色，与 AI 智能体协作完成结构化项目，包含里程碑和交付物。

<img src="assets/pbl.gif" width="100%"/>

</td>
</tr>
</table>

### 多智能体互动

<table>
<tr>
<td valign="top">

- **课堂讨论** — 智能体主动发起讨论话题，你可以随时加入或被点名互动
- **圆桌辩论** — 多个不同人设的智能体围绕话题展开讨论，配合白板讲解
- **自由问答** — 随时提问，AI 老师通过幻灯片、图表或白板进行解答
- **白板** — AI 智能体在共享白板上实时绘图——逐步推导方程、绘制流程图、直观讲解概念

</td>
<td width="360" valign="top">

<img src="assets/discussion.gif" width="340"/>

</td>
</tr>
</table>

### Agent 工作台集成

Cognify AI 的技能包（`skills/cognify-ai/`）采用标准 `SKILL.md` 格式，可被 OpenClaw、Codex 等各类 Agent 工作台加载，提供从本地启动、配置引导到课堂生成与 `@cognify-ai/*` SDK 二次开发的完整指南。

- **本地部署模式** — 引导检查依赖、配置 `.env.local` 与 `cognify-ai.yml`、启动服务
- **跟踪进度** — 自动轮询异步生成任务，完成后返回课堂链接
- **二次开发** — 基于 `@cognify-ai/*` 工作区 SDK 构建自定义学习体验（详见 `skills/cognify-ai/references/`）

每一步都会先征求用户确认，不会黑盒执行。

<details>
<summary>配置与详情</summary>

| 阶段 | Skill 会做什么 |
| --- | --- |
| **Clone / Init** | 检测现有仓库，并在安装依赖前征求确认 |
| **启动** | 在 `pnpm dev`、`pnpm build && pnpm start`、Docker 之间选择 |
| **Provider Key** | 引导用户在 `.env.local` 和 `cognify-ai.yml` 中配置凭证 |
| **生成** | 提交异步生成任务并轮询进度直到完成 |

可选配置 `~/.openclaw/openclaw.json`：

```jsonc
{
  "skills": {
    "entries": {
      "cognify-ai": {
        "config": {
          "repoDir": "/path/to/cognify-ai",
          "url": "http://localhost:3000"
        }
      }
    }
  }
}
```

</details>

### 导出

| 格式 | 说明 |
| --- | --- |
| **PowerPoint (.pptx)** | 可编辑的幻灯片，包含图片、图表和 LaTeX 公式；互动、测验和 PBL 场景保留为占位页并支持链接打开 |
| **教学资源包** | 上述 PPTX，加上每个互动场景的独立网页 |
| **离线 HTML** | 一个无需联网即可播放整堂课的文件：带字幕的旁白、聚光灯与激光笔、幻灯片视频、测验和互动场景 |
| **课堂 ZIP (`.cognify.zip`)** | 完整课堂归档（课程结构 + 媒体文件），可跨部署备份、迁移或分享 |

导入课堂 ZIP 会先将包内音频、图片、视频及封面保存到服务端资源池，再保存课程，因此其他浏览器无需导入端的本地缓存即可读取这些资源。

**离线 / 内网课堂：** 导出课堂（`.cognify.zip`）或资源包时，Cognify AI 会把互动场景引用的外部资源（KaTeX、Three.js、图片等）内联进导出的 HTML，实现离线环境播放。

### 更多功能

- **语音合成（TTS）** — 多种语音服务商，支持自定义音色
- **语音识别** — 通过麦克风与 AI 老师对话
- **网络搜索** — 智能体在课堂中搜索网络获取最新信息
- **国际化** — 界面支持 11 种语言、12 个区域设置：简体中文、繁体中文、英文、日文、韩文、俄文、阿拉伯文、葡萄牙文（巴西）、西班牙文（墨西哥）、法文、越南文、德文
- **暗色模式** — 深夜学习更护眼

---

## 💡 使用场景

<table>
<tr>
<td width="50%" valign="top">

> *"零基础文科生，30 分钟学会 Python"*

<img src="assets/python.gif" width="100%"/>

</td>
<td width="50%" valign="top">

> *"如何上手阿瓦隆桌游"*

<img src="assets/avalon.gif" width="100%"/>

</td>
</tr>
<tr>
<td width="50%" valign="top">

> *"分析一下智谱和 MiniMax 的股价"*

<img src="assets/zhipu-minimax.gif" width="100%"/>

</td>
<td width="50%" valign="top">

> *"DeepSeek 最新论文解析"*

<img src="assets/deepseek.gif" width="100%"/>

</td>
</tr>
</table>

---

## 🤝 参与贡献

我们欢迎社区的贡献！无论是 Bug 报告、功能建议还是 Pull Request，都非常感谢。

### 项目结构

```
cognify-ai/
├── app/                        # Next.js App Router
│   ├── api/                    #   服务端 API 路由（26 个端点组）
│   │   ├── generate/           #     图片、视频、TTS 与音色注册
│   │   ├── generate-classroom/ #     异步课堂生成提交与轮询
│   │   ├── chat/               #     多智能体讨论（SSE 流式传输）
│   │   ├── pbl/                #     项目制学习端点
│   │   ├── persistence/        #     内嵌持久化服务（Runtime/Document Store HTTP 契约）
│   │   ├── export-video/       #     MP4 视频导出（对接 render-service）
│   │   └── ...                 #     generation-runs, materials, quiz-grade, parse-pdf, transcription 等
│   ├── classroom/[id]/         #   课堂回放页面
│   └── page.tsx                #   首页（生成输入）
│
├── lib/                        # 核心业务逻辑
│   ├── generation/             #   两阶段课堂生成流水线
│   ├── orchestration/          #   智能体注册表、共享摘要器与类型
│   ├── playback/               #   回放状态机（idle → playing → live）
│   ├── action/                 #   动作执行引擎（语音、白板、特效）
│   ├── ai/                     #   LLM 服务商抽象层
│   ├── api/                    #   Stage API 门面（幻灯片/画布/场景操作）
│   ├── store/                  #   Zustand 状态管理
│   ├── types/                  #   集中式 TypeScript 类型定义
│   ├── audio/                  #   TTS & ASR 服务商
│   ├── media/                  #   图片 & 视频生成服务商
│   ├── export/                 #   PPTX & HTML 导出
│   ├── hooks/                  #   React 自定义 Hooks（55+）
│   ├── i18n/                   #   国际化（zh-CN, zh-TW, en-US, ja-JP, ko-KR, ru-RU, ar-SA, pt-BR, es-MX, fr-FR, vi-VN, de-DE）
│   └── ...                     #   prosemirror, storage, pdf, web-search, utils
│
├── components/                 # React UI 组件
│   ├── slide-renderer/         #   基于 Canvas 的幻灯片编辑器和渲染器
│   │   ├── Editor/Canvas/      #     交互式编辑画布
│   │   └── components/element/ #     元素渲染器（文本、图片、形状、表格、图表…）
│   ├── scene-renderers/        #   测验、交互、PBL 场景渲染器
│   ├── generation/             #   课堂生成工具栏和进度
│   ├── chat/                   #   聊天区域和会话管理
│   ├── settings/               #   设置面板（服务商、TTS、ASR、媒体…）
│   ├── whiteboard/             #   基于 SVG 的白板绘图
│   ├── agent/                  #   智能体头像、配置、信息栏
│   ├── ui/                     #   基础 UI 组件（shadcn/ui + Radix）
│   └── ...                     #   audio, roundtable, stage, ai-elements
│
├── packages/                   # 工作区子包
│   ├── @cognify-ai/              #   Cognify AI SDK 系列（已发布至 npm）
│   │   ├── dsl/                #     课程 DSL 定义与资产清单
│   │   ├── generation/         #     两阶段课堂生成流水线
│   │   ├── renderer/           #     课程渲染
│   │   ├── importer/           #     课堂导入
│   │   ├── editor/             #     幻灯片编辑
│   │   └── storage/            #     Runtime/Document/资产存储层（Postgres、S3 等）
│   ├── pptxgenjs/              #   定制化 PowerPoint 生成
│   └── mathml2omml/            #   MathML → Office Math 转换
│
├── render-service/             # MP4 视频导出渲染服务（Chromium + FFmpeg，独立容器）
│
├── skills/                     # OpenClaw / ClawHub skills
│   └── cognify-ai/               #   Cognify AI 引导式 SOP skill
│       ├── SKILL.md            #   轻量路由层 + 确认规则
│       └── references/         #   按需加载的 SOP 分段（生成、部署、二开等）
│
├── configs/                    # 共享常量（形状、字体、快捷键、主题…）
└── public/                     # 静态资源（logo、头像）
```

### 核心架构

- **生成流水线** (`@cognify-ai/generation`) — 两阶段：大纲生成 → 场景内容生成
- **多智能体编排** (`lib/chat/pi/`) — 服务端 Pi 导演循环，通过 `call_agent` 把每轮课堂对话交给各智能体
- **回放引擎** (`lib/playback/`) — 驱动课堂回放和实时互动的状态机
- **动作引擎** (`lib/action/`) — 执行 21 种动作类型（语音、白板绘图/文字/形状/图表、聚光灯、激光笔…）
- **存储层** (`@cognify-ai/storage`) — Runtime/Document/资产存储抽象，附 Postgres 参考实现，HTTP 契约可对接任意外部存储服务

### 参与与开发说明

1. 初始化或拉取仓库代码，安装完整工作区包 `@cognify-ai/*` 与 `pnpm install`
2. 创建功能分支并验证本地测试与构建
3. 提交 [ConstructEd 2026 参赛准备清单](./CONSTRUCTED_2026.md) 中的各项部署与演示步骤

---

## ConstructEd 2026 独立组件：Fraction Lab（`./fraction-lab/`）

除根目录完整的 Next.js 16 多智能体互动课堂外，[fraction-lab/](./fraction-lab/) 目录还包含面向 ConstructEd 2026 评审的零依赖离线分数实验与轻量 Hono 教室组件：

- 离线演示：[fraction-lab/submission/site/index.html](./fraction-lab/submission/site/index.html)
- 参赛文档：[fraction-lab/README.md](./fraction-lab/README.md) · [fraction-lab/submission/DEVPOST.md](./fraction-lab/submission/DEVPOST.md)

