# AI新闻日报

自动抓取AI相关新闻，生成移动端H5日报，并通过邮件定时推送。

## 功能特点

- 12个RSS新闻源（TechCrunch、MIT、OpenAI、Anthropic等）
- 智能去重（URL + 标题相似度）
- 时间+热度双维度排序
- LLM/规则混合摘要生成（无需API Key也可运行）
- 移动端友好H5页面
- SMTP邮件推送
- GitHub Actions定时运行

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env` 并填写配置：

```bash
cp .env.example .env
```

**最小配置（必须）：**

```env
# SMTP邮件配置
SMTP_HOST=smtp.qq.com
SMTP_PORT=587
SMTP_USER=your-email@qq.com
SMTP_PASS=your-authorization-code  # QQ邮箱使用授权码，不是密码
MAIL_FROM_NAME=AI新闻日报
MAIL_TO=745958484@qq.com

# 部署URL（H5页面访问地址）
DEPLOY_URL=https://your-username.github.io/ai-news-daily/
```

**可选配置（提升质量控制精度）：**

```env
# LLM API 配置（可选，用于边界条目的语义判别）
# 如果不配置，将完全使用规则过滤（推荐）
#
# 智谱AI开放平台（推荐）：
LLM_PROVIDER=zhipu
ZHIPU_API_KEY=your-zhipu-api-key
ZHIPU_MODEL=glm-4.7
#
# 或使用 OpenAI（需要额外付费）：
# LLM_PROVIDER=openai
# OPENAI_API_KEY=sk-xxx
# OPENAI_API_BASE=https://api.openai.com/v1
# OPENAI_MODEL=gpt-3.5-turbo

# 抓取配置
TIME_WINDOW_HOURS=48
TOP_N=10
```

#### 获取QQ邮箱授权码

1. 登录QQ邮箱网页版
2. 设置 → 账户 → POP3/IMAP/SMTP/Exchange/CardDAV/CalDAV服务
3. 开启"IMAP/SMTP服务"
4. 生成授权码（16位字符）

### 3. 本地运行（测试模式）

```bash
# 编译
npm run build

# 测试运行（不发送邮件）
npm run test
```

测试模式会：
- 抓取新闻
- 生成 `dist/daily.html`
- 跳过邮件发送

### 4. 本地运行（完整模式）

```bash
# 一键运行（抓取+生成+发邮件）
npm run daily
```

### 5. 查看结果

- H5页面：打开 `dist/daily.html`
- 日志：查看 `logs/daily.log`

## 定时运行

### 方案A：GitHub Actions（推荐）

#### 1. Fork本仓库到你的GitHub账号

#### 2. 配置GitHub Secrets

进入仓库 Settings → Secrets and variables → Actions → New repository secret

添加以下Secrets：

| Secret名称 | 值 | 说明 |
|-----------|---|------|
| `SMTP_HOST` | smtp.qq.com | SMTP服务器 |
| `SMTP_PORT` | 587 | SMTP端口 |
| `SMTP_USER` | your-email@qq.com | 发件邮箱 |
| `SMTP_PASS` | 授权码 | SMTP授权码 |
| `MAIL_FROM_NAME` | AI新闻日报 | 发件人名称 |
| `MAIL_TO` | 745958484@qq.com | 收件邮箱 |
| `DEPLOY_URL` | https://your-username.github.io/ai-news-daily/ | H5页面URL |
| `LLM_PROVIDER` | zhipu（可选） | LLM提供商 |
| `ZHIPU_API_KEY` | your-key（可选） | 智谱AI API Key |
| `ZHIPU_MODEL` | glm-4.7（可选） | 智谱AI模型 |

#### 3. 启用GitHub Actions

- 进入仓库 Actions 标签
- 启用"AI News Daily"工作流
- 每天Asia/Singapore时区09:00自动运行

#### 4. 修改运行时区（可选）

编辑 `.github/workflows/daily.yml`：

```yaml
- cron: '0 1 * * *'  # UTC 01:00 = Singapore 09:00
```

### 方案B：本地定时任务

#### macOS/Linux（crontab）

```bash
# 编辑crontab
crontab -e

