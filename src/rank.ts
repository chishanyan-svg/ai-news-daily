import { readFileSync } from 'fs';
import { join } from 'path';
import type { NewsItem, RankedNewsItem, HNItem, NewsRegion, NewsTopic, TopSplitConfig } from './types';

/**
 * 加载编辑配置
 */
interface EditorialConfig {
  topSplit: {
    default: { research: number; business: number };
    cn: { research: number; business: number };
    intl: { research: number; business: number; minResearch?: number };
  };
  topics: {
    topicBoost: { research: number; business: number };
  };
}

let editorialConfig: EditorialConfig | null = null;

function loadEditorialConfig(): EditorialConfig {
  if (!editorialConfig) {
    try {
      const configPath = join(process.cwd(), 'config', 'editorial.json');
      const configContent = readFileSync(configPath, 'utf-8');
      editorialConfig = JSON.parse(configContent);
    } catch (error) {
      // 使用默认配置
      const defaultConfig: EditorialConfig = {
        topSplit: {
          default: { research: 5, business: 5 },
          cn: { research: 5, business: 5 },
          intl: { research: 5, business: 5, minResearch: 4 },
        },
        topics: {
          topicBoost: { research: 3, business: 2 },
        },
      };
      editorialConfig = defaultConfig;
    }
  }
  return editorialConfig!;
}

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
 * 计算时间分数（新鲜度评分）
 */
function calculateTimeScore(publishedAt: string, now: Date = new Date()): number {
  const pubDate = new Date(publishedAt);
  const ageHours = (now.getTime() - pubDate.getTime()) / (1000 * 60 * 60);

  // 指数衰减：48小时内从100分衰减到10分
  const halfLife = 24;
  const maxScore = 100;

  const score = maxScore * Math.pow(0.5, ageHours / halfLife);

  return Math.max(score, 10);
}

/**
 * 检查是否在Hacker News中出现
 */
