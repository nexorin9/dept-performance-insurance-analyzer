/**
 * 主入口文件
 * 科室绩效-医保联合异常检测系统
 *
 * 导出所有核心模块，提供主程序入口
 */

// 类型定义
export {
  // 枚举
  DataFormat,
  ContradictionType,
  Severity,
  // 接口
  DeptPerformanceData,
  MedicalInsuranceDeduction,
  DrugAndMaterialUsage,
  Contradiction,
  StatisticalAnomaly,
  CombinedAnalysisResult,
  ContradictionRule,
  DataIntegrityResult,
  ThresholdConfig,
  AnalysisSummary,
  ContradictionExportRecord,
  StatisticalAnomalyExportRecord,
} from './types';

// 数据加载器
export { CombinedDataLoader } from './loaders/combinedLoader';
export { loadPerformanceData } from './loaders/performanceLoader';
export { loadInsuranceData } from './loaders/insuranceLoader';
export { loadMaterialsData } from './loaders/materialsLoader';

// 规则引擎
export { contradictionRules } from './engine/contradictionRules';
export { ContradictionDetector } from './engine/contradictionDetector';
export { StatisticalAnalyzer } from './engine/statisticalAnalyzer';
export { ComprehensiveAnalyzer, comprehensiveAnalyzer } from './engine/comprehensiveAnalyzer';

// 报告生成器
export { HtmlReportGenerator, htmlReportGenerator } from './reports/htmlReportGenerator';
export { CsvExporter, csvExporter } from './reports/csvExporter';

// CLI
export { runCLI } from './cli';

// 配置
export {
  RulesConfig,
  loadThresholdConfig,
  loadRulesConfig,
  reloadRulesConfig,
  getDefaultThresholds,
  getCachedConfig,
  isConfigLoaded,
} from './config';
export { default as contradictionThresholds } from './config/contradictionThresholds.json';

// 主程序入口
import * as fs from 'fs';
import * as path from 'path';
import { runCLI } from './cli';
import { CombinedDataLoader } from './loaders/combinedLoader';
import { ComprehensiveAnalyzer } from './engine/comprehensiveAnalyzer';
import { HtmlReportGenerator } from './reports/htmlReportGenerator';
import { CsvExporter } from './reports/csvExporter';
import { CombinedAnalysisResult } from './types';

/**
 * 主程序入口函数
 * 整合数据加载→异常分析→报告生成的完整流程
 */
export async function main(args: string[]): Promise<void> {
  // 使用 CLI 的 runCLI 函数处理参数解析和命令执行
  runCLI(args);
}

/**
 * 独立运行分析流程（供其他模块调用）
 */
export async function runAnalysis(
  dataDir: string,
  outputDir: string = 'output'
): Promise<CombinedAnalysisResult[]> {
  const loader = new CombinedDataLoader();
  const analyzer = new ComprehensiveAnalyzer();

  // 扫描数据目录
  const performanceDir = path.join(dataDir, 'performance');
  const insuranceDir = path.join(dataDir, 'insurance');
  const materialsDir = path.join(dataDir, 'materials');

  // 加载数据
  const performanceFiles = fs.existsSync(performanceDir)
    ? fs.readdirSync(performanceDir).filter(f => /\.(csv|json|xlsx|xls)$/i.test(f))
    : [];
  const insuranceFiles = fs.existsSync(insuranceDir)
    ? fs.readdirSync(insuranceDir).filter(f => /\.(csv|json|xlsx|xls)$/i.test(f))
    : [];
  const materialsFiles = fs.existsSync(materialsDir)
    ? fs.readdirSync(materialsDir).filter(f => /\.(csv|json|xlsx|xls)$/i.test(f))
    : [];

  // 加载所有数据
  const { loadPerformanceData } = await import('./loaders/performanceLoader');
  const { loadInsuranceData } = await import('./loaders/insuranceLoader');
  const { loadMaterialsData } = await import('./loaders/materialsLoader');

  const performanceData = [];
  const insuranceData = [];
  const materialsData = [];

  for (const file of performanceFiles) {
    const data = await loadPerformanceData(path.join(performanceDir, file));
    performanceData.push(...data);
  }

  for (const file of insuranceFiles) {
    const data = await loadInsuranceData(path.join(insuranceDir, file));
    insuranceData.push(...data);
  }

  for (const file of materialsFiles) {
    const data = await loadMaterialsData(path.join(materialsDir, file));
    materialsData.push(...data);
  }

  // 执行分析
  const results = analyzer.analyzeAll(performanceData, insuranceData, materialsData);

  // 确保输出目录存在
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // 保存结果
  const outputPath = path.join(outputDir, 'results.json');
  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2), 'utf-8');

  return results;
}

/**
 * 生成报告
 */
export async function generateReport(
  resultsPath: string,
  outputDir: string = 'reports'
): Promise<string> {
  const results: CombinedAnalysisResult[] = JSON.parse(
    fs.readFileSync(resultsPath, 'utf-8')
  );

  const analyzer = new ComprehensiveAnalyzer();
  const summary = analyzer.generateSummary(results);

  const reportGenerator = new HtmlReportGenerator();
  const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const reportPath = path.join(outputDir, `analysis-report-${timestamp}.html`);

  reportGenerator.generateFullReport(results, summary, reportPath);

  return reportPath;
}

// 如果是直接运行此文件
if (require.main === module) {
  main(process.argv);
}
