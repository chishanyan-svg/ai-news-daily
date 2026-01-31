import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { format } from 'date-fns';
import type { RankedNewsItem, DailyReport } from './types';

/**
 * 渲染新闻标签
 */
function renderTopicBadge(item: RankedNewsItem): string {
  const topic = item.topic || 'business';
  const labels = {
    research: '研究',
    business: '商业',
    hybrid: '混合',
  };
  const colors = {
    research: '#10b981',  // green
    business: '#f59e0b',  // amber
    hybrid: '#8b5cf6',    // purple
  };
  const label = labels[topic];
  const color = colors[topic];

  return `<span style="display:inline-block;padding:2px 8px;background:${color};color:white;font-size:11px;border-radius:4px;margin-left:8px;">${label}</span>`;
}

/**
 * 渲染单条新闻卡片HTML
 */
function renderNewsCard(item: RankedNewsItem, summary: string, index: number): string {
  const pubDate = new Date(item.publishedAt);
  const timeStr = format(pubDate, 'MM-dd HH:mm');

  return `
    <article class="news-card" data-id="${item.id}" data-topic="${item.topic || 'business'}">
      <div class="news-rank">${index + 1}</div>
      <div class="news-content">
        <h3 class="news-title">${escapeHtml(item.title)}${renderTopicBadge(item)}</h3>
        <p class="news-summary">${escapeHtml(summary)}</p>
        <div class="news-meta">
          <span class="news-source">${escapeHtml(item.sources.join(', '))}</span>
          <span class="news-time">${timeStr}</span>
          ${item.duplicateCount > 0 ? `<span class="news-dup">${item.duplicateCount + 1}个源</span>` : ''}
        </div>
        <div class="news-actions">
          <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener" class="news-link">阅读原文</a>
        </div>
      </div>
    </article>
  `;
}

/**
 * 渲染更多新闻列表项（紧凑版）
 */
function renderMoreItem(item: RankedNewsItem, summary: string): string {
  const pubDate = new Date(item.publishedAt);
  const timeStr = format(pubDate, 'MM-dd HH:mm');

  return `
    <li class="more-item" data-id="${item.id}">
      <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener" class="more-link">
        <span class="more-title">${escapeHtml(item.title)}</span>
        <span class="more-meta">${escapeHtml(item.sources[0])} · ${timeStr}</span>
      </a>
    </li>
  `;
}

/**
 * 渲染主题分区（研究/商业）
 */
function renderTopicSection(
  items: RankedNewsItem[],
  summaries: Map<string, string>,
  topic: 'research' | 'business',
  regionName: string
): string {
  if (items.length === 0) return '';

  const topicLabel = topic === 'research' ? '🔬 研究与模型' : '💼 产业与商业';
  const topicColor = topic === 'research' ? '#10b981' : '#f59e0b';

  const cardsHTML = items
    .map((item, index) => renderNewsCard(item, summaries.get(item.id) || '', index))
    .join('\n');

  return `
    <div class="topic-section" style="margin-bottom: 24px;">
      <h3 class="topic-title" style="color: ${topicColor}; border-left-color: ${topicColor};">
        ${topicLabel}
      </h3>
      ${cardsHTML}
    </div>
  `;
}

/**
 * 渲染完整H5页面（主题分区版）
 */
