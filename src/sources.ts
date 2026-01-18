import type { NewsSource } from './types';

/**
 * 默认请求头（模拟浏览器）
 */
const DEFAULT_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'application/rss+xml, application/xml, text/xml, */*',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8,en-US;q=0.7',
  'Accept-Encoding': 'gzip, deflate, br',
  'Cache-Control': 'no-cache',
};

/**
 * 新闻源配置（v1.1.1）
 * 共21个源：移除了无公开RSS的源，保留核心可用源
 */
export const NEWS_SOURCES: NewsSource[] = [
  // ============ 国际 AI专业媒体 ============
  {
    id: 'techcrunch-ai',
    name: 'TechCrunch AI',
    rssUrl: 'https://techcrunch.com/category/artificial-intelligence/feed/',
    category: 'ai',
    language: 'en',
    headers: DEFAULT_HEADERS,
    timeout: 15000,
  },
  {
    id: 'mit-ai',
    name: 'MIT Technology Review AI',
    rssUrl: 'https://www.technologyreview.com/feed/',
    category: 'ai',
    language: 'en',
    headers: DEFAULT_HEADERS,
    timeout: 15000,
  },
  {
    id: 'venturebeat-ai',
    name: 'VentureBeat AI',
    rssUrl: 'https://venturebeat.com/ai/feed/',
    fallbackUrl: 'https://venturebeat.com/feed/',
    category: 'ai',
    language: 'en',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },
  {
    id: 'wired-ai',
    name: 'Wired',
    rssUrl: 'https://www.wired.com/feed/rss',
    category: 'tech',
    language: 'en',
    headers: DEFAULT_HEADERS,
    timeout: 15000,
  },
  {
    id: 'ars-technica',
    name: 'Ars Technica',
    rssUrl: 'https://feeds.arstechnica.com/arstechnica/index',
    category: 'tech',
    language: 'en',
    headers: DEFAULT_HEADERS,
    timeout: 15000,
  },
  {
    id: 'the-verge-ai',
    name: 'The Verge AI',
    rssUrl: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',
    fallbackUrl: 'https://www.theverge.com/rss/index.xml',
    category: 'ai',
    language: 'en',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },

  // ============ 国际 官方AI博客 ============
  {
    id: 'openai-blog',
    name: 'OpenAI Blog',
    rssUrl: 'https://openai.com/blog/rss.xml',
    category: 'ai',
    language: 'en',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },
  // Anthropic Blog - 无公开RSS，暂时移除
  // {
  //   id: 'anthropic-blog',
  //   name: 'Anthropic Blog',
  //   rssUrl: 'https://www.anthropic.com/news/rss',
  //   fallbackUrl: 'https://www.anthropic.com/index.xml',
  //   category: 'ai',
  //   language: 'en',
  //   headers: DEFAULT_HEADERS,
  //   timeout: 20000,
  // },
  {
    id: 'deepmind-blog',
    name: 'Google DeepMind',
    rssUrl: 'https://deepmind.google/feed/',
    fallbackUrl: 'https://blog.google/technology/ai/rss/',
    category: 'ai',
    language: 'en',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },
  // Meta AI Blog - 无公开RSS，暂时移除
  // {
  //   id: 'meta-ai-blog',
  //   name: 'Meta AI Blog',
  //   rssUrl: 'https://ai.meta.com/blog/feed/',
  //   fallbackUrl: 'https://about.fb.com/news/section/artificial-intelligence/rss/',
  //   category: 'ai',
  //   language: 'en',
  //   headers: DEFAULT_HEADERS,
  //   timeout: 20000,
  // },
  {
    id: 'microsoft-ai-blog',
    name: 'Microsoft AI Blog',
    rssUrl: 'https://blogs.microsoft.com/ai/feed/',
    category: 'ai',
    language: 'en',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },

  // ============ 中国 科技媒体 ============
  {
    id: '36kr-ai',
    name: '36氪',
    rssUrl: 'https://36kr.com/feed',
    category: 'ai',
    language: 'zh',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },
  {
    id: 'qbitai',
    name: '量子位',
    rssUrl: 'https://www.qbitai.com/feed',
    category: 'ai',
    language: 'zh',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },
  {
    id: 'jiqizhixin',
    name: '机器之心',
    rssUrl: 'https://www.jiqizhixin.com/rss',
    fallbackUrl: 'https://www.jiqizhixin.com/feed',
    category: 'ai',
    language: 'zh',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },
  {
    id: 'tmtpost-ai',
    name: '钛媒体',
    rssUrl: 'https://www.tmtpost.com/rss',
    category: 'tech',
    language: 'zh',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },
  {
    id: 'infoq-cn',
    name: 'InfoQ 中文站',
    rssUrl: 'https://www.infoq.cn/feed',
    fallbackUrl: 'https://www.infoq.cn/rss',
    category: 'ai',
    language: 'zh',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },
  {
    id: 'leiphone',
    name: '雷锋网',
    rssUrl: 'https://www.leiphone.com/feed',
    fallbackUrl: 'https://www.leiphone.com/rss',
    category: 'ai',
    language: 'zh',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },
  {
    id: 'zhidx',
    name: '智东西',
    rssUrl: 'https://www.zhidx.com/rss',
    category: 'ai',
    language: 'zh',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },
  {
    id: 'huxiu-ai',
    name: '虎嗅',
    rssUrl: 'https://www.huxiu.com/rss/0.xml',
    fallbackUrl: 'https://www.huxiu.com/rss',
    category: 'tech',
    language: 'zh',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },

  // ============ 中国 官方/企业技术博客 ============
  {
    id: 'baidu-ai',
    name: '百度AI',
    rssUrl: 'https://ai.baidu.com/rss',
    fallbackUrl: 'https://ai.baidu.com/feed',
    category: 'ai',
    language: 'zh',
    headers: DEFAULT_HEADERS,
    timeout: 60000, // 增加到60秒
    retryCount: 2,
  },
  // 阿里云AI - 404 NOT_FOUND，需要验证真实RSS地址
  // {
  //   id: 'aliyun-ai',
  //   name: '阿里云AI',
  //   rssUrl: 'https://developer.aliyun.com/rss/',
  //   category: 'ai',
  //   language: 'zh',
  //   headers: {
  //     ...DEFAULT_HEADERS,
  //     'Referer': 'https://developer.aliyun.com/',
  //   },
  //   timeout: 20000,
  // },
  {
    id: 'tencent-ai-lab',
    name: '腾讯AI Lab',
    rssUrl: 'https://ai.tencent.com/rss',
    fallbackUrl: 'https://ai.tencent.com/feed',
    category: 'ai',
    language: 'zh',
    headers: DEFAULT_HEADERS,
    timeout: 20000,
  },
  // 华为诺亚方舟实验室 - 无公开RSS，暂时移除
  // {
  //   id: 'huawei-noah',
  //   name: '华为诺亚方舟实验室',
  //   rssUrl: 'https://www.huawei.com/cn/rss/labs/noah-lab',
  //   fallbackUrl: 'https://www.huawei.com/en/news/rss',
  //   category: 'ai',
  //   language: 'zh',
  //   headers: DEFAULT_HEADERS,
  //   timeout: 20000,
  // },
  // 中国信通院 - 返回 HTTP 412，暂时移除
  // {
  //   id: 'caict-ai',
  //   name: '中国信通院',
  //   rssUrl: 'https://www.caict.ac.cn/rss.xml',
  //   fallbackUrl: 'https://www.caict.ac.cn/rss',
  //   category: 'tech',
  //   language: 'zh',
  //   headers: DEFAULT_HEADERS,
  //   timeout: 20000,
  // },

  // ============ 热度信号源 ============
  {
    id: 'hacker-news',
    name: 'Hacker News',
    rssUrl: 'https://news.ycombinator.com/rss',
    category: 'general',
    language: 'en',
    headers: DEFAULT_HEADERS,
    timeout: 15000,
  },
];