# 添加定时任务（每天09:00运行）
0 9 * * * cd /path/to/ai-news-daily && npm run daily >> logs/cron.log 2>&1
```

#### Windows（任务计划程序）

1. 打开"任务计划程序"
2. 创建基本任务
3. 触发器：每天 09:00
4. 操作：启动程序
   - 程序：`npm`
   - 参数：`run daily`
   - 起始于：项目目录路径

## 部署H5页面

### 方案A：GitHub Pages（推荐）

#### 1. 启用GitHub Pages

仓库 Settings → Pages

- Source：Deploy from a branch
- Branch：`gh-pages` `/ (root)`

#### 2. 自动部署

GitHub Actions会自动构建并推送到 `gh-pages` 分支。

首次部署后，等待1-2分钟，访问：

```
https://your-username.github.io/ai-news-daily/daily.html
```

### 方案B：Cloudflare Pages

#### 1. 安装Wrangler CLI

```bash
npm install -g wrangler
```

#### 2. 登录Cloudflare

```bash
wrangler login
```

#### 3. 部署

```bash
wrangler pages deploy dist --project-name=ai-news-daily
```

### 方案C：Vercel

```bash
# 安装Vercel CLI
npm i -g vercel

# 部署
vercel --prod
```

## 交付检查清单

- [x] 无API Key也能跑通（摘要走规则模板）
- [x] 能生成 `dist/daily.html`
- [x] 能成功发出SMTP测试邮件
- [x] 去重有效（URL + 标题相似度）
- [x] Top10排序合理（既新又热）
- [x] GitHub Actions定时任务配置
- [x] 部署脚本支持

## 项目结构

```
ai-news-daily/
├── src/
│   ├── sources.ts       # 12个RSS源配置
│   ├── fetch.ts         # RSS拉取与解析
│   ├── dedupe.ts        # 去重与相似度
│   ├── rank.ts          # 时间+热度排序
│   ├── summarize.ts     # LLM/规则混合摘要
│   ├── render.ts        # H5页面生成
│   ├── email.ts         # SMTP邮件发送
│   ├── main.ts          # 主流程入口
│   └── types.ts         # TypeScript类型定义
├── dist/
│   ├── daily.html       # 当日日报
│   └── 2024-01-18.html  # 历史归档
├── logs/
│   └── daily.log        # 运行日志
├── .github/workflows/
│   └── daily.yml        # GitHub Actions定时任务
├── .env.example         # 环境变量模板
├── package.json
├── tsconfig.json
└── README.md
```

## 新闻源列表

| ID | 名称 | RSS URL |
|----|------|---------|
| techcrunch-ai | TechCrunch AI | techcrunch.com/category/artificial-intelligence/feed/ |
| mit-ai | MIT Technology Review | technologyreview.com/feed/ |
| venturebeat-ai | VentureBeat AI | venturebeat.com/ai/feed/ |
| wired-ai | Wired | wired.com/feed/rss |
| ars-technica | Ars Technica | feeds.arstechnica.com/arstechnica/index |
| the-verge-ai | The Verge AI | theverge.com/rss/ai-artificial-intelligence/index.xml |
| openai-blog | OpenAI Blog | openai.com/blog/rss.xml |
| anthropic-blog | Anthropic Blog | anthropic.com/news/rss |
| deepmind-blog | Google DeepMind | deepmind.google/feed/ |
| meta-ai-blog | Meta AI Blog | ai.meta.com/blog/feed/ |
| microsoft-ai-blog | Microsoft AI Blog | blogs.microsoft.com/ai/feed/ |
| hacker-news | Hacker News | news.ycombinator.com/rss |

## 排序算法

```
score = time_score + hot_score

time_score:
  - 指数衰减，半衰期24小时
  - 最新100分，24小时后50分，48小时后25分
  - 最低保留10分

hot_score:
  - Hacker News出现：+30分
  - 多源报道：每个额外源+10分（最多+40分）
  - 权威源（OpenAI/Anthropic等）：+15分
