import { readFileSync } from 'fs';
import { join } from 'path';
import type { NewsItem, NewsSource, SummaryConfig, NewsTopic } from './types';
import { classifyWithZhipu, getLLMStats as getZhipuLLMStats } from './llm/providers/zhipu';

/**
 * 加载编辑配置
 */
interface EditorialConfig {
  keywords: {
    strongAiKeywords: string[];
    weakAiKeywords: string[];
    blacklistKeywords: string[];
    allowlistExceptions: {
      aiPlusFinance: string[];
      aiPlusAuto: string[];
      aiPlusHardware: string[];
    };
  };
  topics: {
    researchSignals: { keywords: string[]; weight: number };
    businessSignals: { keywords: string[]; weight: number };
    topicBoost: { research: number; business: number };
  };
  aiEntities: string[];
  quality: {
    generalTechSourceMinScore: number;
    minStrongHitsForGeneralSource: number;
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
      console.warn('无法加载配置文件，使用默认配置');
      // 使用默认配置
      const defaultConfig: EditorialConfig = {
        keywords: {
          strongAiKeywords: [],
          weakAiKeywords: [],
          blacklistKeywords: [],
          allowlistExceptions: {
            aiPlusFinance: [],
            aiPlusAuto: [],
            aiPlusHardware: [],
          },
        },
        topics: {
          researchSignals: { keywords: [], weight: 1 },
          businessSignals: { keywords: [], weight: 1 },
          topicBoost: { research: 3, business: 2 },
        },
        aiEntities: [],
        quality: {
          generalTechSourceMinScore: 20,
          minStrongHitsForGeneralSource: 1,
        },
      };
      editorialConfig = defaultConfig;
    }
  }
  return editorialConfig!;
}

/**
 * 过滤原因
 */
export type FilterReason =
  | 'no-ai-keywords'           // 无AI关键词
  | 'blacklist-keyword'        // 命中黑名单关键词
  | 'low-quality'              // 低质量内容（广告/招聘等）
  | 'short-description'        // 描述过短
  | 'ai-love-confusion'        // AI=爱/艾 误判
  | 'llm-rejection'            // LLM判定非AI
  | 'llm-low-confidence'       // LLM置信度不足
  | 'kept';                    // 保留

/**
 * 质量检查结果
 */
export interface QualityCheckResult {
  pass: boolean;
  relevanceScore: number;      // 相关性评分 0-100
  qualityScore: number;        // 质量评分 0-100
  filterReason: FilterReason;
  topic: NewsTopic;            // 主题分类
  researchScore: number;       // 研究类信号评分
  businessScore: number;       // 商业类信号评分
  llmResult?: {
    isAI: boolean;
    confidence: number;
    reason: string;
    topics: string[];
  };
}

/**
 * 过滤统计
 */
export interface FilterStats {
  totalFetched: number;
  totalKept: number;
  totalFiltered: number;
  byReason: Record<FilterReason, number>;
  keptByTopic: {
    research: number;
    business: number;
    hybrid: number;
  };
}

/**
 * 检查文本是否命中关键词
 */
function containsAnyKeyword(text: string, keywords: string[]): boolean {
  const lowerText = text.toLowerCase();
  return keywords.some(keyword => lowerText.includes(keyword.toLowerCase()));
}

/**
 * 计算关键词命中数量
 */
function countKeywordHits(text: string, keywords: string[]): number {
  const lowerText = text.toLowerCase();
  return keywords.filter(keyword => lowerText.includes(keyword.toLowerCase())).length;
}

/**
 * 检查是否命中白名单例外（AI+X 场景）
 */
function checkAllowlistExceptions(text: string, config: EditorialConfig): boolean {
  const exceptions = [
    ...config.keywords.allowlistExceptions.aiPlusFinance,
    ...config.keywords.allowlistExceptions.aiPlusAuto,
    ...config.keywords.allowlistExceptions.aiPlusHardware,
  ];

  return containsAnyKeyword(text, exceptions);
}

/**
 * 主题分类：判断新闻属于研究类还是商业类
 */
function classifyTopic(title: string, rawSummary: string, config: EditorialConfig): {
  topic: NewsTopic;
  researchScore: number;
  businessScore: number;
} {
  const fullText = `${title} ${rawSummary || ''}`.toLowerCase();

  const researchKeywords = config.topics.researchSignals.keywords;
  const businessKeywords = config.topics.businessSignals.keywords;

  const researchHits = countKeywordHits(fullText, researchKeywords);
  const businessHits = countKeywordHits(fullText, businessKeywords);

  const researchScore = researchHits * config.topics.researchSignals.weight;
  const businessScore = businessHits * config.topics.businessSignals.weight;

  // 判定逻辑
  if (researchScore === 0 && businessScore === 0) {
    // 无明确信号，默认为 business（因为商业内容更常见）
    return { topic: 'business', researchScore, businessScore };
  }

  if (researchScore > businessScore * 1.5) {
    return { topic: 'research', researchScore, businessScore };
  }

  if (businessScore > researchScore * 1.5) {
    return { topic: 'business', researchScore, businessScore };
  }

  // 两者接近，标记为 hybrid
  return { topic: 'hybrid', researchScore, businessScore };
}