export function renderDailyHTML(
  report: DailyReport,
  summaries: Map<string, string>,
  deployUrl: string
): string {
  const dateStr = format(new Date(report.generatedAt), 'yyyy年MM月dd日');
  const generatedAt = format(new Date(report.generatedAt), 'yyyy-MM-dd HH:mm:ss');

  // 按主题分组中文新闻
  const cnResearchItems = report.cnNews.topItems.filter(item => (item.topic === 'research' || item.topic === 'hybrid') && (item.researchScore || 0) >= (item.businessScore || 0));
  const cnBusinessItems = report.cnNews.topItems.filter(item => (item.topic === 'business' || item.topic === 'hybrid') && (item.businessScore || 0) > (item.researchScore || 0));

  // 填充 hybrid 到不足的分类
  const hybridItems = report.cnNews.topItems.filter(item => item.topic === 'hybrid');
  for (const item of hybridItems) {
    if ((item.researchScore || 0) > (item.businessScore || 0) && cnResearchItems.length < 5) {
      if (!cnResearchItems.includes(item)) cnResearchItems.push(item);
    } else if (cnBusinessItems.length < 5) {
      if (!cnBusinessItems.includes(item)) cnBusinessItems.push(item);
    }
  }

  // 同样处理国际新闻
  const intlResearchItems = report.intlNews.topItems.filter(item => (item.topic === 'research' || item.topic === 'hybrid') && (item.researchScore || 0) >= (item.businessScore || 0));
  const intlBusinessItems = report.intlNews.topItems.filter(item => (item.topic === 'business' || item.topic === 'hybrid') && (item.businessScore || 0) > (item.researchScore || 0));

  const intlHybridItems = report.intlNews.topItems.filter(item => item.topic === 'hybrid');
  for (const item of intlHybridItems) {
    if ((item.researchScore || 0) > (item.businessScore || 0) && intlResearchItems.length < 5) {
      if (!intlResearchItems.includes(item)) intlResearchItems.push(item);
    } else if (intlBusinessItems.length < 5) {
      if (!intlBusinessItems.includes(item)) intlBusinessItems.push(item);
    }
  }

  // 渲染"更多"列表
  const cnMoreItemsHTML = report.cnNews.moreItems
    .filter(item => !cnResearchItems.includes(item) && !cnBusinessItems.includes(item))
    .map(item => renderMoreItem(item, summaries.get(item.id) || ''))
    .join('\n');

  const intlMoreItemsHTML = report.intlNews.moreItems
    .filter(item => !intlResearchItems.includes(item) && !intlBusinessItems.includes(item))
    .map(item => renderMoreItem(item, summaries.get(item.id) || ''))
    .join('\n');

  // 主题统计
  const topicStatsHTML = report.filterStats?.keptByTopic ? `
    <div style="display: flex; gap: 16px; flex-wrap: wrap; font-size: 12px; color: #666;">
      <span>🔬 研究: ${report.filterStats.keptByTopic.research}条</span>
      <span>💼 商业: ${report.filterStats.keptByTopic.business}条</span>
      <span>🔀 混合: ${report.filterStats.keptByTopic.hybrid}条</span>
    </div>
  ` : '';

  const cnTopStats = report.cnNews.topByTopic ? `
    <span style="font-size: 12px; color: #666;">
      Top10: 🔬${report.cnNews.topByTopic.research} | 💼${report.cnNews.topByTopic.business}
    </span>
  ` : '';

  const intlTopStats = report.intlNews.topByTopic ? `
    <span style="font-size: 12px; color: #666;">
      Top10: 🔬${report.intlNews.topByTopic.research} | 💼${report.intlNews.topByTopic.business}
    </span>
  ` : '';

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="AI新闻日报 - ${dateStr}">
  <title>AI新闻日报 - ${dateStr}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      background: #f5f5f5;
    }

    .container {
      max-width: 640px;
      margin: 0 auto;
      background: #fff;
      min-height: 100vh;
    }

    /* 头部 */
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: #fff;
      padding: 24px 20px;
      text-align: center;
    }

    .header h1 {
      font-size: 24px;
      font-weight: 700;
      margin-bottom: 8px;
    }

    .header-meta {
      font-size: 14px;
      opacity: 0.9;
    }

    /* 统计信息 */
    .stats {
      display: flex;
      justify-content: center;
      gap: 24px;
      padding: 16px 20px;
      background: #f9f9f9;
      border-bottom: 1px solid #eee;
    }

    .stat-item {
      text-align: center;
    }

    .stat-value {
      font-size: 20px;
      font-weight: 700;
      color: #667eea;
    }

    .stat-label {
      font-size: 12px;
      color: #666;
      margin-top: 4px;
    }

    /* 主题标题 */
    .section-title {
      padding: 24px 20px 16px;
      font-size: 18px;
      font-weight: 600;
      color: #333;
      border-left: 4px solid #667eea;
      padding-left: 12px;
      margin: 0 20px 16px;
    }

    .section-title.cn {
      border-left-color: #ff6b6b;
    }

    .section-title.intl {
      border-left-color: #667eea;
    }

    .topic-section {
      padding: 0 20px;
    }

    .topic-title {
      font-size: 16px;
      font-weight: 600;
      padding: 16px 0 12px;
      border-left: 3px solid;
      padding-left: 10px;
      margin-bottom: 12px;
    }

    /* 新闻卡片 */
    .news-card {
      display: flex;
      padding: 16px;
      border-bottom: 1px solid #f0f0f0;
      gap: 12px;
    }

    .news-rank {
      flex-shrink: 0;
      width: 28px;
      height: 28px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: #fff;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      font-weight: 700;
    }

    .news-content {
      flex: 1;
      min-width: 0;
    }

    .news-title {
      font-size: 16px;
      font-weight: 600;
      color: #333;
      margin-bottom: 8px;
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }

    .news-summary {
      font-size: 14px;
      color: #666;
      margin-bottom: 12px;
      line-height: 1.5;
    }

    .news-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 12px;
      color: #999;
      margin-bottom: 8px;
    }

    .news-dup {
      background: #fff3e0;
      color: #f57c00;
      padding: 2px 8px;
      border-radius: 4px;
    }

    .news-actions {
      display: flex;
      gap: 8px;
    }

    .news-link {
      display: inline-block;
      padding: 6px 16px;
      background: #667eea;
      color: #fff;
      text-decoration: none;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
    }

    .news-link:hover {
      background: #5568d3;
    }

    /* 更多新闻列表 */
    .more-list {
      list-style: none;
      padding: 0 20px;
    }

    .more-item {
      border-bottom: 1px solid #f0f0f0;
    }

    .more-link {
      display: block;
      padding: 16px 0;
      text-decoration: none;
      color: inherit;
    }

    .more-title {
      display: block;
      font-size: 15px;
      font-weight: 500;
      color: #333;
      margin-bottom: 6px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .more-meta {
      font-size: 13px;
      color: #999;
    }

    /* 页脚 */
    .footer {
      padding: 24px 20px;
      text-align: center;
      background: #f9f9f9;
      color: #666;
      font-size: 13px;
      border-top: 1px solid #eee;
    }

    /* 响应式 */
    @media (max-width: 480px) {
      .header h1 {
        font-size: 20px;
      }

      .news-title {
        font-size: 15px;
      }

      .news-summary {
        font-size: 13px;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- 头部 -->
    <header class="header">
      <h1>🤖 AI新闻日报</h1>
      <div class="header-meta">${dateStr}</div>
    </header>

    <!-- 统计信息 -->
    <div class="stats">
      <div class="stat-item">
        <div class="stat-value">${report.sourcesCount}</div>
        <div class="stat-label">来源</div>
      </div>
      <div class="stat-item">
        <div class="stat-value">${report.cnNews.totalCount}</div>
        <div class="stat-label">中文</div>
      </div>
      <div class="stat-item">
        <div class="stat-value">${report.intlNews.totalCount}</div>
        <div class="stat-label">国际</div>
      </div>
      <div class="stat-item">
        <div class="stat-value">${report.filterStats?.keepRate || 'N/A'}</div>
        <div class="stat-label">质量保留率</div>
      </div>
    </div>

    <!-- 主题分布统计 -->
    <div style="padding: 12px 20px; background: #f9f9f9; border-bottom: 1px solid #eee;">
      ${topicStatsHTML}
      ${cnTopStats}
      ${intlTopStats}
    </div>

    <!-- 过滤统计（可选显示） -->
    ${report.filterStats ? `
    <div style="padding: 16px 20px; background: #f9f9f9; border-bottom: 1px solid #eee;">
      <details>
        <summary style="cursor: pointer; color: #667eea; font-weight: 500;">
          📊 质量控制统计（抓取${report.filterStats.totalFetched}条，保留${report.filterStats.totalKept}条，过滤${report.filterStats.totalFiltered}条）
        </summary>
        <div style="margin-top: 12px; font-size: 13px; color: #666; line-height: 1.6;">
          <div style="margin-bottom: 8px;">过滤原因分布：</div>
          ${Object.entries(report.filterStats.byReason || {})
            .filter(([reason]) => reason !== 'kept')
            .map(([reason, count]) => {
              const labels: Record<string, string> = {
                'no-ai-keywords': '无AI关键词',
                'blacklist-keyword': '黑名单关键词',
                'low-quality': '低质量内容',
                'short-description': '描述过短',
                'ai-love-confusion': 'AI=爱/艾误判',
                'llm-rejection': 'LLM判定非AI',
                'llm-low-confidence': 'LLM置信度低',
              };
              return `<div style="padding: 4px 0;">• ${labels[reason] || reason}: ${count}条</div>`;
            }).join('')}
        </div>
      </details>
    </div>
    ` : ''}

    <!-- 中文AI要闻 -->
    ${report.cnNews.topItems.length > 0 ? `
    <section>
      <h2 class="section-title cn">🇨🇳 中文AI要闻 Top${report.cnNews.topItems.length}</h2>

      ${cnResearchItems.length > 0 ? renderTopicSection(cnResearchItems, summaries, 'research', '中文') : ''}
      ${cnBusinessItems.length > 0 ? renderTopicSection(cnBusinessItems, summaries, 'business', '中文') : ''}

      ${cnMoreItemsHTML ? `
      <div style="padding: 16px 20px;">
        <details>
          <summary style="cursor: pointer; color: #667eea; font-weight: 500;">查看更多 (${report.cnNews.moreItems.length}条)</summary>
          <ul class="more-list">
            ${cnMoreItemsHTML}
          </ul>
        </details>
      </div>
      ` : ''}
    </section>
    ` : ''}

    <!-- 国际AI要闻 -->
    ${report.intlNews.topItems.length > 0 ? `
    <section>
      <h2 class="section-title intl">🌍 国际AI要闻 Top${report.intlNews.topItems.length}</h2>

      ${intlResearchItems.length > 0 ? renderTopicSection(intlResearchItems, summaries, 'research', '国际') : ''}
      ${intlBusinessItems.length > 0 ? renderTopicSection(intlBusinessItems, summaries, 'business', '国际') : ''}

      ${intlMoreItemsHTML ? `
      <div style="padding: 16px 20px;">
        <details>
          <summary style="cursor: pointer; color: #667eea; font-weight: 500;">查看更多 (${report.intlNews.moreItems.length}条)</summary>
          <ul class="more-list">
            ${intlMoreItemsHTML}
          </ul>
        </details>
      </div>
      ` : ''}
    </section>
    ` : ''}

    <!-- 页脚 -->
    <footer class="footer">
      <p>生成时间: ${generatedAt}</p>
      <p style="margin-top: 8px;">
        由 AI新闻日报 自动生成 ·
        <a href="${deployUrl}" style="color: #667eea;">历史日报</a>
      </p>
      ${report.cnNews.splitDegraded || report.intlNews.splitDegraded ? `
      <p style="margin-top: 8px; color: #f59e0b; font-size: 12px;">
        ⚠️ 配比调整：${[report.cnNews.splitDegradedReason, report.intlNews.splitDegradedReason].filter(Boolean).join('；')}
      </p>
      ` : ''}
    </footer>
  </div>
</body>
</html>`;
}

/**
 * HTML转义
 */
function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return text.replace(/[&<>"']/g, char => map[char]);
}

/**
 * 保存HTML到文件
 */
export async function saveHTML(
  html: string,
  distDir: string,
  date?: string
): Promise<string> {
  await mkdir(distDir, { recursive: true });

  const today = date || format(new Date(), 'yyyy-MM-dd');

  const dailyPath = join(distDir, 'daily.html');
  await writeFile(dailyPath, html, 'utf-8');

  const archivePath = join(distDir, `${today}.html`);
  await writeFile(archivePath, html, 'utf-8');

  console.log(`✓ HTML已保存:`);
  console.log(`  - ${dailyPath}`);
  console.log(`  - ${archivePath}\n`);

  return dailyPath;
}
