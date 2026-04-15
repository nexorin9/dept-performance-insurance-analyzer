/**
 * 综合异常分析引擎
 * 科室绩效-医保联合异常检测系统
 *
 * 整合矛盾检测器与统计异常检测器，生成 CombinedAnalysisResult
 */

import {
  CombinedAnalysisResult,
  DeptPerformanceData,
  MedicalInsuranceDeduction,
  DrugAndMaterialUsage,
  Contradiction,
  StatisticalAnomaly,
  AnalysisSummary,
} from '../types';
import { ContradictionDetector, DeptContradictionResult } from './contradictionDetector';
import { StatisticalAnalyzer } from './statisticalAnalyzer';

/**
 * 综合分析引擎
 * 整合矛盾检测和统计异常检测，生成统一分析结果
 */
export class ComprehensiveAnalyzer {
  private contradictionDetector: ContradictionDetector;
  private statisticalAnalyzer: StatisticalAnalyzer;

  constructor() {
    this.contradictionDetector = new ContradictionDetector();
    this.statisticalAnalyzer = new StatisticalAnalyzer();
  }

  /**
   * 对单个科室生成完整分析结果
   * @param deptId 科室ID
   * @param deptName 科室名称
   * @param month 分析月份
   * @param performance 绩效数据
   * @param insurance 医保扣款数据列表
   * @param materials 药品耗材数据
   * @param previousPerformance 上月绩效数据（可选）
   * @param previousInsurance 上月医保扣款数据（可选）
   * @returns 综合分析结果
   */
  analyzeForDept(
    deptId: string,
    deptName: string,
    month: string,
    performance: DeptPerformanceData | null,
    insurance: MedicalInsuranceDeduction[],
    materials: DrugAndMaterialUsage | null,
    previousPerformance?: DeptPerformanceData,
    previousInsurance?: MedicalInsuranceDeduction[]
  ): CombinedAnalysisResult {
    // 矛盾检测
    const contradictions = this.contradictionDetector.detectForDept(
      deptId,
      deptName,
      month,
      performance,
      insurance,
      materials,
      previousPerformance,
      previousInsurance
    );

    // 统计异常检测（基于单月数据，只能做简单的合理性检查）
    // 注意：完整的时间序列统计异常分析由 analyzeAll 方法提供
    const statisticalAnomalies: StatisticalAnomaly[] = [];

    if (performance && insurance.length > 0) {
      // 检查：当月有绩效数据且有医保扣款时，检测CMI与扣款的关系
      // 如果CMI较高但扣款金额也很高，说明可能存在问题
      const totalDeduction = insurance.reduce((sum, i) => sum + i.deductionAmount, 0);
      if (performance.CMI > 1.5 && totalDeduction > 50000) {
        // CMI高（技术难度大）但扣款金额也高，不符合预期
        statisticalAnomalies.push({
          metric1: 'CMI',
          metric2: '医保扣款',
          correlationType: 'positive',
          expectedRelation: '预期CMI高时扣款少',
          actualValue: totalDeduction,
          deviation: totalDeduction / 50000,
        });
      }
    }

    if (performance && materials) {
      // 检查药占比与耗材比是否同时异常
      if (materials.drugRatio > 0.35 && materials.materialRatio < 0.1) {
        statisticalAnomalies.push({
          metric1: '药占比',
          metric2: '耗材比',
          correlationType: 'none',
          expectedRelation: '药占比高时耗材比应相应较高',
          actualValue: materials.materialRatio,
          deviation: 0.1 - materials.materialRatio,
        });
      }
    }

    // 计算综合风险评分
    const riskScore = this.calculateRiskScore(contradictions, statisticalAnomalies);

    return {
      deptId,
      deptName,
      month,
      contradictions,
      statisticalAnomalies,
      riskScore,
    };
  }

