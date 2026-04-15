/**
 * HTML 报告生成器测试
 * 科室绩效-医保联合异常检测系统
 */

import { HtmlReportGenerator } from '../htmlReportGenerator';
import {
  CombinedAnalysisResult,
  ContradictionType,
  Severity,
  AnalysisSummary,
} from '../../types';
import * as fs from 'fs';
import * as path from 'path';

describe('HtmlReportGenerator', () => {
  let generator: HtmlReportGenerator;

  beforeEach(() => {
    generator = new HtmlReportGenerator();
  });

  // ========== generateReportHeader 测试 ==========

  describe('generateReportHeader', () => {
    it('应该生成包含正确标题的报告头部', () => {
      const summary: AnalysisSummary = {
        totalDepts: 10,
        anomalyDepts: 3,
        avgRiskScore: 35,
        contradictionCounts: {
          [ContradictionType.PerformanceGoodButDeductionHigh]: 1,
          [ContradictionType.DrugRatioHighButMaterialNormal]: 0,
          [ContradictionType.CMIRisingButDeductionIncreasing]: 2,
          [ContradictionType.BedUtilHighButRevenueLow]: 0,
          [ContradictionType.ExpenseAbnormalSpike]: 0,
        },
        generatedAt: '2024-03-15T10:00:00.000Z',
        analysisPeriod: {
          startMonth: '2024-01',
          endMonth: '2024-03',
        },
      };

      const header = generator.generateReportHeader(summary);

      expect(header).toContain('科室绩效-医保联合异常检测报告');
      expect(header).toContain('2024-01');
      expect(header).toContain('2024-03');
    });

    it('应该正确格式化生成时间', () => {
      const summary: AnalysisSummary = {
        totalDepts: 5,
        anomalyDepts: 2,
        avgRiskScore: 40,
        contradictionCounts: {
          [ContradictionType.PerformanceGoodButDeductionHigh]: 0,
          [ContradictionType.DrugRatioHighButMaterialNormal]: 0,
          [ContradictionType.CMIRisingButDeductionIncreasing]: 0,
          [ContradictionType.BedUtilHighButRevenueLow]: 0,
          [ContradictionType.ExpenseAbnormalSpike]: 0,
        },
        generatedAt: '2024-03-15T10:00:00.000Z',
        analysisPeriod: {
          startMonth: '2024-01',
          endMonth: '2024-02',
        },
      };

      const header = generator.generateReportHeader(summary);

      expect(header).toContain('生成时间');
      expect(header).toContain('分析周期');
    });
  });

  // ========== generateSummarySection 测试 ==========

  describe('generateSummarySection', () => {
    it('应该生成包含所有统计数据的汇总区块', () => {
      const summary: AnalysisSummary = {
        totalDepts: 10,
        anomalyDepts: 3,
        avgRiskScore: 35,
        contradictionCounts: {
          [ContradictionType.PerformanceGoodButDeductionHigh]: 1,
          [ContradictionType.DrugRatioHighButMaterialNormal]: 0,
          [ContradictionType.CMIRisingButDeductionIncreasing]: 2,
          [ContradictionType.BedUtilHighButRevenueLow]: 0,
          [ContradictionType.ExpenseAbnormalSpike]: 0,
        },
        generatedAt: '2024-03-15T10:00:00.000Z',
        analysisPeriod: {
          startMonth: '2024-01',
          endMonth: '2024-03',
        },
      };

      const section = generator.generateSummarySection(summary);

      expect(section).toContain('10'); // totalDepts
      expect(section).toContain('3'); // anomalyDepts
      expect(section).toContain('35'); // avgRiskScore
      expect(section).toContain('30.0%'); // anomalyRate = 3/10 * 100
    });

    it('应该正确计算异常科室占比', () => {
      const summary: AnalysisSummary = {
        totalDepts: 4,
        anomalyDepts: 1,
        avgRiskScore: 25,
        contradictionCounts: {
          [ContradictionType.PerformanceGoodButDeductionHigh]: 0,
          [ContradictionType.DrugRatioHighButMaterialNormal]: 0,
          [ContradictionType.CMIRisingButDeductionIncreasing]: 0,
          [ContradictionType.BedUtilHighButRevenueLow]: 0,
          [ContradictionType.ExpenseAbnormalSpike]: 0,
        },
        generatedAt: '2024-03-15T10:00:00.000Z',
        analysisPeriod: {
          startMonth: '2024-01',
          endMonth: '2024-03',
        },
      };

      const section = generator.generateSummarySection(summary);

      expect(section).toContain('25.0%'); // 1/4 * 100 = 25.0%
    });

    it('应该处理零科室的特殊情况', () => {
      const summary: AnalysisSummary = {
        totalDepts: 0,
        anomalyDepts: 0,
        avgRiskScore: 0,
        contradictionCounts: {
          [ContradictionType.PerformanceGoodButDeductionHigh]: 0,
          [ContradictionType.DrugRatioHighButMaterialNormal]: 0,
          [ContradictionType.CMIRisingButDeductionIncreasing]: 0,
          [ContradictionType.BedUtilHighButRevenueLow]: 0,
          [ContradictionType.ExpenseAbnormalSpike]: 0,
        },
        generatedAt: '2024-03-15T10:00:00.000Z',
        analysisPeriod: {
          startMonth: '2024-01',
          endMonth: '2024-03',
        },
      };

      const section = generator.generateSummarySection(summary);

      expect(section).toContain('0.0%'); // 0/totalDepts = 0
    });

    it('应该根据风险评分应用不同的CSS类', () => {
      const highRiskSummary: AnalysisSummary = {
        totalDepts: 10,
        anomalyDepts: 5,
        avgRiskScore: 75,
        contradictionCounts: {} as any,
        generatedAt: '2024-03-15T10:00:00.000Z',
        analysisPeriod: { startMonth: '2024-01', endMonth: '2024-03' },
      };

      const lowRiskSummary: AnalysisSummary = {
        totalDepts: 10,
        anomalyDepts: 2,
        avgRiskScore: 15,
        contradictionCounts: {} as any,
        generatedAt: '2024-03-15T10:00:00.000Z',
        analysisPeriod: { startMonth: '2024-01', endMonth: '2024-03' },
      };

      const highRiskSection = generator.generateSummarySection(highRiskSummary);
      const lowRiskSection = generator.generateSummarySection(lowRiskSummary);

      expect(highRiskSection).toContain('danger'); // avgRiskScore > 50
      expect(lowRiskSection).toContain('success'); // avgRiskScore <= 25
    });
  });

  // ========== generateContradictionSection 测试 ==========

  describe('generateContradictionSection', () => {
    it('应该生成包含矛盾列表的区块', () => {
      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '测试科室',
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
      ];

      const section = generator.generateContradictionSection(results);

      expect(section).toContain('矛盾清单');
      expect(section).toContain('测试科室');
      expect(section).toContain('2024-01');
      expect(section).toContain('绩效达标但医保大额扣款');
      expect(section).toContain('高');
    });

    it('应该在无矛盾时显示空状态', () => {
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

      const section = generator.generateContradictionSection(results);

      expect(section).toContain('未检测到矛盾情况');
    });

    it('应该按严重程度排序（危急 > 高 > 中 > 低）', () => {
      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '低风险科室',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.Low,
              description: '低风险矛盾',
              affectedMetrics: [],
              recommendation: '观察',
            },
          ],
          statisticalAnomalies: [],
          riskScore: 10,
        },
        {
          deptId: 'D002',
          deptName: '高风险科室',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.Critical,
              description: '危急矛盾',
              affectedMetrics: [],
              recommendation: '立即处理',
            },
          ],
          statisticalAnomalies: [],
          riskScore: 90,
        },
        {
          deptId: 'D003',
          deptName: '中风险科室',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.Medium,
              description: '中风险矛盾',
              affectedMetrics: [],
              recommendation: '关注',
            },
          ],
          statisticalAnomalies: [],
          riskScore: 50,
        },
      ];

      const section = generator.generateContradictionSection(results);

      // 危急应该在最前面
      const criticalIndex = section.indexOf('危急矛盾');
      const mediumIndex = section.indexOf('中风险矛盾');
      const lowIndex = section.indexOf('低风险矛盾');

      expect(criticalIndex).toBeLessThan(mediumIndex);
      expect(mediumIndex).toBeLessThan(lowIndex);
    });

    it('应该正确处理多种矛盾类型', () => {
      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '多矛盾科室',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.High,
              description: '矛盾1',
              affectedMetrics: [],
              recommendation: '',
            },
            {
              type: ContradictionType.DrugRatioHighButMaterialNormal,
              severity: Severity.Medium,
              description: '矛盾2',
              affectedMetrics: [],
              recommendation: '',
            },
          ],
          statisticalAnomalies: [],
          riskScore: 60,
        },
      ];

      const section = generator.generateContradictionSection(results);

      expect(section).toContain('药占高但耗材正常');
      expect(section).toContain('绩效达标但高扣款');
    });
  });

  // ========== generateStatisticalSection 测试 ==========

  describe('generateStatisticalSection', () => {
    it('应该生成包含统计异常的区块', () => {
      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '统计异常科室',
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

      const section = generator.generateStatisticalSection(results);

      expect(section).toContain('统计异常');
      expect(section).toContain('CMI');
      expect(section).toContain('医保扣款');
      expect(section).toContain('120.0%'); // deviation * 100
    });

    it('应该在无统计异常时显示空状态', () => {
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

      const section = generator.generateStatisticalSection(results);

      expect(section).toContain('未检测到统计异常');
    });

    it('应该正确显示不同相关性类型', () => {
      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '科室1',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [
            {
              metric1: '药占比',
              metric2: '耗材比',
              correlationType: 'positive',
              expectedRelation: '正相关',
              actualValue: 0.8,
              deviation: 0.5,
            },
          ],
          riskScore: 30,
        },
        {
          deptId: 'D002',
          deptName: '科室2',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [
            {
              metric1: 'CMI',
              metric2: '床位使用率',
              correlationType: 'negative',
              expectedRelation: '负相关',
              actualValue: -0.6,
              deviation: 0.3,
            },
          ],
          riskScore: 25,
        },
      ];

      const section = generator.generateStatisticalSection(results);

      expect(section).toContain('正相关');
      expect(section).toContain('负相关');
    });
  });

  // ========== generateDetailTable 测试 ==========

  describe('generateDetailTable', () => {
    it('应该生成包含所有科室明细的表格', () => {
      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '科室1',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.High,
              description: '矛盾',
              affectedMetrics: [],
              recommendation: '',
            },
          ],
          statisticalAnomalies: [],
          riskScore: 75,
        },
        {
          deptId: 'D002',
          deptName: '科室2',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [],
          riskScore: 15,
        },
      ];

      const table = generator.generateDetailTable(results);

      expect(table).toContain('科室明细');
      expect(table).toContain('科室1');
      expect(table).toContain('科室2');
      expect(table).toContain('75');
      expect(table).toContain('15');
    });

    it('应该在无数据时显示空状态', () => {
      const table = generator.generateDetailTable([]);

      expect(table).toContain('无分析数据');
    });

    it('应该根据风险评分应用不同的CSS类', () => {
      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '高风险科室',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [],
          riskScore: 85,
        },
        {
          deptId: 'D002',
          deptName: '中风险科室',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [],
          riskScore: 55,
        },
        {
          deptId: 'D003',
          deptName: '低风险科室',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [],
          riskScore: 30,
        },
      ];

      const table = generator.generateDetailTable(results);

      expect(table).toContain('critical'); // riskScore > 70
      expect(table).toContain('high'); // riskScore > 50
      expect(table).toContain('medium'); // riskScore > 25
    });

    it('应该正确显示矛盾数量', () => {
      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '多矛盾科室',
          month: '2024-01',
          contradictions: [
            { type: ContradictionType.PerformanceGoodButDeductionHigh, severity: Severity.High, description: '', affectedMetrics: [], recommendation: '' },
            { type: ContradictionType.DrugRatioHighButMaterialNormal, severity: Severity.Medium, description: '', affectedMetrics: [], recommendation: '' },
          ],
          statisticalAnomalies: [],
          riskScore: 60,
        },
      ];

      const table = generator.generateDetailTable(results);

      // 应该包含"2"表示矛盾数量
      expect(table).toContain('2');
      expect(table).toContain('has-issues'); // 有问题的标记
    });
  });

  // ========== generateFullReport 测试 ==========

  describe('generateFullReport', () => {
    const testOutputDir = path.join(__dirname, 'test-output');
    const testOutputPath = path.join(testOutputDir, 'test-report.html');

    beforeEach(() => {
      // 确保测试输出目录存在
      if (!fs.existsSync(testOutputDir)) {
        fs.mkdirSync(testOutputDir, { recursive: true });
      }
    });

    afterEach(() => {
      // 清理测试文件
      if (fs.existsSync(testOutputPath)) {
        fs.unlinkSync(testOutputPath);
      }
    });

    it('应该生成完整的HTML报告文件', () => {
      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '测试科室',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.High,
              description: '绩效达标但医保大额扣款',
              affectedMetrics: ['surplus'],
              recommendation: '建议核查',
            },
          ],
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
          riskScore: 70,
        },
      ];

      const summary: AnalysisSummary = {
        totalDepts: 1,
        anomalyDepts: 1,
        avgRiskScore: 70,
        contradictionCounts: {
          [ContradictionType.PerformanceGoodButDeductionHigh]: 1,
          [ContradictionType.DrugRatioHighButMaterialNormal]: 0,
          [ContradictionType.CMIRisingButDeductionIncreasing]: 0,
          [ContradictionType.BedUtilHighButRevenueLow]: 0,
          [ContradictionType.ExpenseAbnormalSpike]: 0,
        },
        generatedAt: '2024-03-15T10:00:00.000Z',
        analysisPeriod: {
          startMonth: '2024-01',
          endMonth: '2024-01',
        },
      };

      generator.generateFullReport(results, summary, testOutputPath);

      // 验证文件是否生成
      expect(fs.existsSync(testOutputPath)).toBe(true);

      // 验证文件内容
      const content = fs.readFileSync(testOutputPath, 'utf-8');
      expect(content).toContain('科室绩效-医保联合异常检测报告');
      expect(content).toContain('测试科室');
      expect(content).toContain('矛盾清单');
      expect(content).toContain('统计异常');
      expect(content).toContain('科室明细');
    });

    it('应该自动创建不存在的输出目录', () => {
      const nestedPath = path.join(testOutputDir, 'nested', 'deep', 'report.html');

      const results: CombinedAnalysisResult[] = [];
      const summary: AnalysisSummary = {
        totalDepts: 0,
        anomalyDepts: 0,
        avgRiskScore: 0,
        contradictionCounts: {} as any,
        generatedAt: '2024-03-15T10:00:00.000Z',
        analysisPeriod: { startMonth: '2024-01', endMonth: '2024-01' },
      };

      generator.generateFullReport(results, summary, nestedPath);

      expect(fs.existsSync(nestedPath)).toBe(true);

      // 清理
      fs.unlinkSync(nestedPath);
    });

    it('应该生成包含所有必需HTML标签的有效HTML', () => {
      const results: CombinedAnalysisResult[] = [];
      const summary: AnalysisSummary = {
        totalDepts: 0,
        anomalyDepts: 0,
        avgRiskScore: 0,
        contradictionCounts: {} as any,
        generatedAt: '2024-03-15T10:00:00.000Z',
        analysisPeriod: { startMonth: '2024-01', endMonth: '2024-01' },
      };

      generator.generateFullReport(results, summary, testOutputPath);

      const content = fs.readFileSync(testOutputPath, 'utf-8');

      // 检查基本HTML结构
      expect(content).toContain('<!DOCTYPE html>');
      expect(content).toContain('<html');
      expect(content).toContain('</html>');
      expect(content).toContain('<head>');
      expect(content).toContain('</head>');
      expect(content).toContain('<body>');
      expect(content).toContain('</body>');
      expect(content).toContain('<meta charset="UTF-8">');
    });
  });
});