function isInHackerNews(item: NewsItem, hnItems: HNItem[]): boolean {
  const itemUrlLower = item.url.toLowerCase();
  const itemTitleLower = item.title.toLowerCase();

  return hnItems.some(hnItem => {
    if (hnItem.url && hnItem.url.toLowerCase() === itemUrlLower) {
      return true;
    }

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

  if (isInHackerNews(item, hnItems)) {
    score += 30;
  }

  if (item.duplicateCount > 0) {
    score += Math.min(item.duplicateCount * 10, 40);
  }

  if (item.sources.some(s => AUTHORITATIVE_SOURCES.includes(s))) {
    score += 15;
  }

  return score;
}

/**
 * 计算最终综合评分（包含主题加权）
 */
function calculateFinalScore(
  relevanceScore: number,
  qualityScore: number,
  timeScore: number,
  hotScore: number,
  topic: NewsTopic
): number {
  const config = loadEditorialConfig();

  // 基础分 = 相关性 + 质量 + 时间 + 热度
  const baseScore = relevanceScore + qualityScore + timeScore + hotScore;

  // 主题加权（避免某类被压制）
  let topicBoost = 0;
  if (topic === 'research') {
    topicBoost = config.topics.topicBoost.research;
  } else if (topic === 'business') {
    topicBoost = config.topics.topicBoost.business;
  }

  return baseScore + topicBoost;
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
    const relevanceScore = (item as any)._relevanceScore || 0;
    const qualityScore = (item as any)._qualityScore || 0;
    const topic = (item as any)._topic || 'business';

    const timeScore = calculateTimeScore(item.publishedAt, now);
    const hotScore = calculateHotScore(item, hnItems);
    const finalScore = calculateFinalScore(
      relevanceScore,
      qualityScore,
      timeScore,
      hotScore,
      topic
    );

    // 保留原始 score（用于兼容）
    const score = timeScore + hotScore;

    ranked.push({
      ...item,
      score,
      timeScore,
      hotScore,
      relevanceScore,
      qualityScore,
      topic,
      researchScore: (item as any)._researchScore || 0,
      businessScore: (item as any)._businessScore || 0,
      finalScore,
    });
  }

  // 按 finalScore 降序排序
  ranked.sort((a, b) => (b.finalScore || 0) - (a.finalScore || 0));

  console.log('评分计算完成，已按分数排序\n');

  return ranked;
}

/**
 * 按主题分组并提取 Top N（研究 + 商业配比）
 */
export function extractTopNewsByTopic(
  ranked: RankedNewsItem[],
  splitConfig: TopSplitConfig
): {
  top: RankedNewsItem[];
  more: RankedNewsItem[];
  topByTopic: { research: number; business: number };
  splitDegraded: boolean;
  splitDegradedReason?: string;
} {
  const { research: targetResearch, business: targetBusiness, minResearch } = splitConfig;

  // 分离研究类和商业类
  const researchItems: RankedNewsItem[] = [];
  const businessItems: RankedNewsItem[] = [];
  const hybridItems: RankedNewsItem[] = [];

  for (const item of ranked) {
    const topic = item.topic || 'business';
    if (topic === 'research') {
      researchItems.push(item);
    } else if (topic === 'business') {
      businessItems.push(item);
    } else {
      hybridItems.push(item);
    }
  }

  // 从 hybrid 中根据分数补充到 research 或 business
  for (const item of hybridItems) {
    const rs = item.researchScore || 0;
    const bs = item.businessScore || 0;
    if (rs > bs) {
      researchItems.push(item);
    } else {
      businessItems.push(item);
    }
  }

  // 提取 Top N
  let selectedResearch: RankedNewsItem[] = [];
  let selectedBusiness: RankedNewsItem[] = [];
  let splitDegraded = false;
  let splitDegradedReason: string | undefined;

  // 尝试满足配比要求
  const actualResearchCount = Math.min(researchItems.length, targetResearch);
  const actualBusinessCount = Math.min(businessItems.length, targetBusiness);

  // 检查是否需要降级
  if (actualResearchCount < targetResearch || actualBusinessCount < targetBusiness) {
    // 有配比不足
    const totalNeeded = targetResearch + targetBusiness;
    const totalAvailable = researchItems.length + businessItems.length;

    if (totalAvailable >= totalNeeded) {
      // 总数足够，但某类不足，需要调整配比
      const shortage = totalNeeded - totalAvailable;

      if (researchItems.length < targetResearch) {
        // 研究类不足
        if (minResearch && researchItems.length < minResearch) {
          // 研究类低于最小要求
          splitDegraded = true;
          splitDegradedReason = `研究类不足：需要${targetResearch}条（最少${minResearch}条），实际${researchItems.length}条`;
          // 调整：研究类全部保留，商业类补齐
          selectedResearch = [...researchItems];
          selectedBusiness = businessItems.slice(0, totalNeeded - researchItems.length);
        } else {
          // 研究类足够达到最小要求
          selectedResearch = researchItems.slice(0, Math.max(minResearch || targetResearch, researchItems.length));
          selectedBusiness = businessItems.slice(0, totalNeeded - selectedResearch.length);
          splitDegraded = true;
          splitDegradedReason = `研究类调整：${selectedResearch.length}条（目标${targetResearch}），商业类${selectedBusiness.length}条（目标${targetBusiness}）`;
        }
      } else {
        // 商业类不足
        selectedBusiness = [...businessItems];
        selectedResearch = researchItems.slice(0, totalNeeded - businessItems.length);
        splitDegraded = true;
        splitDegradedReason = `商业类不足：需要${targetBusiness}条，实际${businessItems.length}条`;
      }
    } else {
      // 总数也不够
      splitDegraded = true;
      splitDegradedReason = `总数不足：需要${totalNeeded}条，实际${totalAvailable}条`;
      selectedResearch = [...researchItems];
      selectedBusiness = [...businessItems];
    }
  } else {
    // 正常情况：满足配比
    selectedResearch = researchItems.slice(0, targetResearch);
    selectedBusiness = businessItems.slice(0, targetBusiness);
  }

  // 合并并按 finalScore 重新排序
  const top = [...selectedResearch, ...selectedBusiness]
    .sort((a, b) => (b.finalScore || 0) - (a.finalScore || 0));

  const more = ranked.filter(item => !top.includes(item));

  console.log(`Top ${targetResearch + targetBusiness} 提取完成:`);
  console.log(`  - 研究类: ${selectedResearch.length}条 (目标${targetResearch})`);
  console.log(`  - 商业类: ${selectedBusiness.length}条 (目标${targetBusiness})`);
  if (splitDegraded) {
    console.log(`  ⚠️ 配比降级: ${splitDegradedReason}`);
  }
  console.log(`  剩余 ${more.length} 条作为"更多"\n`);

  return {
    top,
    more,
    topByTopic: {
      research: selectedResearch.length,
      business: selectedBusiness.length,
    },
    splitDegraded,
    splitDegradedReason,
  };
}

/**
 * 提取 Top N 精选（兼容旧接口，不区分主题）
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
 * 分区排名和提取（新版本：支持主题配比）
 */
export function extractTopNewsByRegion(
  ranked: RankedNewsItem[],
  topN: number
): Map<NewsRegion, {
  top: RankedNewsItem[];
  more: RankedNewsItem[];
  topByTopic: { research: number; business: number };
  splitDegraded: boolean;
  splitDegradedReason?: string;
}> {
  const config = loadEditorialConfig();

  // 按地区分组
  const cnItems = ranked.filter(item => item.region === 'cn');
  const intlItems = ranked.filter(item => item.region === 'intl');

  // 分别提取 Top N（使用主题配比）
  const cnSplit = config.topSplit.cn;
  const intlSplit = config.topSplit.intl;

  const cnResult = extractTopNewsByTopic(cnItems, {
    research: cnSplit.research,
    business: cnSplit.business,
  });

  const intlResult = extractTopNewsByTopic(intlItems, {
    research: intlSplit.research,
    business: intlSplit.business,
    minResearch: intlSplit.minResearch,
  });

  const result = new Map();
  result.set('cn', cnResult);
  result.set('intl', intlResult);

  return result;
}
