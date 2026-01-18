# AI新闻日报 - 中文源更新说明

## 更新时间
2026-01-18

## 更新内容

### 1. 新增15个中文新闻源

#### 中国科技媒体（8个）
- **36氪** - https://36kr.com/feed
- **量子位** - https://www.qbitai.com/feed
- **机器之心** - https://www.jiqizhixin.com/rss
- **钛媒体** - https://www.tmtpost.com/rss
- **InfoQ 中文站** - https://www.infoq.cn/feed
- **雷锋网** - https://www.leiphone.com/feed
- **智东西** - https://www.zhidx.com/rss
- **虎嗅** - https://www.huxiu.com/rss/0.xml

#### 中国官方/企业技术博客（5个）
- **百度AI** - https://ai.baidu.com/rss
- **阿里云AI** - https://developer.aliyun.com/rss/
- **腾讯AI Lab** - https://ai.tencent.com/rss
- **华为诺亚方舟实验室** - https://www.huawei.com/cn/rss/labs/noah-lab
- **中国信通院** - https://www.caict.ac.cn/rss.xml

### 2. 更新关键词过滤

#### 中文AI关键词白名单
- 人工智能、大模型、LLM、AIGC、智能体、算法
- 机器学习、深度学习、神经网络
- 自然语言处理、NLP、计算机视觉
- 生成式、Transformer
- 文心一言、通义千问、混元、智谱、月之暗面、Kimi
- GPT、ChatGPT、Claude、Gemini、Copilot
- 百度、阿里、腾讯、华为

#### 黑名单更新
- 加密货币、比特币、虚拟货币、区块链
- 股市、股票、游戏、电竞、融资、上市、财报

### 3. 分区展示功能

#### H5页面结构
```
今日概览（统计信息）
├── 🇨🇳 中文AI要闻 Top10
│   ├── 精选卡片（可展开查看更多）
│   └── 更多新闻（折叠）
└── 🌍 国际AI要闻 Top10
    ├── 精选卡片（可展开查看更多）
    └── 更多新闻（折叠）
```

#### 邮件内容
- 【🇨🇳 中文AI要闻】Top10列表
- 【🌍 国际AI要闻】Top10列表
- 每条包含：标题 + 一句话中文摘要 + 来源 + 时间 + 链接

### 4. 技术实现

#### 数据类型更新
- 新增 `NewsRegion` 类型：`'cn' | 'intl'`
- 新增 `NewsLanguage` 类型：`'zh' | 'en'`
- 更新 `DailyReport` 支持分区数据

#### 排名算法
- 中文新闻和国际新闻分别计算评分
- 每个分区独立排名TopN
- 权威源列表扩展（增加中国权威源）

#### 过滤规则
- 中文源必须通过AI关键词过滤
- 英文源保持原有过滤逻辑
- 黑名单关键词中英文双语

### 5. 统计信息

- 总新闻源：28个
  - 国际源：12个
  - 中文源：15个
  - 热度信号源：1个
- 支持语言：中文、英文
- 支持地区：中国、国际

## 运行测试

```bash
cd /Users/chizili/Desktop/ai-news-daily

# 编译
npm run build

# 测试运行
npm run test
```

## 注意事项

1. **RSS源可用性**：部分中文RSS可能需要验证实际可用性
2. **网络访问**：确保能访问国内外RSS源
3. **编码问题**：中文RSS需确保UTF-8编码正确处理
4. **过滤精度**：中文关键词过滤可能需要持续优化

## 后续优化建议

1. 根据实际运行情况调整RSS源
2. 优化中文新闻摘要生成质量
3. 考虑添加更多中国科技媒体（如：极客公园、新智元等）
4. 优化中文关键词匹配算法
