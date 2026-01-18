/**
 * 新闻地区/语言分类
 */
export type NewsRegion = 'cn' | 'intl';
export type NewsLanguage = 'zh' | 'en';

/**
 * 原始新闻条目（从RSS抓取）
 */
export interface RawNewsItem {
  title: string;
  url: string;
  source: string;
  publishedAt: string; // ISO 8601格式
  rawSummary?: string;
  fetchedAt: Date;
  language: NewsLanguage; // 语言
  region: NewsRegion; // 地区
}

/**
 * 去重后的新闻条目
 */
export interface NewsItem extends RawNewsItem {
  id: string; // 唯一标识
  sources: string[]; // 可能来自多个源
  duplicateCount: number; // 重复出现的次数（用于热度计算）
}

/**
 * 排序后的新闻条目（带评分）
 */
export interface RankedNewsItem extends NewsItem {
  score: number;
  timeScore: number;
  hotScore: number;
}

/**
 * Hacker News条目（用于热度信号）
 */
export interface HNItem {
  id: string;
  title: string;
  url?: string;
  score: number;
  time: number; // Unix timestamp
}

/**
 * 新闻源配置
 */
export interface NewsSource {
  id: string;
  name: string;
  rssUrl: string;
  fallbackUrl?: string; // 备用 RSS URL
  category: 'ai' | 'tech' | 'general';
  language: 'en' | 'zh';
  timeout?: number; // 超时时间（毫秒），默认 30000
  headers?: Record<string, string>; // 自定义请求头
  retryCount?: number; // 重试次数，默认 2
}

/**
 * 摘要配置
 */
export interface SummaryConfig {
  useLLM: boolean;
  apiKey?: string;
  apiBase?: string;
  model?: string;
}

/**
 * 邮件配置
 */
export interface EmailConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  fromName: string;
  to: string;
}

/**
 * 应用配置（从环境变量读取）
 */
export interface AppConfig {
  email: EmailConfig;
  summary: SummaryConfig;
  deployUrl: string;
  timeWindowHours: number;
  topN: number;
}

/**
 * 分区新闻数据
 */
export interface RegionNews {
  topItems: RankedNewsItem[];
  moreItems: RankedNewsItem[];
  totalCount: number;
  sourcesCount: number;
}

/**
 * 生成的日报数据
 */
export interface DailyReport {
  date: string; // YYYY-MM-DD
  generatedAt: Date;
  sourcesCount: number; // 总来源数
  totalItems: number; // 总条目数
  cnNews: RegionNews; // 中文AI要闻
  intlNews: RegionNews; // 国际AI要闻
}

/**
 * 源健康检查结果
 */
export interface SourceHealth {
  sourceId: string;
  ok: boolean;
  httpStatus?: number;
  errorType?: string;
  errorMessage?: string;
  latencyMs: number;
  itemsCount: number;
  usedFallback: boolean;
  timestamp: Date;
}

/**
 * 健康检查摘要
 */
export interface HealthSummary {
  timestamp: Date;
  totalSources: number;
  successCount: number;
  failureCount: number;
  sources: SourceHealth[];
}
