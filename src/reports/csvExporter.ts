/**
 * CSV 导出器
 * 科室绩效-医保联合异常检测系统
 *
 * 导出科室异常分析结果的 CSV 格式输出
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  CombinedAnalysisResult,
  Contradiction,
  StatisticalAnomaly,
  ContradictionType,
  Severity,
} from '../types';

/**
 * CSV 导出器类
 */
export class CsvExporter {
  /**
   * 导出矛盾清单为 CSV
   * @param results 分析结果数组
   * @param outputPath 输出文件路径
   */
  exportContradictionsCsv(results: CombinedAnalysisResult[], outputPath: string): void {
    const headers = [
      '科室ID',
      '科室名称',
      '月份',
      '矛盾类型',
      '严重程度',
      '描述',
      '涉及指标',
      '建议',
    ];

    const rows: string[][] = [];

    for (const result of results) {
      for (const c of result.contradictions) {
        rows.push([
          result.deptId,
          result.deptName,
          result.month,
          this.getContradictionTypeLabel(c.type),
          this.getSeverityLabel(c.severity),
          c.description,
          c.affectedMetrics.join('; '),
          c.recommendation,
        ]);
      }
    }

    this.writeCsvFile(outputPath, headers, rows);
    console.log(`[CsvExporter] 矛盾清单已导出: ${outputPath} (${rows.length} 条记录)`);
  }

  /**
   * 导出统计异常清单为 CSV
   * @param results 分析结果数组
   * @param outputPath 输出文件路径
   */
  exportStatisticalAnomaliesCsv(results: CombinedAnalysisResult[], outputPath: string): void {
    const headers = [
      '科室ID',
      '科室名称',
      '月份',
      '指标1',
      '指标2',
      '相关性类型',
      '预期关系',
      '实际值',
      '偏差程度',
    ];

    const rows: string[][] = [];

    for (const result of results) {
      for (const a of result.statisticalAnomalies) {
        rows.push([
          result.deptId,
          result.deptName,
          result.month,
          a.metric1,
          a.metric2,
          this.getCorrelationTypeLabel(a.correlationType),
          a.expectedRelation,
          a.actualValue.toString(),
          (a.deviation * 100).toFixed(2) + '%',
        ]);
      }
    }

    this.writeCsvFile(outputPath, headers, rows);
    console.log(`[CsvExporter] 统计异常清单已导出: ${outputPath} (${rows.length} 条记录)`);
  }

  /**
   * 导出完整分析结果为 CSV
   * @param results 分析结果数组
   * @param outputPath 输出文件路径
   */
  exportFullAnalysisCsv(results: CombinedAnalysisResult[], outputPath: string): void {
    const headers = [
      '科室ID',
      '科室名称',
      '月份',
      '风险评分',
      '矛盾数量',
      '统计异常数量',
      '矛盾类型列表',
      '严重程度列表',
      '矛盾描述',
      '统计异常详情',
    ];

    const rows: string[][] = [];

    for (const result of results) {
      const contradictionTypes = result.contradictions.map(c => this.getContradictionTypeLabel(c.type));
      const severities = result.contradictions.map(c => this.getSeverityLabel(c.severity));
      const contradictionDescs = result.contradictions.map(c => c.description);
      const anomalyDetails = result.statisticalAnomalies.map(
        a => `${a.metric1} ${a.correlationType === 'positive' ? '↑' : a.correlationType === 'negative' ? '↓' : '→'} ${a.metric2}: ${a.expectedRelation}`
      );

      rows.push([
        result.deptId,
        result.deptName,
        result.month,
        result.riskScore.toString(),
        result.contradictions.length.toString(),
        result.statisticalAnomalies.length.toString(),
        contradictionTypes.join('; '),
        severities.join('; '),
        contradictionDescs.join('; '),
        anomalyDetails.join('; '),
      ]);
    }

    this.writeCsvFile(outputPath, headers, rows);
    console.log(`[CsvExporter] 完整分析结果已导出: ${outputPath} (${rows.length} 条记录)`);
  }

  /**
   * 导出科室汇总为 CSV
   * @param results 分析结果数组
   * @param outputPath 输出文件路径
   */
  exportDeptSummaryCsv(results: CombinedAnalysisResult[], outputPath: string): void {
    // 按科室汇总（取风险评分最高的月份）
    const deptMap = new Map<string, CombinedAnalysisResult>();

    for (const result of results) {
      const existing = deptMap.get(result.deptId);
      if (!existing || result.riskScore > existing.riskScore) {
        deptMap.set(result.deptId, result);
      }
    }

    const headers = [
      '科室ID',
      '科室名称',
      '风险评分',
      '风险等级',
      '矛盾数量',
      '统计异常数量',
      '高风险月份',
      '主要矛盾类型',
      '主要建议',
    ];

    const rows: string[][] = [];

    for (const [deptId, result] of deptMap) {
      const riskLevel = this.getRiskLevel(result.riskScore);
      const topContradictionType = result.contradictions.length > 0
        ? this.getContradictionTypeLabel(result.contradictions[0].type)
        : '无';
      const topRecommendation = result.contradictions.length > 0
        ? result.contradictions[0].recommendation
        : '继续保持';

      rows.push([
        deptId,
        result.deptName,
        result.riskScore.toString(),
        riskLevel,
        result.contradictions.length.toString(),
        result.statisticalAnomalies.length.toString(),
        result.month,
        topContradictionType,
        topRecommendation,
      ]);
    }

    // 按风险评分降序排序
    rows.sort((a, b) => parseInt(b[2]) - parseInt(a[2]));

    this.writeCsvFile(outputPath, headers, rows);
    console.log(`[CsvExporter] 科室汇总已导出: ${outputPath} (${rows.length} 个科室)`);
  }

  /**
   * 写入 CSV 文件（带 UTF-8 BOM，支持 Excel 打开）
   */
  private writeCsvFile(filePath: string, headers: string[], rows: string[][]): void {
    // 确保目录存在
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // 构建 CSV 内容
    const BOM = '\uFEFF'; // UTF-8 BOM for Excel compatibility
    const lines: string[] = [];

    // 添加表头
    lines.push(headers.map(h => this.escapeCsvField(h)).join(','));

    // 添加数据行
    for (const row of rows) {
      lines.push(row.map(field => this.escapeCsvField(field)).join(','));
    }

    // 写入文件（带 BOM）
    const content = BOM + lines.join('\r\n');
    fs.writeFileSync(filePath, content, 'utf-8');
  }

  /**
   * 转义 CSV 字段（处理包含逗号、引号、换行的内容）
   */
  private escapeCsvField(field: string): string {
    if (field === null || field === undefined) {
      return '';
    }

    const str = String(field);

    // 如果字段包含逗号、引号或换行，需要用双引号包裹
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      // 双引号转义：双引号替换为两个双引号
      return '"' + str.replace(/"/g, '""') + '"';
    }

    return str;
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
    return map[type] || String(type);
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
    return map[severity] || String(severity);
  }

  /**
   * 获取相关性类型标签
   */
  private getCorrelationTypeLabel(type: 'positive' | 'negative' | 'none'): string {
    const map: Record<string, string> = {
      'positive': '正相关',
      'negative': '负相关',
      'none': '无相关',
    };
    return map[type] || String(type);
  }

  /**
   * 获取风险等级
   */
  private getRiskLevel(score: number): string {
    if (score >= 70) return '高风险';
    if (score >= 50) return '中风险';
    if (score >= 25) return '低风险';
    return '正常';
  }
}

// 导出单例
export const csvExporter = new CsvExporter();

export default CsvExporter;
