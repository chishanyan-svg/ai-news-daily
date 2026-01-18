# 快速开始指南

## 1. 一键配置（推荐）

```bash
cd ai-news-daily
./setup.sh
```

按提示输入配置信息，自动完成环境设置。

## 2. 手动配置

### 2.1 复制环境变量文件

```bash
cp .env.example .env
```

### 2.2 编辑 .env 文件

```env
# 必填项
SMTP_HOST=smtp.qq.com
SMTP_PORT=587
SMTP_USER=your-email@qq.com
SMTP_PASS=your-authorization-code
MAIL_FROM_NAME=AI新闻日报
MAIL_TO=745958484@qq.com
DEPLOY_URL=https://your-username.github.io/ai-news-daily/

# 可选项（提升摘要质量）
OPENAI_API_KEY=sk-xxx
OPENAI_API_BASE=https://api.openai.com/v1
OPENAI_MODEL=gpt-3.5-turbo
```

## 3. 安装依赖并编译

```bash
npm install
npm run build
```

## 4. 测试运行

```bash
npm run test
```

测试模式会：
- 抓取新闻
- 生成 `dist/daily.html`
- 不发送邮件

## 5. 完整运行

```bash
npm run daily
```

完整模式会：
- 抓取新闻
- 生成HTML
- 发送邮件到配置的收件箱

## 6. 部署到GitHub Pages

### 6.1 推送代码到GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/your-username/ai-news-daily.git
git push -u origin main
```

### 6.2 配置GitHub Secrets

在GitHub仓库中配置以下Secrets：

- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `MAIL_FROM_NAME`
- `MAIL_TO`
- `DEPLOY_URL`
- `OPENAI_API_KEY`（可选）

### 6.3 启用GitHub Pages

仓库 Settings → Pages

- Source: Deploy from a branch
- Branch: `gh-pages` `/ (root)`

### 6.4 手动触发工作流

进入 Actions → AI News Daily → Run workflow

## 常见问题

### Q: 如何获取QQ邮箱授权码？

1. 登录QQ邮箱网页版
2. 设置 → 账户
3. 开启"IMAP/SMTP服务"
4. 生成授权码

### Q: 测试模式下没有收到邮件？

这是正常的。测试模式只生成HTML，不发送邮件。

使用 `npm run daily` 完整运行才会发送邮件。

### Q: GitHub Actions失败？

检查：
1. Secrets是否配置正确
2. 邮箱是否开启SMTP服务
3. 查看Actions运行日志

### Q: 想修改定时运行时间？

编辑 `.github/workflows/daily.yml`：

```yaml
schedule:
  - cron: '0 1 * * *'  # UTC时间，可修改
```

## 项目文件说明

```
ai-news-daily/
├── src/                    # 源代码
│   ├── main.ts            # 主入口
│   ├── fetch.ts           # RSS抓取
│   ├── dedupe.ts          # 去重
│   ├── rank.ts            # 排序
│   ├── summarize.ts       # 摘要生成
│   ├── render.ts          # HTML渲染
│   ├── email.ts           # 邮件发送
│   ├── sources.ts         # 新闻源配置
│   └── types.ts           # 类型定义
├── dist/                   # 输出目录
│   └── daily.html         # H5日报
├── logs/                   # 日志目录
│   └── daily.log          # 运行日志
├── .env.example           # 环境变量模板
├── setup.sh               # 快速设置脚本
├── deploy.sh              # 部署脚本
└── README.md              # 详细文档
```

## 下一步

- 查看 [README.md](README.md) 了解更多详情
- 查看 `.github/workflows/daily.yml` 了解GitHub Actions配置
- 修改 `src/sources.ts` 添加更多新闻源
