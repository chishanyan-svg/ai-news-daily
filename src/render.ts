import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { format } from 'date-fns';
import type { RankedNewsItem, DailyReport } from './types';

/**
 * 渲染单条新闻卡片HTML
 */
function renderNewsCard(item: RankedNewsItem, summary: string, index: number): string {
  const pubDate = new Date(item.publishedAt);
  const timeStr = format(pubDate, 'MM-dd HH:mm');

  return `
    <article class="news-card" data-id="${item.id}">
      <div class="news-rank">${index + 1}</div>
      <div class="news-content">
        <h3 class="news-title">${escapeHtml(item.title)}</h3>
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
 * 渲染完整H5页面（分区版）
 */
export function renderDailyHTML(
  report: DailyReport,
  summaries: Map<string, string>,
  deployUrl: string
): string {
  const dateStr = format(new Date(report.generatedAt), 'yyyy年MM月dd日');
  const generatedAt = format(new Date(report.generatedAt), 'yyyy-MM-dd HH:mm:ss');

  // 渲染中文AI要闻
  const cnTopCardsHTML = report.cnNews.topItems
    .map((item, index) => renderNewsCard(item, summaries.get(item.id) || '', index))
    .join('\n');

  const cnMoreItemsHTML = report.cnNews.moreItems
    .map(item => renderMoreItem(item, summaries.get(item.id) || ''))
    .join('\n');

  // 渲染国际AI要闻
  const intlTopCardsHTML = report.intlNews.topItems
    .map((item, index) => renderNewsCard(item, summaries.get(item.id) || '', index))
    .join('\n');

  const intlMoreItemsHTML = report.intlNews.moreItems
    .map(item => renderMoreItem(item, summaries.get(item.id) || ''))
    .join('\n');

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

    /* 章节标题 */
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

    /* 新闻卡片 */
    .news-card {
      display: flex;
      padding: 16px 20px;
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
        <div class="stat-value">48h</div>
        <div class="stat-label">时间窗口</div>
      </div>
    </div>

    <!-- 中文AI要闻 -->
    ${report.cnNews.topItems.length > 0 ? `
    <section>
      <h2 class="section-title cn">🇨🇳 中文AI要闻 Top${report.cnNews.topItems.length}</h2>
      ${cnTopCardsHTML}
      ${report.cnNews.moreItems.length > 0 ? `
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
      ${intlTopCardsHTML}
      ${report.intlNews.moreItems.length > 0 ? `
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
  // 确保dist目录存在
  await mkdir(distDir, { recursive: true });

  const today = date || format(new Date(), 'yyyy-MM-dd');

  // 保存为daily.html（当天最新）
  const dailyPath = join(distDir, 'daily.html');
  await writeFile(dailyPath, html, 'utf-8');

  // 保存为归档文件（YYYY-MM-DD.html）
  const archivePath = join(distDir, `${today}.html`);
  await writeFile(archivePath, html, 'utf-8');

  console.log(`✓ HTML已保存:`);
  console.log(`  - ${dailyPath}`);
  console.log(`  - ${archivePath}\n`);

  return dailyPath;
}