  /**
   * 对全部科室生成分析结果
   * @param performanceData 绩效数据数组
   * @param insuranceData 医保扣款数据数组
   * @param materialsData 药品耗材数据数组
   * @returns 综合分析结果数组
   */
  analyzeAll(
    performanceData: DeptPerformanceData[],
    insuranceData: MedicalInsuranceDeduction[],
    materialsData: DrugAndMaterialUsage[]
  ): CombinedAnalysisResult[] {
    // 首先执行矛盾检测，获取所有检测结果
    const contradictionResults = this.contradictionDetector.detectAll(
      performanceData,
      insuranceData,
      materialsData
    );

    // 按科室月份分组矛盾
    const contradictionMap = new Map<string, Contradiction[]>();
    for (const result of contradictionResults) {
      const key = `${result.deptId}-${result.month}`;
      if (!contradictionMap.has(key)) {
        contradictionMap.set(key, []);
      }
      contradictionMap.get(key)!.push(result.contradiction);
    }

    // 构建药品耗材查找映射
    const materialsMap = new Map<string, DrugAndMaterialUsage>();
    for (const mat of materialsData) {
      const key = `${mat.deptId}-${mat.month}`;
      materialsMap.set(key, mat);
    }

    // 构建医保扣款查找映射
    const insuranceMap = new Map<string, MedicalInsuranceDeduction[]>();
    for (const ins of insuranceData) {
      const key = `${ins.deptId}-${ins.month}`;
      if (!insuranceMap.has(key)) {
        insuranceMap.set(key, []);
      }
      insuranceMap.get(key)!.push(ins);
    }

    // 获取所有唯一的 deptId/month 组合
    const combinations = new Set<string>();
    for (const perf of performanceData) {
      combinations.add(`${perf.deptId}-${perf.month}`);
    }

    // 构建绩效数据查找映射
    const perfMap = new Map<string, DeptPerformanceData>();
    for (const perf of performanceData) {
      const key = `${perf.deptId}-${perf.month}`;
      perfMap.set(key, perf);
    }

    // 生成综合分析结果
    const results: CombinedAnalysisResult[] = [];

    for (const combo of combinations) {
      const [deptId, month] = combo.split('-');
      const perf = perfMap.get(combo);
      const ins = insuranceMap.get(combo) || [];
      const mat = materialsMap.get(combo) || null;

      // 获取上一个月的数据
      const prevMonth = this.getPreviousMonth(month);
      const prevKey = `${deptId}-${prevMonth}`;
      const prevPerf = perfMap.get(prevKey);
      const prevIns = insuranceMap.get(prevKey) || undefined;

      // 统计异常检测
      const statisticalAnomalies: StatisticalAnomaly[] = [];

      if (perf) {
        const deptPerformance = performanceData.filter(p => p.deptId === deptId);
        const deptInsurance = insuranceData.filter(i => i.deptId === deptId);
        const deptMaterials = materialsData.filter(m => m.deptId === deptId);

        // CMI与扣款相关性断裂
        const cmiDeductionAnomaly = this.statisticalAnalyzer.detectCMIvsDeductionBreak(
          deptPerformance,
          deptInsurance
        );
        if (cmiDeductionAnomaly) {
          statisticalAnomalies.push(cmiDeductionAnomaly);
        }

        // 收支结余与均次费用相关性断裂
        const surplusAvgCostAnomaly = this.statisticalAnalyzer.detectSurplusvsAvgCostBreak(
          deptPerformance
        );
        if (surplusAvgCostAnomaly) {
          statisticalAnomalies.push(surplusAvgCostAnomaly);
        }

        // 药占比与耗材比相关性断裂
        if (deptMaterials.length > 0) {
          const drugMaterialAnomaly = this.statisticalAnalyzer.detectDrugvsMaterialRatioBreak(
            deptMaterials
          );
          if (drugMaterialAnomaly) {
            statisticalAnomalies.push(drugMaterialAnomaly);
          }
        }

        // 均次费用异常值
        const avgCostOutlier = this.statisticalAnalyzer.detectAvgCostOutlier(deptPerformance);
        if (avgCostOutlier?.isOutlier) {
          statisticalAnomalies.push({
            metric1: '均次费用',
            metric2: '正常范围',
            correlationType: 'none',
            expectedRelation: `正常范围: ${avgCostOutlier.lowerBound.toFixed(2)} - ${avgCostOutlier.upperBound.toFixed(2)}`,
            actualValue: avgCostOutlier.value,
            deviation: avgCostOutlier.outlierType === 'high'
              ? avgCostOutlier.value - avgCostOutlier.upperBound
              : avgCostOutlier.lowerBound - avgCostOutlier.value,
          });
        }

        // 床位使用率异常值
        const bedUtilOutlier = this.statisticalAnalyzer.detectBedUtilizationOutlier(deptPerformance);
        if (bedUtilOutlier?.isOutlier) {
          statisticalAnomalies.push({
            metric1: '床位使用率',
            metric2: '正常范围',
            correlationType: 'none',
            expectedRelation: `正常范围: ${(bedUtilOutlier.lowerBound * 100).toFixed(2)}% - ${(bedUtilOutlier.upperBound * 100).toFixed(2)}%`,
            actualValue: bedUtilOutlier.value,
            deviation: bedUtilOutlier.outlierType === 'high'
              ? bedUtilOutlier.value - bedUtilOutlier.upperBound
              : bedUtilOutlier.lowerBound - bedUtilOutlier.value,
          });
        }
      }

      // 获取矛盾结果
      const contradictions = contradictionMap.get(combo) || [];

      // 计算风险评分
      const riskScore = this.calculateRiskScore(contradictions, statisticalAnomalies);

      results.push({
        deptId,
        deptName: perf?.deptName || deptId,
        month,
        contradictions,
        statisticalAnomalies,
        riskScore,
      });
    }

    // 按风险评分降序排序
    results.sort((a, b) => b.riskScore - a.riskScore);

    return results;
  }

