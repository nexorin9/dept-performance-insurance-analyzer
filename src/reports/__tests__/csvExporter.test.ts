/**
 * CSV 导出器测试
 * 科室绩效-医保联合异常检测系统
 */

import { CsvExporter } from '../csvExporter';
import {
  CombinedAnalysisResult,
  ContradictionType,
  Severity,
} from '../../types';
import * as fs from 'fs';
import * as path from 'path';

describe('CsvExporter', () => {
  let exporter: CsvExporter;
  const testOutputDir = path.join(__dirname, 'csv-test-output');

  beforeEach(() => {
    exporter = new CsvExporter();
    // 确保测试输出目录存在
    if (!fs.existsSync(testOutputDir)) {
      fs.mkdirSync(testOutputDir, { recursive: true });
    }
  });

  afterEach(() => {
    // 清理测试文件
    if (fs.existsSync(testOutputDir)) {
      const files = fs.readdirSync(testOutputDir);
      for (const file of files) {
        fs.unlinkSync(path.join(testOutputDir, file));
      }
      fs.rmdirSync(testOutputDir);
    }
  });

  // ========== 辅助方法测试 ==========

  describe('CSV格式验证', () => {
    it('导出的CSV应该有UTF-8 BOM标记', () => {
      const outputPath = path.join(testOutputDir, 'test-bom.csv');

      const results: CombinedAnalysisResult[] = [];

      exporter.exportContradictionsCsv(results, outputPath);

      const buffer = fs.readFileSync(outputPath);
      // UTF-8 BOM 是 EF BB BF
      const bom = buffer.slice(0, 3);
      expect(bom[0]).toBe(0xEF);
      expect(bom[1]).toBe(0xBB);
      expect(bom[2]).toBe(0xBF);
    });

    it('导出的CSV应该有正确的表头', () => {
      const outputPath = path.join(testOutputDir, 'test-headers.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '测试科室',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [],
          riskScore: 0,
        },
      ];

      exporter.exportContradictionsCsv(results, outputPath);

      const content = fs.readFileSync(outputPath, 'utf-8');
      const lines = content.split('\r\n');

      // 验证表头包含所有必需字段
      expect(lines[0]).toContain('科室ID');
      expect(lines[0]).toContain('科室名称');
      expect(lines[0]).toContain('月份');
      expect(lines[0]).toContain('矛盾类型');
      expect(lines[0]).toContain('严重程度');
      expect(lines[0]).toContain('描述');
      expect(lines[0]).toContain('涉及指标');
      expect(lines[0]).toContain('建议');
    });

    it('CSV字段不应该包含多余的逗号', () => {
      const outputPath = path.join(testOutputDir, 'test-commas.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '测试科室',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.High,
              description: '绩效达标但有额外的大额扣款项目',
              affectedMetrics: ['指标1', '指标2', '指标3'],
              recommendation: '建议进行详细核查',
            },
          ],
          statisticalAnomalies: [],
          riskScore: 70,
        },
      ];

      exporter.exportContradictionsCsv(results, outputPath);

      const content = fs.readFileSync(outputPath, 'utf-8');
      const lines = content.split('\r\n');

      // 每行应该有8个字段（8个逗号分隔符）
      const dataLine = lines[1];
      const fields = dataLine.split(',');

      // 验证字段数量正确（考虑引号包裹的字段内部可能有逗号）
      expect(fields.length).toBe(8);
    });

    it('应该正确转义包含逗号的字段', () => {
      const outputPath = path.join(testOutputDir, 'test-escape.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '测试科室',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.High,
              description: '绩效,达标,但有扣款', // 包含逗号
              affectedMetrics: ['指标1', '指标2'],
              recommendation: '建议',
            },
          ],
          statisticalAnomalies: [],
          riskScore: 70,
        },
      ];

      exporter.exportContradictionsCsv(results, outputPath);

      const content = fs.readFileSync(outputPath, 'utf-8');
      const lines = content.split('\r\n');
      const dataLine = lines[1];

      // 包含逗号的字段应该被双引号包裹
      expect(dataLine).toContain('"绩效,达标,但有扣款"');
    });

    it('应该正确转义包含双引号的字段', () => {
      const outputPath = path.join(testOutputDir, 'test-quote.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '测试科室',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.High,
              description: '他说"有问题"', // 包含双引号
              affectedMetrics: [],
              recommendation: '建议',
            },
          ],
          statisticalAnomalies: [],
          riskScore: 70,
        },
      ];

      exporter.exportContradictionsCsv(results, outputPath);

      const content = fs.readFileSync(outputPath, 'utf-8');
      const lines = content.split('\r\n');
      const dataLine = lines[1];

      // 双引号应该被转义为两个双引号
      expect(dataLine).toContain('他说""有问题""');
    });

    it('应该正确处理空字段', () => {
      const outputPath = path.join(testOutputDir, 'test-empty.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '测试科室',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.High,
              description: '测试描述',
              affectedMetrics: [], // 空数组
              recommendation: '', // 空字符串
            },
          ],
          statisticalAnomalies: [],
          riskScore: 70,
        },
      ];

      exporter.exportContradictionsCsv(results, outputPath);

      const content = fs.readFileSync(outputPath, 'utf-8');
      const lines = content.split('\r\n');
      const dataLine = lines[1];

      // 空字段应该被正确处理
      expect(dataLine).toBeDefined();
    });
  });

  // ========== exportContradictionsCsv 测试 ==========

  describe('exportContradictionsCsv', () => {
    it('应该导出矛盾清单到CSV文件', () => {
      const outputPath = path.join(testOutputDir, 'contradictions.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '科室1',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.High,
              description: '绩效达标但医保大额扣款',
              affectedMetrics: ['surplus', 'deductionAmount'],
              recommendation: '建议核查',
            },
          ],
          statisticalAnomalies: [],
          riskScore: 70,
        },
        {
          deptId: 'D002',
          deptName: '科室2',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.DrugRatioHighButMaterialNormal,
              severity: Severity.Medium,
              description: '药占比高但耗材比正常',
              affectedMetrics: ['drugRatio'],
              recommendation: '关注',
            },
          ],
          statisticalAnomalies: [],
          riskScore: 45,
        },
      ];

      exporter.exportContradictionsCsv(results, outputPath);

      expect(fs.existsSync(outputPath)).toBe(true);

      const content = fs.readFileSync(outputPath, 'utf-8');
      const lines = content.split('\r\n').filter(line => line.length > 0);

      // 应该有表头 + 2条数据
      expect(lines.length).toBe(3);
      expect(lines[0]).toContain('矛盾类型');
      expect(lines[1]).toContain('绩效达标但高扣款');
      expect(lines[2]).toContain('药占高但耗材正常');
    });

    it('应该正确处理多科室多矛盾的情况', () => {
      const outputPath = path.join(testOutputDir, 'multi-contradictions.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '科室1',
          month: '2024-01',
          contradictions: [
            { type: ContradictionType.PerformanceGoodButDeductionHigh, severity: Severity.High, description: '矛盾1', affectedMetrics: [], recommendation: '' },
            { type: ContradictionType.DrugRatioHighButMaterialNormal, severity: Severity.Medium, description: '矛盾2', affectedMetrics: [], recommendation: '' },
          ],
          statisticalAnomalies: [],
          riskScore: 60,
        },
      ];

      exporter.exportContradictionsCsv(results, outputPath);

      const content = fs.readFileSync(outputPath, 'utf-8');
      const lines = content.split('\r\n').filter(line => line.length > 0);

      // 应该有表头 + 2条矛盾数据
      expect(lines.length).toBe(3);
    });

    it('应该在没有矛盾时导出空文件（只有表头）', () => {
      const outputPath = path.join(testOutputDir, 'no-contradictions.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '正常科室',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [],
          riskScore: 0,
        },
      ];

      exporter.exportContradictionsCsv(results, outputPath);

      expect(fs.existsSync(outputPath)).toBe(true);

      const content = fs.readFileSync(outputPath, 'utf-8');
      const lines = content.split('\r\n').filter(line => line.length > 0);

      // 只有表头
      expect(lines.length).toBe(1);
      expect(lines[0]).toContain('矛盾类型');
    });
  });

  // ========== exportStatisticalAnomaliesCsv 测试 ==========

  describe('exportStatisticalAnomaliesCsv', () => {
    it('应该导出统计异常清单到CSV文件', () => {
      const outputPath = path.join(testOutputDir, 'statistical-anomalies.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '科室1',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [
            {
              metric1: 'CMI',
              metric2: '医保扣款',
              correlationType: 'positive',
              expectedRelation: '预期CMI高时扣款少',
              actualValue: 60000,
              deviation: 1.2,
            },
          ],
          riskScore: 55,
        },
      ];

      exporter.exportStatisticalAnomaliesCsv(results, outputPath);

      expect(fs.existsSync(outputPath)).toBe(true);

      const content = fs.readFileSync(outputPath, 'utf-8');
      const lines = content.split('\r\n').filter(line => line.length > 0);

      expect(lines.length).toBe(2);
      expect(lines[0]).toContain('指标1');
      expect(lines[0]).toContain('相关性类型');
      expect(lines[1]).toContain('CMI');
      expect(lines[1]).toContain('120.00%'); // deviation * 100
    });

    it('应该正确处理正相关和负相关类型', () => {
      const outputPath = path.join(testOutputDir, 'correlation-types.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '科室1',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [
            { metric1: 'A', metric2: 'B', correlationType: 'positive', expectedRelation: '正相关', actualValue: 0.8, deviation: 0.3 },
            { metric1: 'C', metric2: 'D', correlationType: 'negative', expectedRelation: '负相关', actualValue: -0.6, deviation: 0.4 },
            { metric1: 'E', metric2: 'F', correlationType: 'none', expectedRelation: '无相关', actualValue: 0.05, deviation: 0.1 },
          ],
          riskScore: 40,
        },
      ];

      exporter.exportStatisticalAnomaliesCsv(results, outputPath);

      const content = fs.readFileSync(outputPath, 'utf-8');

      expect(content).toContain('正相关');
      expect(content).toContain('负相关');
      expect(content).toContain('无相关');
    });
  });

  // ========== exportFullAnalysisCsv 测试 ==========

  describe('exportFullAnalysisCsv', () => {
    it('应该导出完整分析结果到CSV文件', () => {
      const outputPath = path.join(testOutputDir, 'full-analysis.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '科室1',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.High,
              description: '绩效达标但高扣款',
              affectedMetrics: [],
              recommendation: '建议核查',
            },
          ],
          statisticalAnomalies: [
            { metric1: 'CMI', metric2: '扣款', correlationType: 'positive', expectedRelation: '', actualValue: 50000, deviation: 0.8 },
          ],
          riskScore: 75,
        },
      ];

      exporter.exportFullAnalysisCsv(results, outputPath);

      expect(fs.existsSync(outputPath)).toBe(true);

      const content = fs.readFileSync(outputPath, 'utf-8');
      const lines = content.split('\r\n').filter(line => line.length > 0);

      expect(lines.length).toBe(2);
      expect(lines[0]).toContain('风险评分');
      expect(lines[0]).toContain('矛盾数量');
      expect(lines[0]).toContain('统计异常数量');
      expect(lines[1]).toContain('75'); // riskScore
      expect(lines[1]).toContain('1'); // contradiction count
      expect(lines[1]).toContain('1'); // anomaly count
    });

    it('应该正确汇总矛盾类型列表', () => {
      const outputPath = path.join(testOutputDir, 'contradiction-types.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '多矛盾科室',
          month: '2024-01',
          contradictions: [
            { type: ContradictionType.PerformanceGoodButDeductionHigh, severity: Severity.High, description: '矛盾1', affectedMetrics: [], recommendation: '' },
            { type: ContradictionType.CMIRisingButDeductionIncreasing, severity: Severity.Medium, description: '矛盾2', affectedMetrics: [], recommendation: '' },
          ],
          statisticalAnomalies: [],
          riskScore: 60,
        },
      ];

      exporter.exportFullAnalysisCsv(results, outputPath);

      const content = fs.readFileSync(outputPath, 'utf-8');

      expect(content).toContain('绩效达标但高扣款');
      expect(content).toContain('CMI升但扣款增');
      expect(content).toContain(';'); // 多个矛盾类型用分号分隔
    });
  });

  // ========== exportDeptSummaryCsv 测试 ==========

  describe('exportDeptSummaryCsv', () => {
    it('应该按科室汇总分析结果', () => {
      const outputPath = path.join(testOutputDir, 'dept-summary.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '科室1',
          month: '2024-01',
          contradictions: [
            { type: ContradictionType.PerformanceGoodButDeductionHigh, severity: Severity.High, description: '矛盾', affectedMetrics: [], recommendation: '建议1' },
          ],
          statisticalAnomalies: [],
          riskScore: 80,
        },
        {
          deptId: 'D001',
          deptName: '科室1',
          month: '2024-02',
          contradictions: [],
          statisticalAnomalies: [],
          riskScore: 30, // 更低的风险评分
        },
        {
          deptId: 'D002',
          deptName: '科室2',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [],
          riskScore: 20,
        },
      ];

      exporter.exportDeptSummaryCsv(results, outputPath);

      expect(fs.existsSync(outputPath)).toBe(true);

      const content = fs.readFileSync(outputPath, 'utf-8');
      const lines = content.split('\r\n').filter(line => line.length > 0);

      // 应该有表头 + 2个科室
      expect(lines.length).toBe(3);
    });

    it('应该按风险评分降序排序', () => {
      const outputPath = path.join(testOutputDir, 'sorted-summary.csv');

      const results: CombinedAnalysisResult[] = [
        { deptId: 'D001', deptName: '低风险', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 20 },
        { deptId: 'D002', deptName: '高风险', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 90 },
        { deptId: 'D003', deptName: '中风险', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 55 },
      ];

      exporter.exportDeptSummaryCsv(results, outputPath);

      const content = fs.readFileSync(outputPath, 'utf-8');
      const lines = content.split('\r\n').filter(line => line.length > 0);

      // 找到风险评分所在的列并验证排序
      const header = lines[0].split(',');
      const riskScoreIndex = header.indexOf('风险评分');

      for (let i = 1; i < lines.length - 1; i++) {
        const currentScore = parseInt(lines[i].split(',')[riskScoreIndex]);
        const nextScore = parseInt(lines[i + 1].split(',')[riskScoreIndex]);
        expect(currentScore).toBeGreaterThanOrEqual(nextScore);
      }
    });

    it('应该取每个科室风险评分最高的月份', () => {
      const outputPath = path.join(testOutputDir, 'top-month.csv');

      const results: CombinedAnalysisResult[] = [
        { deptId: 'D001', deptName: '科室1', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 25 },
        { deptId: 'D001', deptName: '科室1', month: '2024-02', contradictions: [], statisticalAnomalies: [], riskScore: 85 },
        { deptId: 'D001', deptName: '科室1', month: '2024-03', contradictions: [], statisticalAnomalies: [], riskScore: 40 },
      ];

      exporter.exportDeptSummaryCsv(results, outputPath);

      const content = fs.readFileSync(outputPath, 'utf-8');
      const lines = content.split('\r\n').filter(line => line.length > 0);

      // 找到高风险月份所在的列
      const header = lines[0].split(',');
      const monthIndex = header.indexOf('高风险月份');
      const dataLine = lines[1];

      // 应该显示风险评分最高的月份 (2024-02)
      expect(dataLine.split(',')[monthIndex]).toBe('2024-02');
    });

    it('应该正确标记风险等级', () => {
      const outputPath = path.join(testOutputDir, 'risk-levels.csv');

      const results: CombinedAnalysisResult[] = [
        { deptId: 'D001', deptName: '高风险科室', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 85 },
        { deptId: 'D002', deptName: '中风险科室', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 55 },
        { deptId: 'D003', deptName: '低风险科室', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 30 },
        { deptId: 'D004', deptName: '正常科室', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 10 },
      ];

      exporter.exportDeptSummaryCsv(results, outputPath);

      const content = fs.readFileSync(outputPath, 'utf-8');

      expect(content).toContain('高风险');
      expect(content).toContain('中风险');
      expect(content).toContain('低风险');
      expect(content).toContain('正常');
    });
  });

  // ========== 边界情况测试 ==========

  describe('边界情况', () => {
    it('应该处理空结果数组', () => {
      const outputPath = path.join(testOutputDir, 'empty.csv');

      exporter.exportContradictionsCsv([], outputPath);
      exporter.exportStatisticalAnomaliesCsv([], outputPath);
      exporter.exportFullAnalysisCsv([], outputPath);
      exporter.exportDeptSummaryCsv([], outputPath);

      expect(fs.existsSync(path.join(testOutputDir, 'empty.csv'))).toBe(true);
    });

    it('应该处理包含特殊字符的科室名称', () => {
      const outputPath = path.join(testOutputDir, 'special-chars.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '科室,名称有逗号', // 逗号
          month: '2024-01',
          contradictions: [
            { type: ContradictionType.PerformanceGoodButDeductionHigh, severity: Severity.High, description: '描述"引号"', affectedMetrics: [], recommendation: '' },
          ],
          statisticalAnomalies: [],
          riskScore: 70,
        },
      ];

      exporter.exportContradictionsCsv(results, outputPath);

      const content = fs.readFileSync(outputPath, 'utf-8');
      expect(content).toContain('"科室,名称有逗号"');
      expect(content).toContain('描述""引号""');
    });

    it('应该处理多行文本的描述', () => {
      const outputPath = path.join(testOutputDir, 'multiline.csv');

      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '科室',
          month: '2024-01',
          contradictions: [
            { type: ContradictionType.PerformanceGoodButDeductionHigh, severity: Severity.High, description: '第一行\n第二行', affectedMetrics: [], recommendation: '' },
          ],
          statisticalAnomalies: [],
          riskScore: 70,
        },
      ];

      exporter.exportContradictionsCsv(results, outputPath);

      const content = fs.readFileSync(outputPath, 'utf-8');
      // 包含换行符的字段应该被引号包裹
      expect(content).toContain('"第一行');
    });
  });
});