/**
 * 第一段：硬规则过滤（包含白名单兜底）
 */
function hardRuleFilter(
  item: NewsItem,
  sourceCategory: string,
  config: EditorialConfig,
  strictness: 'high' | 'normal' = 'normal'
): QualityCheckResult {
  const { title, rawSummary = '' } = item;
  const fullText = `${title} ${rawSummary}`.toLowerCase();

  // 0. 白名单兜底检查（优先级最高）
  const hasAllowlistException = checkAllowlistExceptions(fullText, config);

  // 1. 检查黑名单（除非命中白名单例外）
  if (!hasAllowlistException) {
    for (const keyword of config.keywords.blacklistKeywords) {
      if (fullText.includes(keyword.toLowerCase())) {
        return {
          pass: false,
          relevanceScore: 0,
          qualityScore: 0,
          filterReason: 'blacklist-keyword',
          topic: 'business',
          researchScore: 0,
          businessScore: 0,
        };
      }
    }
  }

  // 2. 检查"AI=爱/艾"误判
  if ((fullText.includes('爱') || fullText.includes('艾')) &&
      !containsAnyKeyword(fullText, config.keywords.strongAiKeywords)) {
    return {
      pass: false,
      relevanceScore: 0,
      qualityScore: 0,
      filterReason: 'ai-love-confusion',
      topic: 'business',
      researchScore: 0,
      businessScore: 0,
    };
  }

  // 3. 检查AI关键词
  const strongHits = countKeywordHits(fullText, config.keywords.strongAiKeywords);
  const weakHits = countKeywordHits(fullText, config.keywords.weakAiKeywords);

  // 对于综合科技源（strictness=high）或疑似综合源，必须命中强AI关键词
  const isGeneralTechSource = sourceCategory === 'tech' ||
                              ['36kr-ai', 'huxiu-ai', 'tmtpost-ai'].includes(item.source);

  const minStrongHits = (strictness === 'high' || isGeneralTechSource) ? 1 : 0;
  const minTotalHits = (strictness === 'high' || isGeneralTechSource) ? 1 : 1;

  const hasStrongKeyword = strongHits >= minStrongHits;
  const hasEnoughKeywords = (strongHits + weakHits) >= minTotalHits;

  // 特殊规则：对于综合科技源，只有强关键词才算
  // 此外，即使有强关键词，如果相关性评分过低也要过滤
  if (isGeneralTechSource) {
    if (strongHits === 0) {
      return {
        pass: false,
        relevanceScore: 0,
        qualityScore: 0,
        filterReason: 'no-ai-keywords',
        topic: 'business',
        researchScore: 0,
        businessScore: 0,
      };
    }
    // 对于综合科技源，要求至少有1个强关键词且总分>=20分
    const preliminaryScore = strongHits * 20 + weakHits * 5;
    if (preliminaryScore < config.quality.generalTechSourceMinScore) {
      return {
        pass: false,
        relevanceScore: 0,
        qualityScore: 0,
        filterReason: 'no-ai-keywords',
        topic: 'business',
        researchScore: 0,
        businessScore: 0,
      };
    }
  }

  if (!hasStrongKeyword && !hasEnoughKeywords) {
    return {
      pass: false,
      relevanceScore: 0,
      qualityScore: 0,
      filterReason: 'no-ai-keywords',
      topic: 'business',
      researchScore: 0,
      businessScore: 0,
    };
  }

  // 4. 计算相关性评分（0-100）
  let relevanceScore = Math.min(100, strongHits * 20 + weakHits * 5);

  // 5. 计算质量评分（0-100）
  let qualityScore = 50;

  // AI实体加分
  const entityHits = countKeywordHits(fullText, config.aiEntities);
  qualityScore += entityHits * 10;

  // 描述长度惩罚/加分
  if (rawSummary && rawSummary.length < 40) {
    qualityScore -= 20;
  } else if (rawSummary && rawSummary.length >= 100) {
    qualityScore += 10;
  }

  // 来源类别加分
  if (sourceCategory === 'ai') {
    qualityScore += 15;
  }

  qualityScore = Math.max(0, Math.min(100, qualityScore));

  // 6. 主题分类
  const { topic, researchScore, businessScore } = classifyTopic(title, rawSummary, config);

  return {
    pass: true,
    relevanceScore,
    qualityScore,
    filterReason: 'kept',
    topic,
    researchScore,
    businessScore,
  };
}

/**
 * 第二段：可选的LLM语义判别（使用智谱AI）
 */
