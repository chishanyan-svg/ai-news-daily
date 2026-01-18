import crypto from 'crypto';
import type { RawNewsItem, NewsItem } from './types';

/**
 * 计算两个字符串的Jaccard相似度
 * Jaccard = (交集) / (并集)
 */
function jaccardSimilarity(str1: string, str2: string): number {
  const set1 = new Set(str1.toLowerCase().split(/\s+/));
  const set2 = new Set(str2.toLowerCase().split(/\s+/));

  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);

  if (union.size === 0) return 0;

  return intersection.size / union.size;
}

/**
 * 清理URL（用于去重比对）
 */
function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    // 移除常见的跟踪参数
    parsed.searchParams.delete('utm_source');
    parsed.searchParams.delete('utm_medium');
    parsed.searchParams.delete('utm_campaign');
    parsed.searchParams.delete('ref');
    parsed.searchParams.delete('source');
    return parsed.href;
  } catch {
    return url;
  }
}

/**
 * 生成唯一ID
 */
function generateId(item: RawNewsItem): string {
  const content = `${item.url}-${item.title}-${item.publishedAt}`;
  return crypto.createHash('md5').update(content).digest('hex');
}

/**
 * 去重并合并相同新闻
 */
export function deduplicateNews(items: RawNewsItem[]): NewsItem[] {
  console.log('开始去重...\n');

  // 按URL分组（完全相同的URL）
  const urlGroups = new Map<string, RawNewsItem[]>();
  const processedUrls = new Set<string>();

  for (const item of items) {
    const normalizedUrl = normalizeUrl(item.url);

    if (!processedUrls.has(normalizedUrl)) {
      processedUrls.add(normalizedUrl);
      urlGroups.set(normalizedUrl, [item]);
    } else {
      // 相同URL的条目合并到同一组
      urlGroups.get(normalizedUrl)?.push(item);
    }
  }

  const deduplicated: NewsItem[] = [];

  // 第一轮：处理URL完全相同的条目
  for (const [url, groupItems] of urlGroups.entries()) {
    if (groupItems.length === 0) continue;

    // 找到发布最早的条目作为主条目
    const mainItem = groupItems.reduce((earliest, current) =>
      new Date(current.publishedAt) < new Date(earliest.publishedAt) ? current : earliest
    );

    const sources = Array.from(new Set(groupItems.map(item => item.source)));

    deduplicated.push({
      ...mainItem,
      id: generateId(mainItem),
      sources,
      duplicateCount: groupItems.length - 1, // 重复次数
    });
  }

  // 第二轮：处理标题相似但URL不同的条目
  const SIMILARITY_THRESHOLD = 0.6; // 相似度阈值
  const final: NewsItem[] = [];
  const usedIds = new Set<string>();

  for (const item of deduplicated) {
    if (usedIds.has(item.id)) continue;

    let merged = item;
    const similarItems: NewsItem[] = [];

    for (const other of deduplicated) {
      if (other.id === item.id || usedIds.has(other.id)) continue;

      const similarity = jaccardSimilarity(item.title, other.title);

      if (similarity >= SIMILARITY_THRESHOLD) {
        similarItems.push(other);
        usedIds.add(other.id);

        // 合并来源
        merged.sources = Array.from(new Set([...merged.sources, ...other.sources]));
        merged.duplicateCount += other.duplicateCount + 1;

        // 如果另一条有更完整的摘要，使用它
        if (
          other.rawSummary &&
          other.rawSummary.length > (merged.rawSummary?.length || 0)
        ) {
          merged.rawSummary = other.rawSummary;
        }

        // 如果另一条发布更早，使用它的发布时间
        if (new Date(other.publishedAt) < new Date(merged.publishedAt)) {
          merged.publishedAt = other.publishedAt;
        }
      }
    }

    if (similarItems.length > 0) {
      console.log(`  合并相似新闻: "${item.title.substring(0, 40)}..." (${similarItems.length + 1}个源)`);
    }

    final.push(merged);
    usedIds.add(item.id);
  }

  console.log(`\n去重完成: ${items.length} 条原始 → ${final.length} 条去重后\n`);

  return final;
}

/**
 * 过滤时间窗口内的新闻
 */
export function filterByTimeWindow(
  items: NewsItem[],
  hours: number
): NewsItem[] {
  const now = new Date();
  const cutoff = new Date(now.getTime() - hours * 60 * 60 * 1000);

  const filtered = items.filter(item => {
    const pubDate = new Date(item.publishedAt);
    return pubDate >= cutoff;
  });

  console.log(`时间窗口过滤 (${hours}小时): ${filtered.length} 条在窗口内\n`);

  return filtered;
}
