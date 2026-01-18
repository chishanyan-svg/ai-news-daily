import type { SummaryConfig, RankedNewsItem } from './types';

/**
 * LLM API调用接口
 */
interface LLMAPIResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

/**
 * 使用LLM生成中文摘要
 */
async function generateLLMSummary(
  title: string,
  rawSummary: string,
  config: SummaryConfig
): Promise<string> {
  if (!config.apiKey || !config.apiBase || !config.model) {
    throw new Error('LLM配置不完整');
  }

  const prompt = `请将以下英文新闻标题和摘要改写为20-40字的中文一句话摘要，要求：
1. 保留核心信息
2. 简洁明了
3. 只输出摘要，不要其他内容

标题: ${title}
摘要: ${rawSummary}

摘要:`;

  try {
    const response = await fetch(`${config.apiBase}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 100,
      }),
      // 10秒超时
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`LLM API请求失败: ${response.status}`);
    }

    const data: LLMAPIResponse = await response.json();
    const summary = data.choices?.[0]?.message?.content?.trim() || '';

    return summary;
  } catch (error) {
    console.error('LLM摘要生成失败，回退到规则模板:', error);
    throw error; // 抛出错误，让调用者回退到规则模板
  }
}

/**
 * 常见术语映射（英→中）
 */
const TERM_MAP: Record<string, string> = {
  'openai': 'OpenAI',
  'anthropic': 'Anthropic',
  'claude': 'Claude',
  'chatgpt': 'ChatGPT',
  'gpt': 'GPT',
  'gemini': 'Gemini',
  'llm': '大模型',
  'ai': 'AI',
  'artificial intelligence': '人工智能',
  'machine learning': '机器学习',
  'deep learning': '深度学习',
  'neural network': '神经网络',
  'transformer': 'Transformer',
  'diffusion': '扩散模型',
  'nlp': '自然语言处理',
  'computer vision': '计算机视觉',
  'generative': '生成式',
  'agent': '智能体',
  'copilot': 'Copilot',
  'meta': 'Meta',
  'google': '谷歌',
  'microsoft': '微软',
  'deepmind': 'DeepMind',
};

/**
 * 规则模板生成摘要
 */
function generateRuleBasedSummary(title: string, rawSummary?: string): string {
  let summary = '';

  // 1. 尝试从摘要中提取关键信息
  if (rawSummary && rawSummary.length > 10) {
    // 去除多余空白
    let cleaned = rawSummary.replace(/\s+/g, ' ').trim();

    // 截取第一句（前150字符）
    const firstSentence = cleaned.split(/[.!?]/)[0];
    const truncated = firstSentence.length > 150
      ? firstSentence.substring(0, 150)
      : firstSentence;

    // 简单翻译常见术语
    summary = translateCommonTerms(truncated);
  } else {
    // 2. 如果没有摘要，从标题生成
    summary = translateCommonTerms(title);
  }

  // 3. 清理和精简
  summary = summary
    .replace(/^(The|A|An)\s+/i, '') // 去除开头冠词
    .replace(/\s+/g, ' ') // 合并多余空格
    .trim();

  // 4. 控制长度
  if (summary.length > 50) {
    summary = summary.substring(0, 47) + '...';
  }

  return summary;
}

/**
 * 翻译常见术语
 */
function translateCommonTerms(text: string): string {
  let result = text;

  // 按长度降序匹配（避免短词优先替换）
  const sortedTerms = Object.entries(TERM_MAP).sort((a, b) => b[0].length - a[0].length);

  for (const [en, zh] of sortedTerms) {
    const regex = new RegExp(`\\b${en}\\b`, 'gi');
    result = result.replace(regex, zh);
  }

  return result;
}

/**
 * 为单个新闻条目生成摘要
 */
export async function generateSummary(
  item: RankedNewsItem,
  config: SummaryConfig
): Promise<string> {
  // 1. 如果配置了LLM，尝试使用LLM
  if (config.useLLM && config.apiKey) {
    try {
      const summary = await generateLLMSummary(item.title, item.rawSummary || '', config);
      if (summary && summary.length > 5) {
        return summary;
      }
    } catch {
      // LLM失败，回退到规则模板
    }
  }

  // 2. 使用规则模板（兜底方案）
  return generateRuleBasedSummary(item.title, item.rawSummary);
}

/**
 * 批量生成摘要
 */
export async function generateSummaries(
  items: RankedNewsItem[],
  config: SummaryConfig
): Promise<Map<string, string>> {
  console.log('开始生成摘要...\n');

  const summaries = new Map<string, string>();

  for (const item of items) {
    try {
      const summary = await generateSummary(item, config);
      summaries.set(item.id, summary);
      console.log(`✓ ${item.title.substring(0, 30)}... → ${summary}`);
    } catch (error) {
      console.error(`✗ 摘要生成失败: ${item.title}`);
      // 使用标题作为后备
      summaries.set(item.id, item.title.substring(0, 40));
    }
  }

  console.log(`\n摘要生成完成: ${summaries.size}/${items.length}\n`);

  return summaries;
}
