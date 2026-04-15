/**
 * CLI 交互工具
 * 科室绩效-医保联合异常检测系统
 *
 * 提供命令行接口，支持分析、报告生成、CSV导出和交互式查询
 */

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import * as path from 'path';
import { CombinedDataLoader } from '../loaders/combinedLoader';
import { ComprehensiveAnalyzer } from '../engine/comprehensiveAnalyzer';
import { HtmlReportGenerator } from '../reports/htmlReportGenerator';
import { CsvExporter } from '../reports/csvExporter';
import { CombinedAnalysisResult, DeptPerformanceData, MedicalInsuranceDeduction, DrugAndMaterialUsage } from '../types';
import { loadPerformanceData } from '../loaders/performanceLoader';
import { loadInsuranceData } from '../loaders/insuranceLoader';
import { loadMaterialsData } from '../loaders/materialsLoader';

// 创建 CLI 程序
const program = new Command();

/**
 * 扫描目录下的所有数据文件
 */
function scanDataDirectory(dataDir: string): {
  performanceFiles: string[];
  insuranceFiles: string[];
  materialsFiles: string[];
} {
  const performanceDir = path.join(dataDir, 'performance');
  const insuranceDir = path.join(dataDir, 'insurance');
  const materialsDir = path.join(dataDir, 'materials');

  const performanceFiles = fs.existsSync(performanceDir)
    ? fs.readdirSync(performanceDir).filter(f => /\.(csv|json|xlsx|xls)$/i.test(f)).map(f => path.join(performanceDir, f))
    : [];

  const insuranceFiles = fs.existsSync(insuranceDir)
    ? fs.readdirSync(insuranceDir).filter(f => /\.(csv|json|xlsx|xls)$/i.test(f)).map(f => path.join(insuranceDir, f))
    : [];

  const materialsFiles = fs.existsSync(materialsDir)
    ? fs.readdirSync(materialsDir).filter(f => /\.(csv|json|xlsx|xls)$/i.test(f)).map(f => path.join(materialsDir, f))
    : [];

  return { performanceFiles, insuranceFiles, materialsFiles };
}

/**
 * 加载目录下的所有数据文件
 */
async function loadAllDataFromDirectory(dataDir: string): Promise<{
  performanceData: DeptPerformanceData[];
  insuranceData: MedicalInsuranceDeduction[];
  materialsData: DrugAndMaterialUsage[];
}> {
  const { performanceFiles, insuranceFiles, materialsFiles } = scanDataDirectory(dataDir);

  const performanceData: DeptPerformanceData[] = [];
  const insuranceData: MedicalInsuranceDeduction[] = [];
  const materialsData: DrugAndMaterialUsage[] = [];

  // 并行加载所有绩效数据文件
  for (const file of performanceFiles) {
    try {
      const data = await loadPerformanceData(file);
      performanceData.push(...data);
    } catch (err) {
      console.warn(chalk.yellow(`⚠️  加载绩效数据失败 ${file}: ${(err as Error).message}`));
    }
  }

  // 并行加载所有医保数据文件
  for (const file of insuranceFiles) {
    try {
      const data = await loadInsuranceData(file);
      insuranceData.push(...data);
    } catch (err) {
      console.warn(chalk.yellow(`⚠️  加载医保扣款数据失败 ${file}: ${(err as Error).message}`));
    }
  }

  // 并行加载所有耗材数据文件
  for (const file of materialsFiles) {
    try {
      const data = await loadMaterialsData(file);
      materialsData.push(...data);
    } catch (err) {
      console.warn(chalk.yellow(`⚠️  加载药品耗材数据失败 ${file}: ${(err as Error).message}`));
    }
  }

  return { performanceData, insuranceData, materialsData };
}

/**
 * 验证数据完整性
 */
