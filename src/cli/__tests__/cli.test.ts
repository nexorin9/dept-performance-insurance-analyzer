/**
 * CLI 工具集成测试
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { CombinedAnalysisResult } from '../../types';

describe('CLI 工具集成测试', () => {
  const testDir = path.join(__dirname, '__testdata__', 'cli-test');
  const dataDir = path.join(testDir, 'data');
  const outputDir = path.join(testDir, 'output');
  const reportsDir = path.join(testDir, 'reports');
  const exportDir = path.join(testDir, 'exports');

  // CLI 入口路径
  const cliPath = path.join(__dirname, '..', 'index.ts');

  beforeAll(() => {
    // 创建测试目录结构
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    if (!fs.existsSync(path.join(dataDir, 'performance'))) {
      fs.mkdirSync(path.join(dataDir, 'performance'), { recursive: true });
    }
    if (!fs.existsSync(path.join(dataDir, 'insurance'))) {
      fs.mkdirSync(path.join(dataDir, 'insurance'), { recursive: true });
    }
    if (!fs.existsSync(path.join(dataDir, 'materials'))) {
      fs.mkdirSync(path.join(dataDir, 'materials'), { recursive: true });
    }

    // 创建测试数据 - 绩效数据
    const perfCsvPath = path.join(dataDir, 'performance', 'perf_2024.csv');
    fs.writeFileSync(perfCsvPath, `deptId,deptName,month,revenue,expense,surplus,CMI,avgCostPerCase,actualBeds,bedUtilizationRate
D001,心内科,2024-01,150.5,120.3,30.2,1.25,8500,50,0.85
D001,心内科,2024-02,160.5,125.3,35.2,1.28,8600,50,0.87
D002,神经内科,2024-01,200.8,180.5,20.3,1.35,9200,60,0.92
D002,神经内科,2024-02,210.5,195.3,15.2,1.38,9400,60,0.90
D003,消化内科,2024-01,180.3,150.2,30.1,1.15,7800,45,0.78
D003,消化内科,2024-02,185.5,160.3,25.2,1.18,7900,45,0.80`);

    // 创建测试数据 - 医保扣款数据（注意：大额扣款阈值是5000，需要 > 5000 才触发）
    const insuranceCsvPath = path.join(dataDir, 'insurance', 'insurance_2024.csv');
    fs.writeFileSync(insuranceCsvPath, `deptId,month,deductionType,deductionAmount,reasonCode,description,claimId
D001,2024-01,超限使用,6000,D001,药品超限使用,CLM001
D001,2024-02,超限使用,9000,D001,药品超限使用,CLM002
D002,2024-01,违规计费,3000,D002,过度检查,CLM003
D002,2024-02,违规计费,7000,D002,过度检查,CLM004
D003,2024-01,超限使用,2000,D003,药品超限使用,CLM005
D003,2024-02,超限使用,2500,D003,药品超限使用,CLM006`);

    // 创建测试数据 - 药品耗材数据
    const materialsCsvPath = path.join(dataDir, 'materials', 'materials_2024.csv');
    fs.writeFileSync(materialsCsvPath, `deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost
D001,2024-01,50.5,30.2,0.35,0.21,144.3
D001,2024-02,55.5,32.1,0.38,0.22,145.2
D002,2024-01,65.8,25.6,0.42,0.16,156.7
D002,2024-02,70.2,28.3,0.45,0.18,156.8
D003,2024-01,40.3,22.5,0.28,0.16,143.8
D003,2024-02,42.5,24.2,0.30,0.17,141.2`);
  });

  afterAll(() => {
    // 清理测试目录
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true });
    }
  });

  describe('analyze 命令', () => {
    it('应该成功执行分析并生成 results.json', () => {
      const resultsFile = path.join(outputDir, 'results.json');

      // 执行 analyze 命令
      const cmd = `ts-node ${cliPath} analyze "${dataDir}" -o "${outputDir}"`;
      console.log(`执行命令: ${cmd}`);

      try {
        execSync(cmd, { encoding: 'utf-8', stdio: 'pipe' });
      } catch (error: any) {
        console.log('命令输出:', error.stdout);
        console.log('命令错误:', error.stderr);
        throw error;
      }

      // 验证输出文件存在
      expect(fs.existsSync(resultsFile)).toBe(true);

      // 验证结果内容
      const results: CombinedAnalysisResult[] = JSON.parse(fs.readFileSync(resultsFile, 'utf-8'));
      expect(results.length).toBeGreaterThan(0);

      // 验证结果结构
      const firstResult = results[0];
      expect(firstResult).toHaveProperty('deptId');
      expect(firstResult).toHaveProperty('month');
      expect(firstResult).toHaveProperty('contradictions');
      expect(firstResult).toHaveProperty('statisticalAnomalies');
      expect(firstResult).toHaveProperty('riskScore');
    });

    it('应该正确加载数据并输出统计信息', () => {
      // 这个测试验证数据完整性
      const resultsFile = path.join(outputDir, 'results.json');
      expect(fs.existsSync(resultsFile)).toBe(true);

      const results: CombinedAnalysisResult[] = JSON.parse(fs.readFileSync(resultsFile, 'utf-8'));

      // 应该有 3 个科室 × 2 个月 = 6 条记录
      expect(results.length).toBe(6);

      // 验证结果结构
      results.forEach(r => {
        expect(r).toHaveProperty('deptId');
        expect(r).toHaveProperty('month');
        expect(r).toHaveProperty('contradictions');
        expect(r).toHaveProperty('statisticalAnomalies');
        expect(r).toHaveProperty('riskScore');
      });

      // 统计矛盾和异常（具体数量取决于阈值配置）
      const totalContradictions = results.reduce((sum, r) => sum + r.contradictions.length, 0);
      const totalAnomalies = results.reduce((sum, r) => sum + r.statisticalAnomalies.length, 0);

      console.log(`检测到矛盾: ${totalContradictions} 项`);
      console.log(`检测到统计异常: ${totalAnomalies} 项`);
    });
  });

  describe('report 命令', () => {
    it('应该成功生成 HTML 报告', () => {
      const resultsFile = path.join(outputDir, 'results.json');

      // 确保 results.json 存在
      expect(fs.existsSync(resultsFile)).toBe(true);

      // 执行 report 命令
      const cmd = `ts-node ${cliPath} report "${resultsFile}" -o "${reportsDir}"`;
      console.log(`执行命令: ${cmd}`);

      try {
        execSync(cmd, { encoding: 'utf-8', stdio: 'pipe' });
      } catch (error: any) {
        console.log('命令输出:', error.stdout);
        console.log('命令错误:', error.stderr);
        throw error;
      }

      // 验证 HTML 报告生成
      const files = fs.readdirSync(reportsDir);
      const htmlFiles = files.filter(f => f.endsWith('.html'));
      expect(htmlFiles.length).toBeGreaterThan(0);

      // 验证 HTML 文件内容
      const reportPath = path.join(reportsDir, htmlFiles[0]);
      const content = fs.readFileSync(reportPath, 'utf-8');

      // 验证 HTML 基本结构
      expect(content).toContain('<html');
      expect(content).toContain('</html>');
      expect(content).toContain('科室绩效');
      expect(content).toContain('矛盾');
      expect(content).toContain('风险');
    });
  });

  describe('export 命令', () => {
    it('应该成功导出 CSV 文件', () => {
      const resultsFile = path.join(outputDir, 'results.json');

      // 确保 results.json 存在
      expect(fs.existsSync(resultsFile)).toBe(true);

      // 执行 export 命令
      const cmd = `ts-node ${cliPath} export "${resultsFile}" -o "${exportDir}"`;
      console.log(`执行命令: ${cmd}`);

      try {
        execSync(cmd, { encoding: 'utf-8', stdio: 'pipe' });
      } catch (error: any) {
        console.log('命令输出:', error.stdout);
        console.log('命令错误:', error.stderr);
        throw error;
      }

      // 验证 CSV 文件生成
      expect(fs.existsSync(path.join(exportDir, 'contradictions.csv'))).toBe(true);
      expect(fs.existsSync(path.join(exportDir, 'statistical_anomalies.csv'))).toBe(true);
      expect(fs.existsSync(path.join(exportDir, 'full_analysis.csv'))).toBe(true);
      expect(fs.existsSync(path.join(exportDir, 'dept_summary.csv'))).toBe(true);
    });

    it('CSV 文件应该包含正确的字段', () => {
      // 验证 contradictions.csv（使用中文表头）
      const contradictionsPath = path.join(exportDir, 'contradictions.csv');
      const contradictionsContent = fs.readFileSync(contradictionsPath, 'utf-8');
      const contradictionsLines = contradictionsContent.trim().split('\n');

      // 第一行应该是表头（中文）
      expect(contradictionsLines[0]).toContain('科室ID');
      expect(contradictionsLines[0]).toContain('月份');
      expect(contradictionsLines[0]).toContain('矛盾类型');

      // 验证 dept_summary.csv（使用中文表头）
      const deptSummaryPath = path.join(exportDir, 'dept_summary.csv');
      const deptSummaryContent = fs.readFileSync(deptSummaryPath, 'utf-8');
      const deptSummaryLines = deptSummaryContent.trim().split('\n');

      expect(deptSummaryLines[0]).toContain('科室ID');
      expect(deptSummaryLines[0]).toContain('风险评分');

      // 验证 full_analysis.csv
      const fullAnalysisPath = path.join(exportDir, 'full_analysis.csv');
      const fullAnalysisContent = fs.readFileSync(fullAnalysisPath, 'utf-8');
      const fullAnalysisLines = fullAnalysisContent.trim().split('\n');

      expect(fullAnalysisLines[0]).toContain('科室ID');
      expect(fullAnalysisLines[0]).toContain('风险评分');
    });
  });

  describe('CLI 参数解析', () => {
    it('应该正确解析 --help 参数', () => {
      const cmd = `ts-node ${cliPath} --help`;
      try {
        const output = execSync(cmd, { encoding: 'utf-8', stdio: 'pipe' });
        expect(output).toContain('dept-analyzer');
        expect(output).toContain('analyze');
        expect(output).toContain('report');
        expect(output).toContain('export');
      } catch (error: any) {
        // commander.js 在 --help 时会抛出错误，这是正常行为
        expect(error.status).toBe(0);
      }
    });

    it('应该正确显示 analyze 命令帮助', () => {
      const cmd = `ts-node ${cliPath} analyze --help`;
      try {
        const output = execSync(cmd, { encoding: 'utf-8', stdio: 'pipe' });
        expect(output).toContain('data-dir');
        expect(output).toContain('--output');
      } catch (error: any) {
        expect(error.status).toBe(0);
      }
    });
  });
});