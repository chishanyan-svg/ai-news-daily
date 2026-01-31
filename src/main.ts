import 'dotenv/config';
import { join } from 'path';
import { appendFile, mkdir } from 'fs/promises';
import { format } from 'date-fns';
import type { AppConfig, DailyReport } from './types';

// 导入各模块
import { fetchAllSources, fetchHackerNewsTopStories, saveHealthReport } from './fetch';
import { deduplicateNews, filterByTimeWindow } from './dedupe';
import { filterNewsByQuality, getFilterStatsSummary } from './filter';
import { rankNews, extractTopNewsByRegion } from './rank';
import { generateSummaries } from './summarize';
import { renderDailyHTML, saveHTML } from './render';
import { sendEmail, testSMTPConnection } from './email';
import { NEWS_SOURCES } from './sources';

/**
 * 加载配置
 */
function loadConfig(): AppConfig {
  return {
    email: {
      host: process.env.SMTP_HOST || 'smtp.qq.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
      fromName: process.env.MAIL_FROM_NAME || 'AI新闻日报',
      to: process.env.MAIL_TO || '745958484@qq.com',
    },
    summary: {
      useLLM: !!(process.env.ZHIPU_API_KEY || process.env.OPENAI_API_KEY),
      apiKey: process.env.ZHIPU_API_KEY || process.env.OPENAI_API_KEY,
      apiBase: process.env.ZHIPU_API_KEY ? 'https://open.bigmodel.cn/api/paas/v4' : (process.env.OPENAI_API_BASE || 'https://api.openai.com/v1'),
      model: process.env.ZHIPU_MODEL || process.env.OPENAI_MODEL || 'gpt-3.5-turbo',
    },
    deployUrl: process.env.DEPLOY_URL || 'https://your-username.github.io/ai-news-daily/',
    timeWindowHours: parseInt(process.env.TIME_WINDOW_HOURS || '48'),
    topN: parseInt(process.env.TOP_N || '10'),
  };
}

/**
 * 日志工具
 */
async function log(message: string): Promise<void> {
  const timestamp = format(new Date(), 'yyyy-MM-dd HH:mm:ss');
  const logMessage = `[${timestamp}] ${message}\n`;

  console.log(message);

  // 写入日志文件
  const logsDir = join(process.cwd(), 'logs');
  await mkdir(logsDir, { recursive: true });
  await appendFile(join(logsDir, 'daily.log'), logMessage);
}

/**
 * 主流程
 */
