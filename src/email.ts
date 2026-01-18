import nodemailer from 'nodemailer';
import { format } from 'date-fns';
import type { EmailConfig, DailyReport, RankedNewsItem } from './types';

/**
 * 渲染单条新闻邮件HTML
 */
function renderEmailNewsItem(
  item: RankedNewsItem,
  summary: string,
  index: number
): string {
  const pubDate = format(new Date(item.publishedAt), 'MM-dd HH:mm');

  return `
    <tr>
      <td style="padding: 12px 0; border-bottom: 1px solid #f0f0f0;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%">
          <tr>
            <td width="24" style="vertical-align: top;">
              <div style="width: 24px; height: 24px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 12px; font-weight: 700;">${index + 1}</div>
            </td>
            <td style="padding-left: 12px;">
              <div style="font-size: 16px; font-weight: 600; color: #333; margin-bottom: 4px;">${escapeHtml(item.title)}</div>
              <div style="font-size: 14px; color: #666; margin-bottom: 6px;">${escapeHtml(summary)}</div>
              <div style="font-size: 12px; color: #999;">
                ${escapeHtml(item.sources.join(', '))} · ${pubDate}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  `;
}

/**
 * 渲染邮件HTML内容（分区版）
 */
function renderEmailHTML(
  report: DailyReport,
  summaries: Map<string, string>,
  h5Url: string
): string {
  const dateStr = format(new Date(report.generatedAt), 'yyyy年MM月dd日');

  // 渲染中文AI要闻
  const cnNewsHTML = report.cnNews.topItems
    .map((item, index) => renderEmailNewsItem(item, summaries.get(item.id) || '', index))
    .join('');

  // 渲染国际AI要闻
  const intlNewsHTML = report.intlNews.topItems
    .map((item, index) => renderEmailNewsItem(item, summaries.get(item.id) || '', index))
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f5f5;">
  <table cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; background: #fff;">
    <!-- 头部 -->
    <tr>
      <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 24px; text-align: center; color: #fff;">
        <h1 style="margin: 0; font-size: 24px;">🤖 AI新闻日报</h1>
        <p style="margin: 8px 0 0; font-size: 14px; opacity: 0.9;">${dateStr}</p>
      </td>
    </tr>

    <!-- 统计信息 -->
    <tr>
      <td style="padding: 16px 24px; background: #f9f9f9; border-bottom: 1px solid #eee;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%">
          <tr>
            <td style="text-align: center; width: 25%;">
              <div style="font-size: 20px; font-weight: 700; color: #667eea;">${report.sourcesCount}</div>
              <div style="font-size: 12px; color: #666; margin-top: 4px;">来源</div>
            </td>
            <td style="text-align: center; width: 25%;">
              <div style="font-size: 20px; font-weight: 700; color: #ff6b6b;">${report.cnNews.totalCount}</div>
              <div style="font-size: 12px; color: #666; margin-top: 4px;">中文</div>
            </td>
            <td style="text-align: center; width: 25%;">
              <div style="font-size: 20px; font-weight: 700; color: #667eea;">${report.intlNews.totalCount}</div>
              <div style="font-size: 12px; color: #666; margin-top: 4px;">国际</div>
            </td>
            <td style="text-align: center; width: 25%;">
              <div style="font-size: 20px; font-weight: 700; color: #667eea;">48h</div>
              <div style="font-size: 12px; color: #666; margin-top: 4px;">时间窗口</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- H5页面链接 -->
    <tr>
      <td style="padding: 20px 24px; background: #fff3e0; border-bottom: 1px solid #ffe0b2;">
        <a href="${h5Url}" style="display: block; text-align: center; padding: 12px; background: #ff9800; color: #fff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px;">
          📱 查看完整H5日报
        </a>
      </td>
    </tr>

    <!-- 中文AI要闻 -->
    ${report.cnNews.topItems.length > 0 ? `
    <tr>
      <td style="padding: 24px;">
        <h2 style="margin: 0 0 16px; font-size: 18px; color: #ff6b6b; border-left: 4px solid #ff6b6b; padding-left: 12px;">🇨🇳 中文AI要闻 Top${report.cnNews.topItems.length}</h2>
        <table cellpadding="0" cellspacing="0" border="0" width="100%">
          ${cnNewsHTML}
        </table>
      </td>
    </tr>
    ` : ''}

    <!-- 国际AI要闻 -->
    ${report.intlNews.topItems.length > 0 ? `
    <tr>
      <td style="padding: 24px;">
        <h2 style="margin: 0 0 16px; font-size: 18px; color: #667eea; border-left: 4px solid #667eea; padding-left: 12px;">🌍 国际AI要闻 Top${report.intlNews.topItems.length}</h2>
        <table cellpadding="0" cellspacing="0" border="0" width="100%">
          ${intlNewsHTML}
        </table>
      </td>
    </tr>
    ` : ''}

    <!-- 更多提示 -->
    ${(report.cnNews.moreItems.length > 0 || report.intlNews.moreItems.length > 0) ? `
    <tr>
      <td style="padding: 16px 24px; background: #f9f9f9; border-top: 1px solid #eee;">
        <p style="margin: 0; font-size: 14px; color: #666; text-align: center;">
          还有 ${report.cnNews.moreItems.length + report.intlNews.moreItems.length} 条新闻，请访问H5页面查看完整内容
        </p>
      </td>
    </tr>
    ` : ''}

    <!-- 页脚 -->
    <tr>
      <td style="padding: 24px; background: #f9f9f9; border-top: 1px solid #eee; text-align: center; font-size: 13px; color: #666;">
        <p style="margin: 0;">生成时间: ${format(new Date(report.generatedAt), 'yyyy-MM-dd HH:mm:ss')}</p>
        <p style="margin: 8px 0 0;">由 AI新闻日报 自动生成</p>
      </td>
    </tr>
  </table>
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
 * 发送邮件
 */
export async function sendEmail(
  config: EmailConfig,
  report: DailyReport,
  summaries: Map<string, string>,
  h5Url: string
): Promise<void> {
  console.log('准备发送邮件...\n');

  // 创建邮件传输器
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465, // 465使用SSL，587使用STARTTLS
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });

  const dateStr = format(new Date(report.generatedAt), 'yyyy-MM-dd');
  const subject = `【AI新闻日报】${dateStr}`;

  const html = renderEmailHTML(report, summaries, h5Url);

  try {
    // 发送邮件
    const info = await transporter.sendMail({
      from: `"${config.fromName}" <${config.user}>`,
      to: config.to,
      subject,
      html,
    });

    console.log('✓ 邮件发送成功:');
    console.log(`  收件人: ${config.to}`);
    console.log(`  主题: ${subject}`);
    console.log(`  消息ID: ${info.messageId}\n`);
  } catch (error) {
    console.error('✗ 邮件发送失败:');
    if (error instanceof Error) {
      console.error(`  错误: ${error.message}`);
      console.error(`  类型: ${error.name}`);
    }
    throw error;
  }
}

/**
 * 测试SMTP连接
 */
export async function testSMTPConnection(config: EmailConfig): Promise<boolean> {
  console.log('测试SMTP连接...\n');

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });

  try {
    await transporter.verify();
    console.log('✓ SMTP连接测试成功\n');
    return true;
  } catch (error) {
    console.error('✗ SMTP连接测试失败:');
    if (error instanceof Error) {
      console.error(`  错误: ${error.message}`);
    }
    return false;
  }
}