async function llmSemanticFilter(
  item: NewsItem,
  config: SummaryConfig,
  hardRuleResult: QualityCheckResult
): Promise<QualityCheckResult> {
  // 如果没有配置LLM，直接返回硬规则结果
  if (!config.useLLM) {
    return hardRuleResult;
  }

  // 如果硬规则已经明确拒绝或明确高相关，跳过LLM判断
  if (!hardRuleResult.pass || hardRuleResult.relevanceScore >= 80) {
    return hardRuleResult;
  }

  // 对边界情况（relevanceScore 40-79）调用LLM判断
  const llmCall = await classifyWithZhipu(item.title, item.rawSummary || '');

  if (!llmCall.success) {
    // LLM调用失败，回退到硬规则结果
    // 特殊处理：如果是JSON解析失败，记录但不影响整体流程
    if (llmCall.error === 'LLM_JSON_PARSE_FAIL') {
      console.warn(`⚠️ LLM返回JSON解析失败，回退到规则判别：${item.title}`);
    }
    return hardRuleResult;
  }

  const llmResult = llmCall.result!;

  if (llmResult.confidence < 0.6 || !llmResult.isAI) {
    return {
      ...hardRuleResult,
      pass: false,
      relevanceScore: 0,
      qualityScore: 0,
      filterReason: 'llm-rejection',
      llmResult,
    };
  }

  if (llmResult.confidence < 0.75) {
    return {
      ...hardRuleResult,
      pass: true,
      relevanceScore: 40,
      filterReason: 'llm-low-confidence',
      llmResult,
    };
  }

  return {
    ...hardRuleResult,
    relevanceScore: Math.max(hardRuleResult.relevanceScore, llmResult.confidence * 100),
    filterReason: 'kept',
    llmResult,
  };
}

/**
 * 对新闻列表进行质量过滤和主题分类
 */
export async function filterNewsByQuality(
  items: NewsItem[],
  sources: Map<string, NewsSource>,
  summaryConfig: SummaryConfig
): Promise<{
  filtered: NewsItem[];
  stats: FilterStats;
}> {
  const config = loadEditorialConfig();

  const stats: FilterStats = {
    totalFetched: items.length,
    totalKept: 0,
    totalFiltered: 0,
    byReason: {
      'no-ai-keywords': 0,
      'blacklist-keyword': 0,
      'low-quality': 0,
      'short-description': 0,
      'ai-love-confusion': 0,
      'llm-rejection': 0,
      'llm-low-confidence': 0,
      'kept': 0,
    },
    keptByTopic: {
      research: 0,
      business: 0,
      hybrid: 0,
    },
  };

  const filtered: NewsItem[] = [];

  for (const item of items) {
    const source = sources.get(item.source);
    const category = source?.category || 'general';
    const strictness = category === 'tech' ? 'high' : 'normal';

    // 第一段：硬规则过滤
    let result = hardRuleFilter(item, category, config, strictness);

    // 如果通过硬规则，进行第二段LLM判断（可选）
    if (result.pass) {
      result = await llmSemanticFilter(item, summaryConfig, result);
    }

    // 统计
    stats.byReason[result.filterReason]++;
    if (result.pass) {
      stats.totalKept++;
      stats.keptByTopic[result.topic]++;

      // 将评分和主题信息附加到item上
      (item as any)._relevanceScore = result.relevanceScore;
      (item as any)._qualityScore = result.qualityScore;
      (item as any)._filterReason = result.filterReason;
      (item as any)._topic = result.topic;
      (item as any)._researchScore = result.researchScore;
      (item as any)._businessScore = result.businessScore;
      filtered.push(item);
    } else {
      stats.totalFiltered++;
    }
  }

  return { filtered, stats };
}

/**
 * 获取过滤统计摘要（用于展示）
 */
export function getFilterStatsSummary(stats: FilterStats): string {
  const lines: string[] = [];

  lines.push(`📊 质量控制统计`);
  lines.push(`  抓取总数: ${stats.totalFetched}`);
  lines.push(`  保留数量: ${stats.totalKept} (${(stats.totalKept / stats.totalFetched * 100).toFixed(1)}%)`);
  lines.push(`  过滤数量: ${stats.totalFiltered} (${(stats.totalFiltered / stats.totalFetched * 100).toFixed(1)}%)`);
  lines.push(`\n  主题分布:`);
  lines.push(`    - 研究类: ${stats.keptByTopic.research}条`);
  lines.push(`    - 商业类: ${stats.keptByTopic.business}条`);
  lines.push(`    - 混合类: ${stats.keptByTopic.hybrid}条`);
  lines.push(`\n  过滤原因分布:`);

  const reasonLabels: Record<FilterReason, string> = {
    'no-ai-keywords': '无AI关键词',
    'blacklist-keyword': '黑名单关键词',
    'low-quality': '低质量内容',
    'short-description': '描述过短',
    'ai-love-confusion': 'AI=爱/艾误判',
    'llm-rejection': 'LLM判定非AI',
    'llm-low-confidence': 'LLM置信度低',
    'kept': '保留',
  };

  for (const [reason, count] of Object.entries(stats.byReason)) {
    if (count > 0 && reason !== 'kept') {
      lines.push(`    - ${reasonLabels[reason as FilterReason]}: ${count}条`);
    }
  }

  return lines.join('\n');
}