/**
 * Hacker News API配置（用于热度评分）
 */
export const HN_API_BASE = 'https://hacker-news.firebaseio.com/v0';

/**
 * AI相关关键词白名单（用于过滤非AI专用源）
 */
export const AI_KEYWORDS_WHITELIST = [
  // 英文关键词
  'ai',
  'artificial intelligence',
  'machine learning',
  'deep learning',
  'llm',
  'gpt',
  'chatgpt',
  'model',
  'agent',
  'neural network',
  'transformer',
  'diffusion',
  'nlp',
  'computer vision',
  'generative',
  'openai',
  'anthropic',
  'claude',
  'gemini',
  'copilot',
  // 中文关键词
  '人工智能',
  'ai',
  '大模型',
  'llm',
  'aigc',
  '智能体',
  '算法',
  '机器学习',
  '深度学习',
  '神经网络',
  '自然语言处理',
  'nlp',
  '计算机视觉',
  '生成式',
  'transformer',
  '文心一言',
  '通义千问',
  '混元',
  '智谱',
  '月之暗面',
  'kimi',
  'gpt',
  'chatgpt',
  'claude',
  'gemini',
  'copilot',
  'openai',
  'anthropic',
  '百度',
  '阿里',
  '腾讯',
  '华为',
];

/**
 * 黑名单关键词（过滤掉明显非AI的内容）
 */
export const KEYWORDS_BLACKLIST = [
  // 英文
  'crypto',
  'bitcoin',
  'nft',
  'blockchain',
  'stock',
  'market',
  'gaming',
  'esports',
  // 中文
  '加密货币',
  '比特币',
  '虚拟货币',
  '区块链',
  '股市',
  '股票',
  '游戏',
  '电竞',
  '融资',
  '上市',
  '财报',
];

/**
 * 判断标题是否AI相关
 */
export function isAIRelated(title: string): boolean {
  const lowerTitle = title.toLowerCase();

  // 检查黑名单
  for (const keyword of KEYWORDS_BLACKLIST) {
    if (lowerTitle.includes(keyword.toLowerCase())) {
      return false;
    }
  }

  // 检查白名单
  for (const keyword of AI_KEYWORDS_WHITELIST) {
    if (lowerTitle.includes(keyword.toLowerCase())) {
      return true;
    }
  }

  return false;
}
