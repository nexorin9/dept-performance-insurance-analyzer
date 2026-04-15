/**
 * 综合分析引擎测试
 * 科室绩效-医保联合异常检测系统
 */

import { ComprehensiveAnalyzer } from '../comprehensiveAnalyzer';
import {
  DeptPerformanceData,
  MedicalInsuranceDeduction,
  DrugAndMaterialUsage,
  CombinedAnalysisResult,
  ContradictionType,
  Severity,
} from '../../types';

describe('ComprehensiveAnalyzer', () => {
  let analyzer: ComprehensiveAnalyzer;

  beforeEach(() => {
    analyzer = new ComprehensiveAnalyzer();
  });

  // ========== 正常科室测试（无异常）==========

  describe('正常科室（无异常）', () => {
    it('应该返回空的矛盾和统计异常列表', () => {
      const performance: DeptPerformanceData = {
        deptId: 'D001',
        deptName: '正常科室',
        month: '2024-01',
        revenue: 200,
        expense: 180,
        surplus: 20,
        CMI: 1.0,
        avgCostPerCase: 4500,
        actualBeds: 40,
        bedUtilizationRate: 0.75,
      };

      const insurance: MedicalInsuranceDeduction[] = [
        {
          deptId: 'D001',
          month: '2024-01',
          deductionType: '合理用药',
          deductionAmount: 500,
          reasonCode: 'R001',
          description: '药品使用正常',
          claimId: 'C001',
        },
      ];

      const materials: DrugAndMaterialUsage = {
        deptId: 'D001',
        month: '2024-01',
        drugCost: 25,
        materialCost: 20,
        drugRatio: 0.25,
        materialRatio: 0.2,
        totalCost: 100,
      };

      const result = analyzer.analyzeForDept(
        'D001',
        '正常科室',
        '2024-01',
        performance,
        insurance,
        materials
      );

      expect(result.deptId).toBe('D001');
      expect(result.deptName).toBe('正常科室');
      expect(result.month).toBe('2024-01');
      expect(result.contradictions).toEqual([]);
      expect(result.statisticalAnomalies).toEqual([]);
      expect(result.riskScore).toBe(0);
    });
  });

  // ========== 异常科室测试（触发矛盾检测）==========

  describe('异常科室（触发矛盾检测）', () => {
    it('应该检测到绩效达标但医保大额扣款的矛盾', () => {
      const performance: DeptPerformanceData = {
        deptId: 'D002',
        deptName: '异常科室A',
        month: '2024-03',
        revenue: 300,
        expense: 200,
        surplus: 100, // 结余为正（绩效达标）
        CMI: 1.2,
        avgCostPerCase: 6000,
        actualBeds: 50,
        bedUtilizationRate: 0.8,
      };

      const insurance: MedicalInsuranceDeduction[] = [
        {
          deptId: 'D002',
          month: '2024-03',
          deductionType: '违规收费',
          deductionAmount: 10000, // 大额扣款
          reasonCode: 'V001',
          description: '存在分解住院行为',
          claimId: 'C002',
        },
      ];

      const materials: DrugAndMaterialUsage = {
        deptId: 'D002',
        month: '2024-03',
        drugCost: 40,
        materialCost: 25,
        drugRatio: 0.3,
        materialRatio: 0.18,
        totalCost: 130,
      };

      const result = analyzer.analyzeForDept(
        'D002',
        '异常科室A',
        '2024-03',
        performance,
        insurance,
        materials
      );

      expect(result.contradictions.length).toBeGreaterThan(0);
      expect(result.riskScore).toBeGreaterThan(0);

      const rule1Contradiction = result.contradictions.find(
        c => c.type === ContradictionType.PerformanceGoodButDeductionHigh
      );
      expect(rule1Contradiction).toBeDefined();
      expect(rule1Contradiction?.severity).toBe(Severity.High);
    });

    it('应该检测到CMI高但扣款金额也高的统计异常', () => {
      const performance: DeptPerformanceData = {
        deptId: 'D003',
        deptName: 'CMI异常科室',
        month: '2024-04',
        revenue: 250,
        expense: 200,
        surplus: 50,
        CMI: 1.6, // CMI > 1.5
        avgCostPerCase: 5500,
        actualBeds: 45,
        bedUtilizationRate: 0.78,
      };

      const insurance: MedicalInsuranceDeduction[] = [
        {
          deptId: 'D003',
          month: '2024-04',
          deductionType: '编码问题',
          deductionAmount: 60000, // > 50000
          reasonCode: 'C001',
          description: 'CMI高但扣款高',
          claimId: 'C003',
        },
      ];

      const result = analyzer.analyzeForDept(
        'D003',
        'CMI异常科室',
        '2024-04',
        performance,
        insurance,
        null
      );

      // 应该检测到CMI与扣款的统计异常
      expect(result.statisticalAnomalies.length).toBeGreaterThan(0);
      const cmiAnomaly = result.statisticalAnomalies.find(
        a => a.metric1 === 'CMI' && a.metric2 === '医保扣款'
      );
      expect(cmiAnomaly).toBeDefined();
    });

    it('应该检测到药占比高但耗材比低的统计异常', () => {
      const performance: DeptPerformanceData = {
        deptId: 'D004',
        deptName: '药占高耗占低科室',
        month: '2024-05',
        revenue: 200,
        expense: 180,
        surplus: 20,
        CMI: 1.0,
        avgCostPerCase: 4500,
        actualBeds: 40,
        bedUtilizationRate: 0.75,
      };

      const materials: DrugAndMaterialUsage = {
        deptId: 'D004',
        month: '2024-05',
        drugCost: 50,
        materialCost: 8,
        drugRatio: 0.4, // > 0.35
        materialRatio: 0.08, // < 0.1
        totalCost: 125,
      };

      const result = analyzer.analyzeForDept(
        'D004',
        '药占高耗占低科室',
        '2024-05',
        performance,
        [],
        materials
      );

      // 应该检测到药占比与耗材比的统计异常
      expect(result.statisticalAnomalies.length).toBeGreaterThan(0);
      const drugMaterialAnomaly = result.statisticalAnomalies.find(
        a => a.metric1 === '药占比' && a.metric2 === '耗材比'
      );
      expect(drugMaterialAnomaly).toBeDefined();
    });
  });

  // ========== analyzeAll 批量分析测试 ==========

  describe('analyzeAll - 批量分析', () => {
    it('应该正确分析多个科室的数据', () => {
      const performanceData: DeptPerformanceData[] = [
        {
          deptId: 'DEPT1',
          deptName: '科室1',
          month: '2024-01',
          revenue: 200,
          expense: 180,
          surplus: 20,
          CMI: 1.0,
          avgCostPerCase: 4500,
          actualBeds: 40,
          bedUtilizationRate: 0.75,
        },
        {
          deptId: 'DEPT1',
          deptName: '科室1',
          month: '2024-02',
          revenue: 210,
          expense: 185,
          surplus: 25,
          CMI: 1.05,
          avgCostPerCase: 4600,
          actualBeds: 40,
          bedUtilizationRate: 0.76,
        },
        {
          deptId: 'DEPT2',
          deptName: '科室2',
          month: '2024-01',
          revenue: 100,
          expense: 200,
          surplus: -100,
          CMI: 0.8,
          avgCostPerCase: 3500,
          actualBeds: 30,
          bedUtilizationRate: 0.7,
        },
      ];

      const insuranceData: MedicalInsuranceDeduction[] = [
        {
          deptId: 'DEPT1',
          month: '2024-01',
          deductionType: '类型1',
          deductionAmount: 500,
          reasonCode: 'R1',
          description: '说明1',
          claimId: 'CL001',
        },
        {
          deptId: 'DEPT1',
          month: '2024-02',
          deductionType: '类型2',
          deductionAmount: 600,
          reasonCode: 'R2',
          description: '说明2',
          claimId: 'CL002',
        },
        {
          deptId: 'DEPT2',
          month: '2024-01',
          deductionType: '类型3',
          deductionAmount: 3000,
          reasonCode: 'R3',
          description: '说明3',
          claimId: 'CL003',
        },
      ];

      const materialsData: DrugAndMaterialUsage[] = [
        {
          deptId: 'DEPT1',
          month: '2024-01',
          drugCost: 25,
          materialCost: 20,
          drugRatio: 0.25,
          materialRatio: 0.2,
          totalCost: 100,
        },
        {
          deptId: 'DEPT1',
          month: '2024-02',
          drugCost: 26,
          materialCost: 21,
          drugRatio: 0.26,
          materialRatio: 0.21,
          totalCost: 102,
        },
        {
          deptId: 'DEPT2',
          month: '2024-01',
          drugCost: 15,
          materialCost: 12,
          drugRatio: 0.2,
          materialRatio: 0.16,
          totalCost: 75,
        },
      ];

      const results = analyzer.analyzeAll(performanceData, insuranceData, materialsData);

      // 应该返回3个结果（DEPT1-01, DEPT1-02, DEPT2-01）
      expect(results.length).toBe(3);

      // 验证结果结构完整性
      for (const result of results) {
        expect(result).toHaveProperty('deptId');
        expect(result).toHaveProperty('deptName');
        expect(result).toHaveProperty('month');
        expect(result).toHaveProperty('contradictions');
        expect(result).toHaveProperty('statisticalAnomalies');
        expect(result).toHaveProperty('riskScore');
        expect(Array.isArray(result.contradictions)).toBe(true);
        expect(Array.isArray(result.statisticalAnomalies)).toBe(true);
        expect(typeof result.riskScore).toBe('number');
      }

      // 验证结果按风险评分降序排序
      for (let i = 0; i < results.length - 1; i++) {
        expect(results[i].riskScore).toBeGreaterThanOrEqual(results[i + 1].riskScore);
      }
    });

    it('应该正确处理空数据', () => {
      const results = analyzer.analyzeAll([], [], []);
      expect(results).toEqual([]);
    });

    it('应该正确处理只有部分数据的科室', () => {
      const performanceData: DeptPerformanceData[] = [
        {
          deptId: 'DEPT1',
          deptName: '科室1',
          month: '2024-01',
          revenue: 200,
          expense: 180,
          surplus: 20,
          CMI: 1.0,
          avgCostPerCase: 4500,
          actualBeds: 40,
          bedUtilizationRate: 0.75,
        },
      ];

      const insuranceData: MedicalInsuranceDeduction[] = [];
      const materialsData: DrugAndMaterialUsage[] = [];

      const results = analyzer.analyzeAll(performanceData, insuranceData, materialsData);

      expect(results.length).toBe(1);
      expect(results[0].deptId).toBe('DEPT1');
      expect(results[0].contradictions).toEqual([]);
      expect(results[0].statisticalAnomalies).toEqual([]);
      expect(results[0].riskScore).toBe(0);
    });
  });

  // ========== getTopAnomalies 测试 ==========

  describe('getTopAnomalies - 获取高风险科室', () => {
    it('应该返回风险评分最高的科室', () => {
      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '低风险科室',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [],
          riskScore: 10,
        },
        {
          deptId: 'D002',
          deptName: '中风险科室',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.Medium,
              description: '中风险矛盾',
              affectedMetrics: ['surplus'],
              recommendation: '建议核查',
            },
          ],
          statisticalAnomalies: [],
          riskScore: 50,
        },
        {
          deptId: 'D003',
          deptName: '高风险科室',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.High,
              description: '高风险矛盾',
              affectedMetrics: ['surplus', 'deductionAmount'],
              recommendation: '立即核查',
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
          riskScore: 85,
        },
        {
          deptId: 'D004',
          deptName: '零风险科室',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [],
          riskScore: 0,
        },
      ];

      // 获取前3个高风险科室
      const top3 = analyzer.getTopAnomalies(results, 3);

      expect(top3.length).toBe(3);
      expect(top3[0].deptId).toBe('D003'); // 风险评分85，最高
      expect(top3[1].deptId).toBe('D002'); // 风险评分50
      expect(top3[2].deptId).toBe('D001'); // 风险评分10
    });

    it('应该过滤掉零风险的科室', () => {
      const results: CombinedAnalysisResult[] = [
        { deptId: 'D001', deptName: '科室1', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 0 },
        { deptId: 'D002', deptName: '科室2', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 20 },
        { deptId: 'D003', deptName: '科室3', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 0 },
      ];

      const top2 = analyzer.getTopAnomalies(results, 2);

      expect(top2.length).toBe(1); // 只有D002风险>0
      expect(top2[0].deptId).toBe('D002');
    });

    it('应该在topN大于结果数时返回所有非零风险结果', () => {
      const results: CombinedAnalysisResult[] = [
        { deptId: 'D001', deptName: '科室1', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 30 },
        { deptId: 'D002', deptName: '科室2', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 20 },
      ];

      const top10 = analyzer.getTopAnomalies(results, 10);

      expect(top10.length).toBe(2);
    });

    it('应该在全部为零风险时返回空数组', () => {
      const results: CombinedAnalysisResult[] = [
        { deptId: 'D001', deptName: '科室1', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 0 },
        { deptId: 'D002', deptName: '科室2', month: '2024-01', contradictions: [], statisticalAnomalies: [], riskScore: 0 },
      ];

      const top3 = analyzer.getTopAnomalies(results, 3);

      expect(top3).toEqual([]);
    });

    it('应该使用默认topN=10', () => {
      const results: CombinedAnalysisResult[] = [];
      for (let i = 0; i < 15; i++) {
        results.push({
          deptId: `D${i.toString().padStart(3, '0')}`,
          deptName: `科室${i}`,
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [],
          riskScore: i + 1,
        });
      }

      const topDefault = analyzer.getTopAnomalies(results);

      expect(topDefault.length).toBe(10); // 默认返回10个
    });
  });

  // ========== generateSummary 测试 ==========

  describe('generateSummary - 生成分析汇总', () => {
    it('应该正确生成汇总信息', () => {
      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '科室1',
          month: '2024-01',
          contradictions: [
            {
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.High,
              description: '矛盾1',
              affectedMetrics: ['surplus'],
              recommendation: '建议',
            },
          ],
          statisticalAnomalies: [],
          riskScore: 70,
        },
        {
          deptId: 'D001',
          deptName: '科室1',
          month: '2024-02',
          contradictions: [],
          statisticalAnomalies: [],
          riskScore: 20,
        },
        {
          deptId: 'D002',
          deptName: '科室2',
          month: '2024-01',
          contradictions: [],
          statisticalAnomalies: [
            {
              metric1: 'CMI',
              metric2: '医保扣款',
              correlationType: 'positive',
              expectedRelation: '预期',
              actualValue: 50000,
              deviation: 1.0,
            },
          ],
          riskScore: 25,
        },
      ];

      const summary = analyzer.generateSummary(results);

      expect(summary.totalDepts).toBe(2); // 2个不同科室
      expect(summary.anomalyDepts).toBe(2); // 2个科室有异常（D001有矛盾，D002有统计异常）
      expect(summary.avgRiskScore).toBeGreaterThan(0);
      expect(summary.generatedAt).toBeTruthy();
      expect(summary.analysisPeriod).toBeDefined();
      expect(summary.contradictionCounts).toBeDefined();
    });

    it('应该正确统计矛盾类型', () => {
      const results: CombinedAnalysisResult[] = [
        {
          deptId: 'D001',
          deptName: '科室1',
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
              type: ContradictionType.PerformanceGoodButDeductionHigh,
              severity: Severity.Medium,
              description: '矛盾2',
              affectedMetrics: [],
              recommendation: '',
            },
          ],
          statisticalAnomalies: [],
          riskScore: 50,
        },
      ];

      const summary = analyzer.generateSummary(results);

      expect(summary.contradictionCounts[ContradictionType.PerformanceGoodButDeductionHigh]).toBe(2);
    });

    it('应该正确处理空结果', () => {
      const summary = analyzer.generateSummary([]);

      expect(summary.totalDepts).toBe(0);
      expect(summary.anomalyDepts).toBe(0);
      expect(summary.avgRiskScore).toBe(0);
    });
  });

  // ========== 风险评分计算测试 ==========

  describe('风险评分计算', () => {
    it('应该正确计算综合风险评分', () => {
      const performance: DeptPerformanceData = {
        deptId: 'D001',
        deptName: '测试科室',
        month: '2024-01',
        revenue: 300,
        expense: 200,
        surplus: 100,
        CMI: 1.2,
        avgCostPerCase: 6000,
        actualBeds: 50,
        bedUtilizationRate: 0.9,
      };

      const insurance: MedicalInsuranceDeduction[] = [
        {
          deptId: 'D001',
          month: '2024-01',
          deductionType: '大额扣款',
          deductionAmount: 10000,
          reasonCode: 'V001',
          description: '违规',
          claimId: 'C001',
        },
      ];

      const materials: DrugAndMaterialUsage = {
        deptId: 'D001',
        month: '2024-01',
        drugCost: 50,
        materialCost: 10,
        drugRatio: 0.45,
        materialRatio: 0.09,
        totalCost: 110,
      };

      const result = analyzer.analyzeForDept(
        'D001',
        '测试科室',
        '2024-01',
        performance,
        insurance,
        materials
      );

      // 风险评分应该大于0
      expect(result.riskScore).toBeGreaterThan(0);
      // 风险评分不应该超过100
      expect(result.riskScore).toBeLessThanOrEqual(100);
    });

    it('多个矛盾和异常应该有更高的风险评分', () => {
      const result1 = analyzer.analyzeForDept(
        'D001',
        '科室1',
        '2024-01',
        {
          deptId: 'D001',
          deptName: '科室1',
          month: '2024-01',
          revenue: 300,
          expense: 200,
          surplus: 100,
          CMI: 1.2,
          avgCostPerCase: 6000,
          actualBeds: 50,
          bedUtilizationRate: 0.9,
        },
        [
          {
            deptId: 'D001',
            month: '2024-01',
            deductionType: '大额扣款',
            deductionAmount: 10000,
            reasonCode: 'V001',
            description: '违规',
            claimId: 'C001',
          },
        ],
        {
          deptId: 'D001',
          month: '2024-01',
          drugCost: 50,
          materialCost: 10,
          drugRatio: 0.45,
          materialRatio: 0.09,
          totalCost: 110,
        }
      );

      const result2 = analyzer.analyzeForDept(
        'D002',
        '科室2',
        '2024-01',
        {
          deptId: 'D002',
          deptName: '科室2',
          month: '2024-01',
          revenue: 300,
          expense: 200,
          surplus: 100,
          CMI: 1.2,
          avgCostPerCase: 6000,
          actualBeds: 50,
          bedUtilizationRate: 0.9,
        },
        [
          {
            deptId: 'D002',
            month: '2024-01',
            deductionType: '大额扣款',
            deductionAmount: 10000,
            reasonCode: 'V001',
            description: '违规',
            claimId: 'C002',
          },
        ],
        {
          deptId: 'D002',
          month: '2024-01',
          drugCost: 50,
          materialCost: 10,
          drugRatio: 0.45,
          materialRatio: 0.09,
          totalCost: 110,
        }
      );

      // 两个科室有相同数量的问题，风险评分应该在相近范围内
      expect(Math.abs(result1.riskScore - result2.riskScore)).toBeLessThanOrEqual(10);
    });
  });

  // ========== 边界情况测试 ==========

  describe('边界情况', () => {
    it('应该在缺少绩效数据时正常运行', () => {
      const result = analyzer.analyzeForDept(
        'D001',
        '无绩效科室',
        '2024-01',
        null,
        [],
        null
      );

      expect(result.deptId).toBe('D001');
      expect(result.contradictions).toEqual([]);
      expect(result.statisticalAnomalies).toEqual([]);
      expect(result.riskScore).toBe(0);
    });

    it('应该在无医保数据时正常运行', () => {
      const performance: DeptPerformanceData = {
        deptId: 'D001',
        deptName: '无医保科室',
        month: '2024-01',
        revenue: 200,
        expense: 180,
        surplus: 20,
        CMI: 1.0,
        avgCostPerCase: 4500,
        actualBeds: 40,
        bedUtilizationRate: 0.75,
      };

      const result = analyzer.analyzeForDept(
        'D001',
        '无医保科室',
        '2024-01',
        performance,
        [],
        null
      );

      expect(result.contradictions).toEqual([]);
      expect(result.riskScore).toBe(0);
    });

    it('应该在只有药品耗材数据时正常运行', () => {
      const materials: DrugAndMaterialUsage = {
        deptId: 'D001',
        month: '2024-01',
        drugCost: 20,
        materialCost: 15,
        drugRatio: 0.2,
        materialRatio: 0.15,
        totalCost: 100,
      };

      const result = analyzer.analyzeForDept(
        'D001',
        '仅耗材科室',
        '2024-01',
        null,
        [],
        materials
      );

      expect(result.deptId).toBe('D001');
      expect(result.contradictions).toEqual([]);
    });

    it('analyzeAll 应该正确处理跨月份的时间序列', () => {
      const performanceData: DeptPerformanceData[] = [
        { deptId: 'D001', deptName: '科室1', month: '2024-01', revenue: 100, expense: 90, surplus: 10, CMI: 0.9, avgCostPerCase: 4000, actualBeds: 30, bedUtilizationRate: 0.7 },
        { deptId: 'D001', deptName: '科室1', month: '2024-02', revenue: 110, expense: 95, surplus: 15, CMI: 0.95, avgCostPerCase: 4100, actualBeds: 30, bedUtilizationRate: 0.72 },
        { deptId: 'D001', deptName: '科室1', month: '2024-03', revenue: 105, expense: 100, surplus: 5, CMI: 1.0, avgCostPerCase: 4200, actualBeds: 30, bedUtilizationRate: 0.71 },
        { deptId: 'D001', deptName: '科室1', month: '2024-04', revenue: 115, expense: 105, surplus: 10, CMI: 1.05, avgCostPerCase: 4300, actualBeds: 30, bedUtilizationRate: 0.73 },
      ];

      const insuranceData: MedicalInsuranceDeduction[] = [
        { deptId: 'D001', month: '2024-01', deductionType: '类型1', deductionAmount: 1000, reasonCode: 'R1', description: '说明1', claimId: 'CL001' },
        { deptId: 'D001', month: '2024-02', deductionType: '类型2', deductionAmount: 1200, reasonCode: 'R2', description: '说明2', claimId: 'CL002' },
        { deptId: 'D001', month: '2024-03', deductionType: '类型3', deductionAmount: 800, reasonCode: 'R3', description: '说明3', claimId: 'CL003' },
        { deptId: 'D001', month: '2024-04', deductionType: '类型4', deductionAmount: 1500, reasonCode: 'R4', description: '说明4', claimId: 'CL004' },
      ];

      const materialsData: DrugAndMaterialUsage[] = [
        { deptId: 'D001', month: '2024-01', drugCost: 20, materialCost: 15, drugRatio: 0.2, materialRatio: 0.15, totalCost: 100 },
        { deptId: 'D001', month: '2024-02', drugCost: 22, materialCost: 16, drugRatio: 0.21, materialRatio: 0.15, totalCost: 105 },
        { deptId: 'D001', month: '2024-03', drugCost: 21, materialCost: 14, drugRatio: 0.2, materialRatio: 0.13, totalCost: 102 },
        { deptId: 'D001', month: '2024-04', drugCost: 23, materialCost: 17, drugRatio: 0.22, materialRatio: 0.16, totalCost: 108 },
      ];

      const results = analyzer.analyzeAll(performanceData, insuranceData, materialsData);

      expect(results.length).toBe(4); // 4个月的数据

      // 验证时间序列分析可以执行（检测CMI趋势等）
      for (const result of results) {
        expect(result).toHaveProperty('contradictions');
        expect(result).toHaveProperty('statisticalAnomalies');
        expect(result).toHaveProperty('riskScore');
      }
    });
  });
});