function validateIntegrity(
  performanceData: DeptPerformanceData[],
  insuranceData: MedicalInsuranceDeduction[],
  materialsData: DrugAndMaterialUsage[]
): { isValid: boolean; missingDepts: string[]; missingMonths: string[]; errors: string[] } {
  const errors: string[] = [];
  const missingDepts: string[] = [];
  const missingMonths: string[] = [];

  // 获取各数据源的 deptId 和 month 集合
  const perfDepts = new Set(performanceData.map(p => p.deptId));
  const perfMonths = new Set(performanceData.map(p => p.month));

  const insuranceDepts = new Set(insuranceData.map(i => i.deptId));
  const insuranceMonths = new Set(insuranceData.map(i => i.month));

  const materialsDepts = new Set(materialsData.map(m => m.deptId));
  const materialsMonths = new Set(materialsData.map(m => m.month));

  // 检查数据是否为空
  if (performanceData.length === 0) errors.push('绩效数据为空');
  if (insuranceData.length === 0) errors.push('医保扣款数据为空');
  if (materialsData.length === 0) errors.push('药品耗材数据为空');

  // 检查科室ID是否一致
  const allDepts = new Set([...perfDepts, ...insuranceDepts, ...materialsDepts]);
  for (const deptId of allDepts) {
    const inPerf = perfDepts.has(deptId);
    const inIns = insuranceDepts.has(deptId);
    const inMat = materialsDepts.has(deptId);

    if (!inPerf || !inIns || !inMat) {
      const missing: string[] = [];
      if (!inPerf) missing.push('绩效');
      if (!inIns) missing.push('医保');
      if (!inMat) missing.push('药品耗材');
      missingDepts.push(`${deptId} (缺: ${missing.join(', ')})`);
    }
  }

  // 检查月份是否一致
  const allMonths = new Set([...perfMonths, ...insuranceMonths, ...materialsMonths]);
  for (const month of allMonths) {
    const inPerf = perfMonths.has(month);
    const inIns = insuranceMonths.has(month);
    const inMat = materialsMonths.has(month);

    if (!inPerf || !inIns || !inMat) {
      const missing: string[] = [];
      if (!inPerf) missing.push('绩效');
      if (!inIns) missing.push('医保');
      if (!inMat) missing.push('药品耗材');
      missingMonths.push(`${month} (缺: ${missing.join(', ')})`);
    }
  }

  return {
    isValid: errors.length === 0 && missingDepts.length === 0 && missingMonths.length === 0,
    missingDepts,
    missingMonths,
    errors,
  };
}

/**
 * 分析命令 - 加载数据并执行分析
 */
