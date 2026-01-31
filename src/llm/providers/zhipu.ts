/**
 * 智谱AI开放平台 (BigModel) API Provider
 */

export interface LLMClassificationResult {
  isAI: boolean;
  confidence: number;
  topics: string[];
  reason: string;
}

export interface LLMCallStats {
  totalCount: number;
  successCount: number;
  failCount: number;
  lastError?: string;
}

const stats: LLMCallStats = {
  totalCount: 0,
  successCount: 0,
  failCount: 0,
};

/**
 * 调用智谱AI API 进行文本分类
 */
export async function classifyWithZhipu(
  title: string,
  rawSummary: string
): Promise<{
  success: boolean;
  result?: LLMClassificationResult;
  error?: string;
}> {
  const apiKey = process.env.ZHIPU_API_KEY;
  if (!apiKey) {
    return {
      success: false,
      error: 'ZHIPU_API_KEY not configured',
    };
  }

  const model = process.env.ZHIPU_MODEL || 'glm-4.7';

  const prompt = `判断以下新闻是否与AI（人工智能）强相关。请只返回JSON，不要有其他内容。

新闻标题：${title}
新闻摘要：${rawSummary || '无'}

返回格式：
{
  "isAI": true/false,
  "confidence": 0.0-1.0,
  "reason": "判断理由（10字以内）",
  "topics": ["topic1", "topic2"]
}`;

  try {
    stats.totalCount++;

    const response = await fetch('https://open.bigmodel.cn/api/paas/v4/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: '你是一个严格的文本分类器，只输出JSON。',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      stats.failCount++;
      stats.lastError = `HTTP ${response.status}: ${errorText}`;
      return {
        success: false,
        error: `智谱API调用失败: ${response.status}`,
      };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      stats.failCount++;
      stats.lastError = 'Empty response content';
      return {
        success: false,
        error: '智谱API返回内容为空',
      };
    }

    // 尝试解析JSON
    const result = JSON.parse(content.trim());

    stats.successCount++;

    return {
      success: true,
      result: {
        isAI: result.isAI || false,
        confidence: result.confidence || 0,
        reason: result.reason || '',
        topics: result.topics || [],
      },
    };

  } catch (error) {
    stats.failCount++;
    stats.lastError = error instanceof Error ? error.message : String(error);

    // JSON解析失败
    if (error instanceof SyntaxError) {
      return {
        success: false,
        error: 'LLM_JSON_PARSE_FAIL',
      };
    }

    return {
      success: false,
      error: '智谱API调用异常',
    };
  }
}

/**
 * 获取LLM调用统计
 */
export function getLLMStats(): LLMCallStats {
  return { ...stats };
}

/**
 * 重置LLM调用统计
 */
export function resetLLMStats(): void {
  stats.totalCount = 0;
  stats.successCount = 0;
  stats.failCount = 0;
  stats.lastError = undefined;
}
