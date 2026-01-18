import type { NewsItem, RankedNewsItem, HNItem, NewsRegion } from './types';

/**
 * 权威源列表（用于热度加分）
 */
const AUTHORITATIVE_SOURCES = [
  // 国际权威源
  'OpenAI Blog',
  'Anthropic Blog',
  'Google DeepMind',
  'Meta AI Blog',
  'Microsoft AI Blog',
  // 中国权威源
  '百度AI',
  '阿里云AI',
  '腾讯AI Lab',
  '华为诺亚方舟实验室',
  '中国信通院',
];

/**
 * 计算时间分数
 * 越新的新闻分数越高，使用指数衰减
 */
function calculateTimeScore(publishedAt: string, now: Date = new Date()): number {
  const pubDate = new Date(publishedAt);
  const ageHours = (now.getTime() - pubDate.getTime()) / (1000 * 60 * 60);

  // 指数衰减：48小时内从100分衰减到10分
  const halfLife = 24; // 半衰期24小时
  const maxScore = 100;

  const score = maxScore * Math.pow(0.5, ageHours / halfLife);

  return Math.max(score, 10); // 最低保留10分
}

/**
 * 检查是否在Hacker News中出现
 */
function isInHackerNews(item: NewsItem, hnItems: HNItem[]): boolean {
  const itemUrlLower = item.url.toLowerCase();
  const itemTitleLower = item.title.toLowerCase();

  return hnItems.some(hnItem => {
    // URL匹配
    if (hnItem.url && hnItem.url.toLowerCase() === itemUrlLower) {
      return true;
    }

    // 标题高相似度匹配
    const similarity = calculateTitleSimilarity(itemTitleLower, hnItem.title.toLowerCase());
    return similarity > 0.8;
  });
}

/**
 * 计算标题相似度（简化版）
 */
function calculateTitleSimilarity(title1: string, title2: string): number {
  const words1 = new Set(title1.split(/\s+/));
  const words2 = new Set(title2.split(/\s+/));

  const intersection = new Set([...words1].filter(w => words2.has(w)));
  const union = new Set([...words1, ...words2]);

  return union.size === 0 ? 0 : intersection.size / union.size;
}

/**
 * 计算热度分数
 */
function calculateHotScore(item: NewsItem, hnItems: HNItem[]): number {
  let score = 0;

  // 1. Hacker News出现加分（+30分）
  if (isInHackerNews(item, hnItems)) {
    score += 30;
  }

  // 2. 多源报道加分（每个额外源+10分，最多+40分）
  if (item.duplicateCount > 0) {
    score += Math.min(item.duplicateCount * 10, 40);
  }

  // 3. 权威源加分（+15分）
  if (item.sources.some(s => AUTHORITATIVE_SOURCES.includes(s))) {
    score += 15;
  }

  return score;
}

/**
 * 对新闻进行排序并评分
 */
export function rankNews(
  items: NewsItem[],
  hnItems: HNItem[]
): RankedNewsItem[] {
  console.log('开始计算新闻评分...\n');

  const now = new Date();
  const ranked: RankedNewsItem[] = [];

  for (const item of items) {
    const timeScore = calculateTimeScore(item.publishedAt, now);
    const hotScore = calculateHotScore(item, hnItems);
    const score = timeScore + hotScore;

    ranked.push({
      ...item,
      score,
      timeScore,
      hotScore,
    });
  }

  // 按总分降序排序
  ranked.sort((a, b) => b.score - a.score);

  console.log('评分计算完成，已按分数排序\n');

  return ranked;
}

/**
 * 提取Top N精选
 */
export function extractTopNews(
  ranked: RankedNewsItem[],
  topN: number
): { top: RankedNewsItem[], more: RankedNewsItem[] } {
  const top = ranked.slice(0, topN);
  const more = ranked.slice(topN);

  console.log(`Top ${topN} 精选新闻已提取，剩余 ${more.length} 条作为"更多"\n`);

  return { top, more };
}

/**
 * 按地区分组新闻
 */
export function groupByRegion(
  items: NewsItem[]
): Map<NewsRegion, NewsItem[]> {
  const grouped = new Map<NewsRegion, NewsItem[]>();
  grouped.set('cn', []);
  grouped.set('intl', []);

  for (const item of items) {
    const region = item.region;
    const group = grouped.get(region);
    if (group) {
      group.push(item);
    }
  }

  console.log(`按地区分组: 中文 ${grouped.get('cn')?.length || 0} 条, 国际 ${grouped.get('intl')?.length || 0} 条\n`);

  return grouped;
}

/**
 * 分区排名和提取
 */
export function extractTopNewsByRegion(
  ranked: RankedNewsItem[],
  topN: number
): Map<NewsRegion, { top: RankedNewsItem[], more: RankedNewsItem[] }> {
  // 按地区分组
  const cnItems = ranked.filter(item => item.region === 'cn');
  const intlItems = ranked.filter(item => item.region === 'intl');

  // 分别提取Top N
  const cnResult = extractTopNews(cnItems, topN);
  const intlResult = extractTopNews(intlItems, topN);

  const result = new Map();
  result.set('cn', cnResult);
  result.set('intl', intlResult);

  return result;
}