async function analyzeCommand(dataDir: string, options: { output?: string }): Promise<void> {
  console.log(chalk.blue('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.blue('  科室绩效-医保联合异常检测系统'));
  console.log(chalk.blue('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log();

  try {
    // 扫描数据目录
    console.log(chalk.cyan('📂 加载数据...'));

    const { performanceData, insuranceData, materialsData } = await loadAllDataFromDirectory(dataDir);

    console.log(chalk.green(`✅ 数据加载完成`));
    console.log(`   - 绩效数据: ${performanceData.length} 条`);
    console.log(`   - 医保扣款: ${insuranceData.length} 条`);
    console.log(`   - 药品耗材: ${materialsData.length} 条`);
    console.log();

    // 检查数据完整性
    const integrity = validateIntegrity(performanceData, insuranceData, materialsData);
    if (!integrity.isValid) {
      console.log(chalk.yellow('⚠️  数据完整性警告:'));
      if (integrity.missingDepts.length > 0) {
        console.log(`   - 缺失科室: ${integrity.missingDepts.slice(0, 5).join(', ')}${integrity.missingDepts.length > 5 ? '...' : ''}`);
      }
      if (integrity.missingMonths.length > 0) {
        console.log(`   - 缺失月份: ${integrity.missingMonths.slice(0, 5).join(', ')}${integrity.missingMonths.length > 5 ? '...' : ''}`);
      }
      console.log();
    }

    // 执行分析
    console.log(chalk.cyan('🔍 执行异常检测...'));

    const analyzer = new ComprehensiveAnalyzer();
    const results = analyzer.analyzeAll(performanceData, insuranceData, materialsData);

    console.log(chalk.green(`✅ 分析完成`));
    console.log(`   - 分析记录: ${results.length} 条`);

    // 统计结果
    const anomalyCount = results.filter(r => r.riskScore > 0).length;
    const highRiskCount = results.filter(r => r.riskScore >= 70).length;
    const contradictionCount = results.reduce((sum, r) => sum + r.contradictions.length, 0);
    const statisticalCount = results.reduce((sum, r) => sum + r.statisticalAnomalies.length, 0);

    console.log();
    console.log(chalk.yellow('📊 分析结果统计:'));
    console.log(`   - 异常科室: ${anomalyCount} 个`);
    console.log(`   - 高风险科室: ${highRiskCount} 个`);
    console.log(`   - 矛盾检测: ${contradictionCount} 项`);
    console.log(`   - 统计异常: ${statisticalCount} 项`);
    console.log();

    // 获取高风险科室 TOP 10
    const topAnomalies = analyzer.getTopAnomalies(results, 10);
    if (topAnomalies.length > 0) {
      console.log(chalk.red('🚨 高风险科室 TOP 10:'));
      topAnomalies.forEach((r, idx) => {
        const riskLevel = r.riskScore >= 70 ? '高风险' : r.riskScore >= 50 ? '中风险' : '低风险';
        const riskColor = r.riskScore >= 70 ? chalk.red : r.riskScore >= 50 ? chalk.yellow : chalk.green;
        console.log(`   ${idx + 1}. ${r.deptName} (${r.deptId}) - ${riskColor(`风险评分: ${r.riskScore}`)} ${riskLevel}`);
        if (r.contradictions.length > 0) {
          console.log(`      矛盾: ${r.contradictions.map(c => c.type).join(', ')}`);
        }
      });
      console.log();
    }

    // 保存结果
    const outputDir = options.output || 'output';
    const outputPath = path.join(outputDir, 'results.json');
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    fs.writeFileSync(outputPath, JSON.stringify(results, null, 2), 'utf-8');
    console.log(chalk.green(`💾 分析结果已保存: ${outputPath}`));

    console.log();
    console.log(chalk.blue('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
    console.log(chalk.blue('  分析完成'));
    console.log(chalk.blue('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  } catch (error) {
    console.error(chalk.red(`❌ 分析失败: ${(error as Error).message}`));
    process.exit(1);
  }
}

/**
 * 报告命令 - 生成 HTML 报告
 */
async function reportCommand(resultsFile: string, options: { output?: string }): Promise<void> {
  console.log(chalk.blue('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.blue('  生成 HTML 报告'));
  console.log(chalk.blue('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log();

  try {
    // 加载分析结果
    if (!fs.existsSync(resultsFile)) {
      throw new Error(`结果文件不存在: ${resultsFile}`);
    }

    const results: CombinedAnalysisResult[] = JSON.parse(
      fs.readFileSync(resultsFile, 'utf-8')
    );

    console.log(chalk.green(`✅ 加载分析结果: ${results.length} 条`));
    console.log();

    // 生成汇总
    const analyzer = new ComprehensiveAnalyzer();
    const summary = analyzer.generateSummary(results);

    console.log(chalk.cyan('📊 分析汇总:'));
    console.log(`   - 科室总数: ${summary.totalDepts}`);
    console.log(`   - 异常科室: ${summary.anomalyDepts}`);
    console.log(`   - 平均风险评分: ${summary.avgRiskScore}`);
    console.log(`   - 分析周期: ${summary.analysisPeriod.startMonth} 至 ${summary.analysisPeriod.endMonth}`);
    console.log();

    // 生成 HTML 报告
    console.log(chalk.cyan('📝 生成 HTML 报告...'));

    const reportGenerator = new HtmlReportGenerator();
    const outputDir = options.output || 'reports';
    const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const reportPath = path.join(outputDir, `analysis-report-${timestamp}.html`);

    reportGenerator.generateFullReport(results, summary, reportPath);

    console.log(chalk.green(`✅ 报告已生成: ${reportPath}`));
    console.log();
    console.log(chalk.blue('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  } catch (error) {
    console.error(chalk.red(`❌ 生成报告失败: ${(error as Error).message}`));
    process.exit(1);
  }
}

/**
 * 导出命令 - 导出 CSV 清单
 */
async function exportCommand(resultsFile: string, options: { output?: string }): Promise<void> {
  console.log(chalk.blue('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.blue('  导出 CSV 清单'));
  console.log(chalk.blue('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log();

  try {
    // 加载分析结果
    if (!fs.existsSync(resultsFile)) {
      throw new Error(`结果文件不存在: ${resultsFile}`);
    }

    const results: CombinedAnalysisResult[] = JSON.parse(
      fs.readFileSync(resultsFile, 'utf-8')
    );

    console.log(chalk.green(`✅ 加载分析结果: ${results.length} 条`));
    console.log();

    // 确保输出目录存在
    const outputDir = options.output || 'data/export';
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // 导出 CSV
    const exporter = new CsvExporter();

    console.log(chalk.cyan('📤 导出 CSV 文件...'));

    exporter.exportContradictionsCsv(results, path.join(outputDir, 'contradictions.csv'));
    exporter.exportStatisticalAnomaliesCsv(results, path.join(outputDir, 'statistical_anomalies.csv'));
    exporter.exportFullAnalysisCsv(results, path.join(outputDir, 'full_analysis.csv'));
    exporter.exportDeptSummaryCsv(results, path.join(outputDir, 'dept_summary.csv'));

    console.log();
    console.log(chalk.green(`✅ CSV 文件已导出到: ${outputDir}`));
    console.log(`   - contradictions.csv (矛盾清单)`);
    console.log(`   - statistical_anomalies.csv (统计异常)`);
    console.log(`   - full_analysis.csv (完整分析)`);
    console.log(`   - dept_summary.csv (科室汇总)`);
    console.log();
    console.log(chalk.blue('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  } catch (error) {
    console.error(chalk.red(`❌ 导出失败: ${(error as Error).message}`));
    process.exit(1);
  }
}

/**
 * 交互式查询
 */
async function interactiveCommand(): Promise<void> {
  console.log(chalk.blue('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.blue('  科室绩效-医保联合异常检测系统'));
  console.log(chalk.blue('  交互式查询模式'));
  console.log(chalk.blue('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log();
  console.log(chalk.yellow('提示: 此模式需要先加载数据进行分析'));
  console.log(chalk.yellow('请使用 analyze 命令先执行分析'));
  console.log();
  console.log(chalk.cyan('可用命令:'));
  console.log('  analyze <data-dir>    - 加载数据并执行分析');
  console.log('  report <results-file>  - 生成 HTML 报告');
  console.log('  export <results-file>  - 导出 CSV 清单');
  console.log('  help                   - 显示帮助');
  console.log('  exit                   - 退出');
  console.log();
}

/**
 * 运行 CLI
 */
export function runCLI(args: string[]): void {
  // 配置程序信息
  program
    .name('dept-analyzer')
    .description('科室绩效-医保联合异常检测系统 - CLI 工具')
    .version('1.0.0');

  // analyze 命令
  program
    .command('analyze')
    .description('加载数据并执行异常分析')
    .argument('<data-dir>', '数据目录路径')
    .option('-o, --output <output-dir>', '输出目录', 'output')
    .action(async (dataDir: string, options: { output?: string }) => {
      await analyzeCommand(dataDir, options);
    });

  // report 命令
  program
    .command('report')
    .description('生成 HTML 报告')
    .argument('<results-file>', '分析结果 JSON 文件路径')
    .option('-o, --output <output-dir>', '输出目录', 'reports')
    .action(async (resultsFile: string, options: { output?: string }) => {
      await reportCommand(resultsFile, options);
    });

  // export 命令
  program
    .command('export')
    .description('导出 CSV 清单')
    .argument('<results-file>', '分析结果 JSON 文件路径')
    .option('-o, --output <output-dir>', '输出目录', 'data/export')
    .action(async (resultsFile: string, options: { output?: string }) => {
      await exportCommand(resultsFile, options);
    });

  // interactive 命令（默认）
  program
    .command('interactive')
    .description('交互式查询模式')
    .action(async () => {
      await interactiveCommand();
    });

  // 默认命令
  program.action(async () => {
    await interactiveCommand();
  });

  // 解析参数
  program.parse(args);
}

// 如果是直接运行此文件
if (require.main === module) {
  runCLI(process.argv);
}

export default runCLI;