  /**
   * 返回风险评分最高的 N 个科室
   * @param results 分析结果数组
   * @param topN 返回数量（默认10）
   * @returns 风险评分最高的科室分析结果
   */
  getTopAnomalies(results: CombinedAnalysisResult[], topN: number = 10): CombinedAnalysisResult[] {
    return results
      .filter(r => r.riskScore > 0)
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, topN);
  }

  /**
   * 生成分析汇总信息
   * @param results 分析结果数组
   * @returns 分析汇总
   */
  generateSummary(results: CombinedAnalysisResult[]): AnalysisSummary {
    const uniqueDepts = new Set(results.map(r => r.deptId));
    const anomalyDepts = new Set(
      results.filter(r => r.contradictions.length > 0 || r.statisticalAnomalies.length > 0)
        .map(r => r.deptId)
    );

    const totalRiskScore = results.reduce((sum, r) => sum + r.riskScore, 0);
    const avgRiskScore = results.length > 0 ? totalRiskScore / results.length : 0;

    // 矛盾类型统计
    const contradictionCounts: Record<string, number> = {};
    for (const result of results) {
      for (const c of result.contradictions) {
        contradictionCounts[c.type] = (contradictionCounts[c.type] || 0) + 1;
      }
    }

    // 获取分析周期
    const months = results.map(r => r.month).sort();
    const startMonth = months[0] || '';
    const endMonth = months[months.length - 1] || '';

    return {
      totalDepts: uniqueDepts.size,
      anomalyDepts: anomalyDepts.size,
      avgRiskScore: Math.round(avgRiskScore * 10) / 10,
      contradictionCounts: contradictionCounts as Record<any, number>,
      generatedAt: new Date().toISOString(),
      analysisPeriod: {
        startMonth,
        endMonth,
      },
    };
  }

  /**
   * 计算综合风险评分
   * @param contradictions 矛盾列表
   * @param statisticalAnomalies 统计异常列表
   * @returns 0-100的风险评分
   */
  private calculateRiskScore(
    contradictions: Contradiction[],
    statisticalAnomalies: StatisticalAnomaly[]
  ): number {
    // 矛盾评分权重
    const contradictionScores: Record<string, number> = {
      'low': 20,
      'medium': 40,
      'high': 70,
      'critical': 100,
    };

    // 计算矛盾分数
    let contradictionScore = 0;
    for (const c of contradictions) {
      contradictionScore += contradictionScores[c.severity] || 0;
    }

    // 统计异常评分（每个相关性断裂或异常值）
    const statisticalScore = statisticalAnomalies.length * 25;

    // 综合评分（加权平均后衰减）
    const rawScore = contradictionScore + statisticalScore;
    const decayFactor = 1 / (1 + (contradictions.length + statisticalAnomalies.length) * 0.05);

    return Math.min(100, Math.round(rawScore * decayFactor));
  }

  /**
   * 获取上一个月
   */
  private getPreviousMonth(month: string): string {
    const [year, mon] = month.split('-').map(Number);
    if (mon === 1) {
      return `${year - 1}-12`;
    }
    return `${year}-${String(mon - 1).padStart(2, '0')}`;
  }
}

// 导出单例
export const comprehensiveAnalyzer = new ComprehensiveAnalyzer();

export default ComprehensiveAnalyzer;
