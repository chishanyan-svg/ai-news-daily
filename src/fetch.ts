import Parser from 'rss-parser';
import type { RawNewsItem, NewsSource, HNItem, SourceHealth } from './types';
import { NEWS_SOURCES, HN_API_BASE, isAIRelated } from './sources';
import { getLLMStats } from './llm/providers/zhipu';

/**
 * XML sanitize：清理非法字符
 */
function sanitizeXML(xml: string): string {
  // 移除控制字符（保留 \t \n \r）
  let sanitized = xml.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

  // 修复裸 &（将不合法 & 替换为 &amp;）
  // 但不要破坏已有的实体
  sanitized = sanitized.replace(/&(?!amp;|lt;|gt;|quot;|apos;|#[0-9]+;|#x[0-9a-fA-F]+;)/gi, '&amp;');

  return sanitized;
}

/**
 * 带重试的 RSS 解析
 */
async function parseWithRetry(
  xmlContent: string,
  maxRetries = 2
): Promise<any> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      // 尝试 sanitize XML
      const sanitized = sanitizeXML(xmlContent);

      const parser = new Parser({
        timeout: 10000,
        customFields: {
          item: [
            ['description', 'summary'],
            ['content:encoded', 'content'],
            ['dc:creator', 'creator'],
          ],
        },
      });

      return await parser.parseString(sanitized);
    } catch (error) {
      lastError = error as Error;
      if (attempt < maxRetries) {
        // 指数退避
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
      }
    }
  }

  throw lastError;
}

/**
 * 带重试的 fetch
 */
async function fetchWithRetry(
  url: string,
  options: RequestInit & { timeout?: number },
  maxRetries = 2
): Promise<{ response: Response; latencyMs: number }> {
  const controller = new AbortController();
  const timeout = options.timeout || 30000;
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const startTime = Date.now();
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      const latencyMs = Date.now() - startTime;
      clearTimeout(timeoutId);
      return { response, latencyMs };
    } catch (error) {
      lastError = error as Error;
      if (attempt < maxRetries) {
        // 指数退避
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
      }
    }
  }

  clearTimeout(timeoutId);
  throw lastError;
}

/**
 * 从单个 URL 抓取新闻
 */
