/**
 * HTML 报告生成器
 * 科室绩效-医保联合异常检测系统
 *
 * 生成科室异常分析报告的 HTML 格式输出
 */

import {
  CombinedAnalysisResult,
  AnalysisSummary,
  Severity,
  ContradictionType,
} from '../types';
import * as fs from 'fs';
import * as path from 'path';

/**
 * HTML 报告生成器类
 */
export class HtmlReportGenerator {
  private template: string;

  constructor() {
    this.template = this.getHtmlTemplate();
  }

  /**
   * 生成报告标题区块
   */
  generateReportHeader(summary: AnalysisSummary): string {
    const generatedAt = new Date(summary.generatedAt).toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai',
    });
    return `
      <div class="report-header">
        <h1>🏥 科室绩效-医保联合异常检测报告</h1>
        <div class="report-meta">
          <span class="meta-item">📅 生成时间：${generatedAt}</span>
          <span class="meta-item">📊 分析周期：${summary.analysisPeriod.startMonth} 至 ${summary.analysisPeriod.endMonth}</span>
        </div>
      </div>
    `;
  }

  /**
   * 生成汇总统计区块
   */
  generateSummarySection(summary: AnalysisSummary): string {
    const anomalyRate = summary.totalDepts > 0
      ? ((summary.anomalyDepts / summary.totalDepts) * 100).toFixed(1)
      : '0.0';

    return `
      <div class="section summary-section">
        <h2>📈 汇总统计</h2>
        <div class="summary-cards">
          <div class="summary-card">
            <div class="card-value">${summary.totalDepts}</div>
            <div class="card-label">分析科室数</div>
          </div>
          <div class="summary-card warning">
            <div class="card-value">${summary.anomalyDepts}</div>
            <div class="card-label">异常科室数</div>
          </div>
          <div class="summary-card ${summary.avgRiskScore > 50 ? 'danger' : summary.avgRiskScore > 25 ? 'warning' : 'success'}">
            <div class="card-value">${summary.avgRiskScore}</div>
            <div class="card-label">平均风险评分</div>
          </div>
          <div class="summary-card">
            <div class="card-value">${anomalyRate}%</div>
            <div class="card-label">异常科室占比</div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 生成矛盾清单区块
   */
  generateContradictionSection(results: CombinedAnalysisResult[]): string {
    // 收集所有矛盾
    const allContradictions: Array<{
      deptId: string;
      deptName: string;
      month: string;
      type: ContradictionType;
      severity: Severity;
      description: string;
      recommendation: string;
      affectedMetrics: string[];
    }> = [];

    for (const result of results) {
      for (const c of result.contradictions) {
        allContradictions.push({
          deptId: result.deptId,
          deptName: result.deptName,
          month: result.month,
          type: c.type,
          severity: c.severity,
          description: c.description,
          recommendation: c.recommendation,
          affectedMetrics: c.affectedMetrics,
        });
      }
    }

    // 按严重程度排序
    const severityOrder: Record<Severity, number> = {
      [Severity.Critical]: 0,
      [Severity.High]: 1,
      [Severity.Medium]: 2,
      [Severity.Low]: 3,
    };
    allContradictions.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

    if (allContradictions.length === 0) {
      return `
        <div class="section contradiction-section">
          <h2>⚠️ 矛盾清单</h2>
          <div class="empty-state">✅ 未检测到矛盾情况</div>
        </div>
      `;
    }

    const contradictionRows = allContradictions.map((c, idx) => {
      const severityClass = this.getSeverityClass(c.severity);
      const severityLabel = this.getSeverityLabel(c.severity);
      const typeLabel = this.getContradictionTypeLabel(c.type);

      return `
        <tr class="${severityClass}">
          <td class="row-num">${idx + 1}</td>
          <td class="dept-info">
            <span class="dept-name">${c.deptName}</span>
            <span class="dept-id">(${c.deptId})</span>
          </td>
          <td class="month">${c.month}</td>
          <td class="type">${typeLabel}</td>
          <td class="severity"><span class="severity-badge ${severityClass}">${severityLabel}</span></td>
          <td class="description">${c.description}</td>
          <td class="metrics">${c.affectedMetrics.join(', ')}</td>
          <td class="recommendation">${c.recommendation}</td>
        </tr>
      `;
    }).join('');

    return `
      <div class="section contradiction-section">
        <h2>⚠️ 矛盾清单 (${allContradictions.length} 项)</h2>
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>科室</th>
              <th>月份</th>
              <th>矛盾类型</th>
              <th>严重程度</th>
              <th>描述</th>
              <th>涉及指标</th>
              <th>建议</th>
            </tr>
          </thead>
          <tbody>
            ${contradictionRows}
          </tbody>
        </table>
      </div>
    `;
  }

  /**
   * 生成统计异常区块
   */
  generateStatisticalSection(results: CombinedAnalysisResult[]): string {
    // 收集所有统计异常
    const allAnomalies: Array<{
      deptId: string;
      deptName: string;
      month: string;
      metric1: string;
      metric2: string;
      correlationType: string;
      expectedRelation: string;
      actualValue: number;
      deviation: number;
    }> = [];

    for (const result of results) {
      for (const a of result.statisticalAnomalies) {
        allAnomalies.push({
          deptId: result.deptId,
          deptName: result.deptName,
          month: result.month,
          metric1: a.metric1,
          metric2: a.metric2,
          correlationType: a.correlationType,
          expectedRelation: a.expectedRelation,
          actualValue: a.actualValue,
          deviation: a.deviation,
        });
      }
    }

    if (allAnomalies.length === 0) {
      return `
        <div class="section statistical-section">
          <h2>📉 统计异常</h2>
          <div class="empty-state">✅ 未检测到统计异常</div>
        </div>
      `;
    }

    const anomalyRows = allAnomalies.map((a, idx) => {
      const correlationIcon = a.correlationType === 'positive' ? '↗️' :
                              a.correlationType === 'negative' ? '↘️' : '➡️';

      return `
        <tr>
          <td class="row-num">${idx + 1}</td>
          <td class="dept-info">
            <span class="dept-name">${a.deptName}</span>
            <span class="dept-id">(${a.deptId})</span>
          </td>
          <td class="month">${a.month}</td>
          <td class="metrics">${a.metric1} ${correlationIcon} ${a.metric2}</td>
          <td class="expected">${a.expectedRelation}</td>
          <td class="actual">${a.actualValue.toFixed(2)}</td>
          <td class="deviation ${a.deviation > 0.5 ? 'high' : ''}">${(a.deviation * 100).toFixed(1)}%</td>
        </tr>
      `;
    }).join('');

    return `
      <div class="section statistical-section">
        <h2>📉 统计异常 (${allAnomalies.length} 项)</h2>
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>科室</th>
              <th>月份</th>
              <th>指标关系</th>
              <th>预期关系</th>
              <th>实际值</th>
              <th>偏差</th>
            </tr>
          </thead>
          <tbody>
            ${anomalyRows}
          </tbody>
        </table>
      </div>
    `;
  }

  /**
   * 生成科室明细表格
   */
  generateDetailTable(results: CombinedAnalysisResult[]): string {
    if (results.length === 0) {
      return `
        <div class="section detail-section">
          <h2>📋 科室明细</h2>
          <div class="empty-state">无分析数据</div>
        </div>
      `;
    }

    const detailRows = results.map((r, idx) => {
      const riskClass = r.riskScore > 70 ? 'critical' :
                        r.riskScore > 50 ? 'high' :
                        r.riskScore > 25 ? 'medium' : 'low';

      const contradictionCount = r.contradictions.length;
      const anomalyCount = r.statisticalAnomalies.length;

      return `
        <tr class="risk-${riskClass}">
          <td class="row-num">${idx + 1}</td>
          <td class="dept-info">
            <span class="dept-name">${r.deptName}</span>
            <span class="dept-id">${r.deptId}</span>
          </td>
          <td class="month">${r.month}</td>
          <td class="risk-score">
            <div class="score-bar">
              <div class="score-fill ${riskClass}" style="width: ${r.riskScore}%"></div>
            </div>
            <span class="score-value">${r.riskScore}</span>
          </td>
          <td class="contradiction-count ${contradictionCount > 0 ? 'has-issues' : ''}">
            ${contradictionCount}
          </td>
          <td class="anomaly-count ${anomalyCount > 0 ? 'has-issues' : ''}">
            ${anomalyCount}
          </td>
          <td class="contradiction-list">
            ${r.contradictions.length > 0
              ? r.contradictions.map(c => `<span class="tag ${this.getSeverityClass(c.severity)}">${this.getContradictionTypeLabel(c.type)}</span>`).join('')
              : '<span class="tag success">正常</span>'
            }
          </td>
        </tr>
      `;
    }).join('');

    return `
      <div class="section detail-section">
        <h2>📋 科室明细 (${results.length} 条记录)</h2>
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>科室</th>
              <th>月份</th>
              <th>风险评分</th>
              <th>矛盾数</th>
              <th>统计异常</th>
              <th>矛盾类型</th>
            </tr>
          </thead>
          <tbody>
            ${detailRows}
          </tbody>
        </table>
      </div>
    `;
  }

  /**
   * 生成完整HTML报告
   */
  generateFullReport(
    results: CombinedAnalysisResult[],
    summary: AnalysisSummary,
    outputPath: string
  ): void {
    const reportContent = this.template
      .replace('{{HEADER}}', this.generateReportHeader(summary))
      .replace('{{SUMMARY}}', this.generateSummarySection(summary))
      .replace('{{CONTRADICTIONS}}', this.generateContradictionSection(results))
      .replace('{{STATISTICAL}}', this.generateStatisticalSection(results))
      .replace('{{DETAILS}}', this.generateDetailTable(results));

    // 确保目录存在
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(outputPath, reportContent, 'utf-8');
    console.log(`[HtmlReportGenerator] 报告已生成: ${outputPath}`);
  }

  /**
   * 获取严重程度 CSS 类名
   */
  private getSeverityClass(severity: Severity): string {
    const map: Record<Severity, string> = {
      [Severity.Critical]: 'critical',
      [Severity.High]: 'high',
      [Severity.Medium]: 'medium',
      [Severity.Low]: 'low',
    };
    return map[severity] || 'low';
  }

  /**
   * 获取严重程度标签
   */
  private getSeverityLabel(severity: Severity): string {
    const map: Record<Severity, string> = {
      [Severity.Critical]: '危急',
      [Severity.High]: '高',
      [Severity.Medium]: '中',
      [Severity.Low]: '低',
    };
    return map[severity] || '低';
  }

  /**
   * 获取矛盾类型标签
   */
  private getContradictionTypeLabel(type: ContradictionType): string {
    const map: Record<ContradictionType, string> = {
      [ContradictionType.PerformanceGoodButDeductionHigh]: '绩效达标但高扣款',
      [ContradictionType.DrugRatioHighButMaterialNormal]: '药占高但耗材正常',
      [ContradictionType.CMIRisingButDeductionIncreasing]: 'CMI升但扣款增',
      [ContradictionType.BedUtilHighButRevenueLow]: '床位高但收入低',
      [ContradictionType.ExpenseAbnormalSpike]: '支出异常波动',
    };
    return map[type] || type;
  }

  /**
   * 获取HTML模板
   */
  private getHtmlTemplate(): string {
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>科室绩效-医保联合异常检测报告</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB',
                   'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif;
      background: #f5f7fa;
      color: #333;
      line-height: 1.6;
      padding: 20px;
    }

    .container {
      max-width: 1400px;
      margin: 0 auto;
      background: #fff;
      border-radius: 8px;
      box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
      overflow: hidden;
    }

    .report-header {
      background: linear-gradient(135deg, #1a73e8 0%, #0d47a1 100%);
      color: #fff;
      padding: 32px;
    }

    .report-header h1 {
      font-size: 28px;
      margin-bottom: 16px;
      font-weight: 600;
    }

    .report-meta {
      display: flex;
      gap: 24px;
      flex-wrap: wrap;
      font-size: 14px;
      opacity: 0.9;
    }

    .meta-item {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .section {
      padding: 24px 32px;
      border-bottom: 1px solid #eee;
    }

    .section:last-child {
      border-bottom: none;
    }

    .section h2 {
      font-size: 18px;
      color: #1a73e8;
      margin-bottom: 16px;
      padding-bottom: 8px;
      border-bottom: 2px solid #e8f0fe;
    }

    /* Summary Cards */
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 16px;
    }

    .summary-card {
      background: #f8f9fa;
      border-radius: 8px;
      padding: 20px;
      text-align: center;
      border: 1px solid #e8eaed;
      transition: transform 0.2s;
    }

    .summary-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    }

    .summary-card .card-value {
      font-size: 32px;
      font-weight: 700;
      color: #1a73e8;
      margin-bottom: 4px;
    }

    .summary-card.warning .card-value { color: #f9a825; }
    .summary-card.danger .card-value { color: #ea4335; }
    .summary-card.success .card-value { color: #34a853; }

    .summary-card .card-label {
      font-size: 14px;
      color: #5f6368;
    }

    /* Data Tables */
    .data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
      background: #fff;
    }

    .data-table thead {
      background: #f8f9fa;
    }

    .data-table th {
      padding: 12px 8px;
      text-align: left;
      font-weight: 600;
      color: #5f6368;
      border-bottom: 2px solid #e8eaed;
      white-space: nowrap;
    }

    .data-table td {
      padding: 10px 8px;
      border-bottom: 1px solid #eee;
      vertical-align: top;
    }

    .data-table tbody tr:hover {
      background: #f8f9fa;
    }

    .data-table .row-num {
      color: #9aa0a6;
      width: 40px;
      text-align: center;
    }

    .dept-info {
      white-space: nowrap;
    }

    .dept-info .dept-name {
      font-weight: 600;
      color: #202124;
    }

    .dept-info .dept-id {
      color: #9aa0a6;
      font-size: 12px;
    }

    .month {
      white-space: nowrap;
      color: #5f6368;
    }

    .severity-badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 600;
    }

    .severity-badge.critical,
    tr.critical {
      background: #fce8e6;
    }

    .severity-badge.high,
    tr.high {
      background: #feebea;
    }

    .severity-badge.medium,
    tr.medium {
      background: #fff4e5;
    }

    .severity-badge.low,
    tr.low {
      background: #e8f5e9;
    }

    .metrics {
      max-width: 200px;
      font-size: 12px;
      color: #5f6368;
    }

    .recommendation {
      max-width: 250px;
      font-size: 12px;
      color: #5f6368;
    }

    .description {
      max-width: 250px;
      font-size: 12px;
    }

    .deviation.high {
      color: #ea4335;
      font-weight: 600;
    }

    .expected {
      font-size: 12px;
      color: #5f6368;
      max-width: 180px;
    }

    .actual {
      font-weight: 600;
      color: #1a73e8;
    }

    /* Risk Score */
    .risk-score {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .score-bar {
      width: 80px;
      height: 8px;
      background: #e8eaed;
      border-radius: 4px;
      overflow: hidden;
    }

    .score-fill {
      height: 100%;
      border-radius: 4px;
      transition: width 0.3s;
    }

    .score-fill.low { background: #34a853; }
    .score-fill.medium { background: #f9a825; }
    .score-fill.high { background: #ea4335; }
    .score-fill.critical { background: #b31412; }

    .score-value {
      font-weight: 600;
      min-width: 30px;
    }

    .contradiction-count.has-issues,
    .anomaly-count.has-issues {
      color: #ea4335;
      font-weight: 600;
    }

    .contradiction-list {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }

    .tag {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 3px;
      font-size: 11px;
      white-space: nowrap;
    }

    .tag.success {
      background: #e8f5e9;
      color: #34a853;
    }

    .tag.critical { background: #fce8e6; color: #b31412; }
    .tag.high { background: #feebea; color: #c5221f; }
    .tag.medium { background: #fff4e5; color: #e37400; }
    .tag.low { background: #e8f5e9; color: #34a853; }

    /* Empty State */
    .empty-state {
      text-align: center;
      padding: 40px 20px;
      color: #5f6368;
      font-size: 14px;
    }

    /* Footer */
    .report-footer {
      background: #f8f9fa;
      padding: 16px 32px;
      text-align: center;
      color: #9aa0a6;
      font-size: 12px;
    }

    /* Responsive */
    @media (max-width: 768px) {
      body {
        padding: 10px;
      }

      .section {
        padding: 16px;
      }

      .report-header {
        padding: 20px;
      }

      .report-header h1 {
        font-size: 20px;
      }

      .data-table {
        font-size: 12px;
      }

      .data-table th,
      .data-table td {
        padding: 8px 4px;
      }

      .summary-cards {
        grid-template-columns: repeat(2, 1fr);
      }
    }
  </style>
</head>
<body>
  <div class="container">
    {{HEADER}}

    {{SUMMARY}}

    {{CONTRADICTIONS}}

    {{STATISTICAL}}

    {{DETAILS}}

    <div class="report-footer">
      <p>本报告由「科室绩效-医保联合异常检测系统」自动生成</p>
      <p>仅供内部管理参考，不作为医疗决策依据</p>
    </div>
  </div>
</body>
</html>`;
  }
}

// 导出单例
export const htmlReportGenerator = new HtmlReportGenerator();

export default HtmlReportGenerator;