async function main(testMode = false): Promise<void> {
  try {
    await log('========================================');
    await log('AI新闻日报开始运行');
    await log('========================================\n');

    // 1. 加载配置
    const config = loadConfig();
    await log('配置加载完成');
    await log(`  邮件收件人: ${config.email.to}`);
    await log(`  时间窗口: ${config.timeWindowHours}小时`);
    await log(`  TopN: ${config.topN}`);
    await log(`  LLM摘要: ${config.summary.useLLM ? '启用' : '禁用（使用规则模板）'}\n`);

    // 2. 测试SMTP连接（仅非测试模式）
    if (!testMode) {
      const smtpOk = await testSMTPConnection(config.email);
      if (!smtpOk) {
        throw new Error('SMTP连接测试失败，请检查配置');
      }
    }

    // 3. 抓取新闻
    await log('步骤 1/8: 抓取RSS新闻...');
    const { items: rawItems, healthList } = await fetchAllSources();
    if (rawItems.length === 0) {
      throw new Error('未抓取到任何新闻，请检查RSS源');
    }

    // 4. 抓取Hacker News（用于热度评分）
    await log('步骤 2/8: 获取Hacker News热门内容...');
    const hnItems = await fetchHackerNewsTopStories(200);

    // 5. 去重
    await log('步骤 3/8: 去重新闻...');
    const deduplicated = deduplicateNews(rawItems);

    // 6. 时间窗口过滤
    await log('步骤 4/9: 过滤时间窗口...');
    const timeFiltered = filterByTimeWindow(deduplicated, config.timeWindowHours);
    if (timeFiltered.length === 0) {
      throw new Error(`时间窗口内(${config.timeWindowHours}小时)没有新闻`);
    }

    // 7. 质量控制过滤（新增）
    await log('步骤 5/9: 质量控制过滤...');
    const sourcesMap = new Map(NEWS_SOURCES.map(s => [s.id, s]));
    const { filtered: qualityFiltered, stats: filterStats } = await filterNewsByQuality(
      timeFiltered,
      sourcesMap,
      config.summary
    );
    await log(getFilterStatsSummary(filterStats));
    if (qualityFiltered.length === 0) {
      throw new Error('质量控制后没有符合条件的新闻');
    }

    // 8. 排序
    await log('步骤 6/9: 计算评分并排序...');
    const ranked = rankNews(qualityFiltered, hnItems);

    // 9. 分区提取TopN
    await log('步骤 7/9: 分区提取TopN...');
    const regionNewsMap = extractTopNewsByRegion(ranked, config.topN);

    const cnResult = regionNewsMap.get('cn');
    const intlResult = regionNewsMap.get('intl');

    if (!cnResult || !intlResult) {
      throw new Error('分区排名失败');
    }

    const cnItems = [...cnResult.top, ...cnResult.more];
    const intlItems = [...intlResult.top, ...intlResult.more];
    const allItems = [...cnItems, ...intlItems];

    // 10. 生成摘要
    await log('步骤 8/9: 生成摘要...');
    const summaries = await generateSummaries(allItems, config.summary);

    // 11. 构建日报数据
    const report: DailyReport = {
      date: format(new Date(), 'yyyy-MM-dd'),
      generatedAt: new Date(),
      sourcesCount: Array.from(new Set(allItems.flatMap(item => item.sources))).length,
      totalItems: allItems.length,
      filterStats: {
        totalFetched: filterStats.totalFetched,
        totalKept: filterStats.totalKept,
        totalFiltered: filterStats.totalFiltered,
        keepRate: `${(filterStats.totalKept / filterStats.totalFetched * 100).toFixed(1)}%`,
        byReason: Object.fromEntries(
          Object.entries(filterStats.byReason)
            .filter(([_, count]) => count > 0)
            .map(([reason, count]) => [reason, count])
        ),
        keptByTopic: filterStats.keptByTopic,
      },
      cnNews: {
        topItems: cnResult.top,
        moreItems: cnResult.more,
        totalCount: cnItems.length,
        sourcesCount: Array.from(new Set(cnItems.flatMap(item => item.sources))).length,
        topByTopic: cnResult.topByTopic,
        splitDegraded: cnResult.splitDegraded,
        splitDegradedReason: cnResult.splitDegradedReason,
      },
      intlNews: {
        topItems: intlResult.top,
        moreItems: intlResult.more,
        totalCount: intlItems.length,
        sourcesCount: Array.from(new Set(intlItems.flatMap(item => item.sources))).length,
        topByTopic: intlResult.topByTopic,
        splitDegraded: intlResult.splitDegraded,
        splitDegradedReason: intlResult.splitDegradedReason,
      },
    };

    // 12. 渲染HTML
    await log('步骤 9/9: 渲染H5页面...');
    const html = renderDailyHTML(report, summaries, config.deployUrl);

    // 12. 保存HTML
    const distDir = join(process.cwd(), 'dist');
    await saveHTML(html, distDir, report.date);

    // 13. 保存健康检查报告
    await saveHealthReport(healthList);

    // 14. 发送邮件（仅非测试模式）
    if (!testMode) {
      await log('发送日报邮件...');
      // DEPLOY_URL 已包含 daily.html，直接使用
      await sendEmail(config.email, report, summaries, config.deployUrl);
    }

    await log('========================================');
    await log('AI新闻日报运行完成');
    await log(`中文: ${report.cnNews.totalCount}条 (Top${cnResult.top.length})`);
    await log(`国际: ${report.intlNews.totalCount}条 (Top${intlResult.top.length})`);
    await log('========================================\n');

  } catch (error) {
    await log('========================================');
    await log('运行失败');
    await log('========================================');
    if (error instanceof Error) {
      await log(`错误: ${error.message}`);
      await log(`堆栈: ${error.stack}`);
    }
    throw error;
  }
}

/**
 * 入口点
 */
(async () => {
  const args = process.argv.slice(2);
  const testMode = args.includes('--test');

  try {
    await main(testMode);
    process.exit(0);
  } catch (error) {
    console.error('运行失败:', error);
    process.exit(1);
  }
})();