async function fetchFromUrl(
  url: string,
  source: NewsSource,
  isFallback = false
): Promise<{ items: RawNewsItem[], health: SourceHealth }> {
  const startTime = Date.now();

  try {
    const { response, latencyMs } = await fetchWithRetry(
      url,
      {
        method: 'GET',
        headers: source.headers || {},
        timeout: source.timeout || 30000,
      },
      source.retryCount || 2
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const xmlContent = await response.text();

    // 解析 RSS
    const feed = await parseWithRetry(xmlContent, 1);
    const now = new Date();

    const items: RawNewsItem[] = [];

    for (const item of feed.items || []) {
      try {
        const title = item.title || '';
        const url = item.link || '';
        const pubDate = item.pubDate || new Date().toISOString();
        const summary = item.summary || item.contentSnippet || '';

        // 对于AI专用源，直接保留；对于其他源，过滤AI相关内容
        if (source.category === 'ai' || isAIRelated(title)) {
          items.push({
            title,
            url,
            source: source.name,
            publishedAt: pubDate,
            rawSummary: summary.replace(/<[^>]*>/g, '').substring(0, 500),
            fetchedAt: now,
            language: source.language,
            region: source.language === 'zh' ? 'cn' : 'intl',
          });
        }
      } catch (itemError) {
        // 跳过解析失败的条目，继续处理其他条目
        console.warn(`  跳过无效条目: ${item.title?.substring(0, 30)}...`);
        continue;
      }
    }

    return {
      items,
      health: {
        sourceId: source.id,
        ok: true,
        httpStatus: response.status,
        latencyMs,
        itemsCount: items.length,
        usedFallback: isFallback,
        timestamp: new Date(),
      }
    };
  } catch (error) {
    const err = error as Error;

    // 确定错误类型
    let errorType = 'UNKNOWN';
    if (err.name === 'AbortError' || err.message.includes('timeout')) {
      errorType = 'TIMEOUT';
    } else if (err.message.includes('406')) {
      errorType = 'NOT_ACCEPTABLE';
    } else if (err.message.includes('404')) {
      errorType = 'NOT_FOUND';
    } else if (err.message.includes('403')) {
      errorType = 'FORBIDDEN';
    } else if (err.message.includes('429')) {
      errorType = 'RATE_LIMITED';
    }

    return {
      items: [],
      health: {
        sourceId: source.id,
        ok: false,
        errorType,
        errorMessage: err.message,
        latencyMs: Date.now() - startTime,
        itemsCount: 0,
        usedFallback: isFallback,
        timestamp: new Date(),
      }
    };
  }
}

/**
 * 从单个RSS源抓取新闻（支持 fallback）
 */
export async function fetchFromSource(source: NewsSource): Promise<{ items: RawNewsItem[], health: SourceHealth }> {
  // 尝试主 URL
  let result = await fetchFromUrl(source.rssUrl, source, false);

  // 如果失败且有 fallback URL，尝试 fallback
  if (!result.health.ok && source.fallbackUrl) {
    console.log(`  主URL失败，尝试 fallback: ${source.fallbackUrl}`);
    result = await fetchFromUrl(source.fallbackUrl, source, true);
  }

  const health = result.health;
  const status = health.ok ? '✓' : '✗';
  const fallbackInfo = health.usedFallback ? ' [fallback]' : '';
  const errorInfo = health.ok ? '' : ` (${health.errorType})`;

  console.log(`${status} ${source.name}${fallbackInfo}: ${result.items.length}条, ${health.latencyMs}ms${errorInfo}`);

  return { items: result.items, health };
}

/**
 * 从所有RSS源抓取新闻（带健康检查）
 */
export async function fetchAllSources(): Promise<{ items: RawNewsItem[], healthList: SourceHealth[] }> {
  console.log(`\n开始从 ${NEWS_SOURCES.length} 个源抓取新闻...\n`);

  const allItems: RawNewsItem[] = [];
  const healthList: SourceHealth[] = [];

  // 限制并发数为 5
  const CONCURRENT_LIMIT = 5;

  for (let i = 0; i < NEWS_SOURCES.length; i += CONCURRENT_LIMIT) {
    const batch = NEWS_SOURCES.slice(i, i + CONCURRENT_LIMIT);

    const results = await Promise.allSettled(
      batch.map(source => fetchFromSource(source))
    );

    for (const result of results) {
      if (result.status === 'fulfilled') {
        allItems.push(...result.value.items);
        healthList.push(result.value.health);
      } else {
        // 理论上不应该到这里，因为 fetchFromSource 已经捕获所有错误
        const failedHealth: SourceHealth = {
          sourceId: 'unknown',
          ok: false,
          errorType: 'PROMISE_REJECTED',
          errorMessage: 'Promise rejected',
          latencyMs: 0,
          itemsCount: 0,
          usedFallback: false,
          timestamp: new Date(),
        };
        healthList.push(failedHealth);
      }
    }
  }

  console.log(`\n总共抓取到 ${allItems.length} 条原始新闻\n`);

  return { items: allItems, healthList };
}

/**
 * 保存健康检查报告
 */
export async function saveHealthReport(healthList: SourceHealth[]): Promise<void> {
  const { writeFile } = await import('fs/promises');
  const { join } = await import('path');

  const successCount = healthList.filter(h => h.ok).length;
  const failureCount = healthList.length - successCount;

  const summary = {
    timestamp: new Date(),
    totalSources: healthList.length,
    successCount,
    failureCount,
    sources: healthList,
    llmStats: getLLMStats(),
  };

  const distDir = join(process.cwd(), 'dist');
  await import('fs/promises').then(({ mkdir }) => mkdir(distDir, { recursive: true }));

  const healthPath = join(distDir, 'health.json');
  await writeFile(healthPath, JSON.stringify(summary, null, 2), 'utf-8');

  console.log('\n========== 源健康检查摘要 ==========');
  console.log(`成功: ${successCount}/${healthList.length}`);

  if (failureCount > 0) {
    console.log(`失败: ${failureCount} 个源:`);

    const failures = healthList.filter(h => !h.ok);
    const errorTypeGroups = failures.reduce((acc, f) => {
      const type = f.errorType || 'UNKNOWN';
      if (!acc[type]) acc[type] = [];
      acc[type].push(f.sourceId);
      return acc;
    }, {} as Record<string, string[]>);

    for (const [errorType, sources] of Object.entries(errorTypeGroups)) {
      console.log(`  [${errorType}]: ${sources.join(', ')}`);
    }
  }

  console.log(`\n详细报告: dist/health.json`);
  console.log('=====================================\n');
}

/**
 * 从Hacker News获取热门条目（用于热度评分）
 */
export async function fetchHackerNewsTopStories(limit = 200): Promise<HNItem[]> {
  try {
    // 获取热门故事ID列表
    const response = await fetch(`${HN_API_BASE}/topstories.json`);
    const ids: number[] = await response.json();

    const topIds = ids.slice(0, limit);

    // 并行获取每个故事的详情
    const items = await Promise.all(
      topIds.map(async id => {
        try {
          const itemResponse = await fetch(`${HN_API_BASE}/item/${id}.json`);
          const item: HNItem = await itemResponse.json();
          return item;
        } catch {
          return null;
        }
      })
    );

    const validItems = items.filter((item): item is HNItem => item !== null);

    console.log(`✓ 从 Hacker News 获取到 ${validItems.length} 条热门内容\n`);
    return validItems;
  } catch (error) {
    console.error('✗ 获取 Hacker News 失败:', error);
    return [];
  }
}