```

## 故障排查

### RSS源失败

检查日志中的 `✗ 从 xxx 抓取失败`，可能是：
- 网络问题
- RSS源暂时不可用
- 被反爬限制

### SMTP发送失败

检查：
- SMTP授权码是否正确
- 端口是否正确（QQ邮箱用587）
- 防火墙是否阻止SMTP

### GitHub Actions失败

查看：
1. Actions标签下的运行日志
2. Secrets是否配置正确
3. 邮箱是否开启SMTP服务

---

## GitHub Pages 发布指南（新手必读）

### ⭐ 第一次发布（关键步骤）

如果您是第一次使用 GitHub Pages，请严格按以下顺序操作：

### 步骤 1：第一次手动触发工作流
**目的**：让 GitHub 自动创建 gh-pages 分支

1. 进入 GitHub 仓库 → Actions 标签
2. 点击 "AI News Daily" 工作流右侧的 "Run workflow" 按钮
3. 等待工作流运行完成（大约 2-3 分钟）
4. 确认成功（绿色对勾）

**结果**：GitHub 会自动创建 `gh-pages` 分支

---

### 步骤 2：启用 GitHub Pages

1. 进入仓库 → Settings → Pages
2. 选择 **Source: Deploy from a branch**
3. 选择 **Branch**：`gh-pages`
4. **Branch**: `gh-pages`
5. 点击 **Save**

**结果**：页面会自动从 `gh-pages` 分支获取内容

**访问地址**：
```
https://chishanyan-svg.github.io/ai-news-daily/daily.html
```

---

### 步骤 3：配置 Secrets

#### 必填 Secrets

进入仓库 → Settings → Secrets and variables → Actions → New repository secret

| Secret名称 | 值 | 说明 |
|-----------|---|------|
| `GITHUB_TOKEN` | 自动生成 | GitHub Token（用于推送代码） |
| `SMTP_HOST` | smtp.qq.com | SMTP服务器 |
| `SMTP_PORT` | 587 | SMTP端口 |
| `SMTP_USER` | 7459584@qq.com | 发件邮箱 |
| `SMTP_PASS` | *** | 授权码（不是密码，请自行配置） |
| `MAIL_FROM_NAME` | AI新闻日报 | 发件人名称 |
| `MAIL_TO` | 7459584@qq.com | 收件邮箱 |
| `DEPLOY_URL` | https://chishanyan-svg.github.io/ai-news-daily/daily.html | H5页面URL |

---

### 步骤 4：验证发布成功

**检查项**：
- [ ] Actions 运行成功（绿色对勾）
- [ ] 仓库出现 `gh-pages` 分支
- [ ] 可以访问：https://chishanyan-svg.github.io/ai-news-daily/daily.html
- [ ] 邮箱收到日报邮件
- [ ] 邮件中的链接可正常打开

**完成后**：
- 每天 SGT 09:00 自动运行
- 自动推送更新 `gh-pages` 分支

---

### 常见问题

**Q: Pages 显示 no result found？**
- 解决：必须先运行一次 workflow_dispatch
- 确保：已创建 gh-pages 分支，并在 Settings → Pages 中选择 gh-pages

**Q: 如何停止自动运行？**
- 设置 → Actions → 禁用 "AI News Daily"

---

## 编辑配置说明

### 研究与商业双栏定位

本项目采用"研究 + 商业各一半"的编辑定位，Top10 新闻分为：
- 🔬 **研究与模型**：学术论文、模型发布、技术突破、开源项目等
- 💼 **产业与商业**：产品发布、融资、合作、政策落地、产业应用等

### 配置文件

所有编辑配置位于 `config/editorial.json`，包括：

#### 1. Top10 配比设置

```json
{
  "topSplit": {
    "cn": { "research": 5, "business": 5 },
    "intl": { "research": 5, "business": 5, "minResearch": 4 }
  }
}
```

- 中文：研究5条 + 商业5条
- 国际：研究5条 + 商业5条（研究类最少4条）
- 若某类不足，自动降级配比（如 4+6 或 3+7）

#### 2. 关键词配置

**AI关键词（强相关）**：
- 英文：artificial intelligence, machine learning, deep learning, GPT, Claude, LLM...
- 中文：人工智能、大模型、深度学习、AIGC、智能体...

**黑名单关键词**（过滤无关内容）：
- 招聘/课程/广告：hiring, course, sponsored, 招聘, 课程, 广告...
- 无关行业：加密货币, 新能源汽车（除非含AI关键词）, 银行业...

**白名单例外**（AI+X 场景，优先级高于黑名单）：
- AI+金融：银行大模型、智能投顾、风控模型...
- AI+汽车：自动驾驶模型、智驾大模型、端到端驾驶...
- AI+硬件：AI芯片、推理加速、GPU、HBM...

#### 3. 主题分类关键词

**研究类信号**：
- 研究/论文/预印本/arXiv/benchmark/SOTA
- 模型发布/参数/训练/对齐/RLHF/推理/agent/RAG/多模态
- 开源/权重/代码/技术报告/安全评测

**商业类信号**：
- 发布会/上线/合作/订单/客户/落地/商用/价格/订阅
- 融资/财报/营收/并购/估值/监管/政策/产业应用

#### 4. 主题加权

避免某类被压制：
- 研究类：+3分
- 商业类：+2分

### 验收标准

- ✅ 连续运行3次，Top10中与AI无关条目 ≤1（目标=0）
- ✅ Top10配比：研究≈5、商业≈5（允许1条浮动）
- ✅ 无API Key仍可运行；LLM语义判别仅用于边界条目

---

## 许可证

MIT

## 作者

zili
