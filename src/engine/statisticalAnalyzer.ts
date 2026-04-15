/**
 * 统计异常检测器
 * 科室绩效-医保联合异常检测系统
 *
 * 计算绩效指标与医保扣款的相关性，检测相关性断裂和异常值
 */

import {
  DeptPerformanceData,
  MedicalInsuranceDeduction,
  DrugAndMaterialUsage,
  StatisticalAnomaly,
} from '../types';

export interface CorrelationResult {
  coefficient: number; // 皮尔逊相关系数 (-1 到 1)
  pValue?: number;     // 显著性水平（可选）
  sampleSize: number;  // 样本数量
}

export interface OutlierResult {
  isOutlier: boolean;
  value: number;
  lowerBound: number;
  upperBound: number;
  outlierType?: 'low' | 'high';
}

export interface TimeSeriesDataPoint {
  month: string;
  value: number;
}

/**
 * 统计异常检测器类
 */
export class StatisticalAnalyzer {
  /**
   * 计算皮尔逊相关系数
   * @param x 第一个数列
   * @param y 第二个数列
   * @returns 相关系数结果
   */
  calculateCorrelation(x: number[], y: number[]): CorrelationResult {
    const n = Math.min(x.length, y.length);

    if (n < 3) {
      return { coefficient: 0, sampleSize: n };
    }

    // 截取相同长度
    const xSlice = x.slice(0, n);
    const ySlice = y.slice(0, n);

    // 计算均值
    const meanX = xSlice.reduce((sum, val) => sum + val, 0) / n;
    const meanY = ySlice.reduce((sum, val) => sum + val, 0) / n;

    // 计算协方差和标准差
    let covariance = 0;
    let stdX = 0;
    let stdY = 0;

    for (let i = 0; i < n; i++) {
      const dx = xSlice[i] - meanX;
      const dy = ySlice[i] - meanY;
      covariance += dx * dy;
      stdX += dx * dx;
      stdY += dy * dy;
    }

    stdX = Math.sqrt(stdX);
    stdY = Math.sqrt(stdY);

    // 防止除零
    if (stdX === 0 || stdY === 0) {
      return { coefficient: 0, sampleSize: n };
    }

    const coefficient = covariance / (stdX * stdY);

    return {
      coefficient: Math.max(-1, Math.min(1, coefficient)), // 限制在 [-1, 1]
      sampleSize: n,
    };
  }

  /**
   * 检测相关性断裂
   * 当预期相关性与实际相关性显著不同时触发
   * @param metric1Data 指标1数据序列
   * @param metric2Data 指标2数据序列
   * @param expectedCorrelation 预期相关性（'positive' | 'negative' | 'none'）
   * @param deviationThreshold 偏差阈值（默认0.3）
   * @returns 统计异常对象或null
   */
  detectCorrelationBreak(
    metric1Data: number[],
    metric2Data: number[],
    expectedCorrelation: 'positive' | 'negative' | 'none',
    deviationThreshold: number = 0.3
  ): StatisticalAnomaly | null {
    if (metric1Data.length < 3 || metric2Data.length < 3) {
      return null;
    }

    const correlation = this.calculateCorrelation(metric1Data, metric2Data);
    const { coefficient } = correlation;

    // 根据预期相关性计算偏差
    let deviation = 0;
    let expectedCoefficient = 0;

    switch (expectedCorrelation) {
      case 'positive':
        expectedCoefficient = 0.5; // 预期正相关
        deviation = expectedCoefficient - coefficient;
        break;
      case 'negative':
        expectedCoefficient = -0.5; // 预期负相关
        deviation = coefficient - expectedCoefficient; // 注意符号
        break;
      case 'none':
        expectedCoefficient = 0;
        deviation = Math.abs(coefficient);
        break;
    }

    // 判断是否存在显著断裂
    if (Math.abs(deviation) > deviationThreshold) {
      const actualCorrelationType =
        coefficient > 0.3 ? 'positive' : coefficient < -0.3 ? 'negative' : 'none';

      return {
        metric1: '指标1',
        metric2: '指标2',
        correlationType: actualCorrelationType,
        expectedRelation: `预期${expectedCorrelation}相关`,
        actualValue: coefficient,
        deviation: deviation,
      };
    }

    return null;
  }

  /**
   * 检测单指标异常值（IQR四分位距法）
   * @param data 数据序列
   * @param threshold IQR倍数阈值（默认1.5）
   * @returns 异常值检测结果
   */
  detectOutlier(data: number[], threshold: number = 1.5): OutlierResult | null {
    if (data.length < 4) {
      return null;
    }

    // 排序
    const sorted = [...data].sort((a, b) => a - b);
    const n = sorted.length;

    // 计算四分位数
    const q1Index = Math.floor(n / 4);
    const q3Index = Math.floor((3 * n) / 4);
    const q1 = sorted[q1Index];
    const q3 = sorted[q3Index];
    const iqr = q3 - q1;

    // 计算边界
    const lowerBound = q1 - threshold * iqr;
    const upperBound = q3 + threshold * iqr;

    // 检查最大值是否为异常值
    const maxValue = sorted[n - 1];
    const minValue = sorted[0];

    if (maxValue > upperBound) {
      return {
        isOutlier: true,
        value: maxValue,
        lowerBound,
        upperBound,
        outlierType: 'high',
      };
    }

    if (minValue < lowerBound) {
      return {
        isOutlier: true,
        value: minValue,
        lowerBound,
        upperBound,
        outlierType: 'low',
      };
    }

    return {
      isOutlier: false,
      value: data[data.length - 1],
      lowerBound,
      upperBound,
    };
  }

  /**
   * 综合计算统计异常评分
   * @param contradictionsCount 矛盾数量
   * @param correlationBreaksCount 相关性断裂数量
   * @param outlierCount 异常值数量
   * @param maxPossibleScore 最大评分（默认100）
   * @returns 0-100的异常评分
   */
  calculateAnomalyScore(
    contradictionsCount: number,
    correlationBreaksCount: number,
    outlierCount: number,
    maxPossibleScore: number = 100
  ): number {
    // 权重配置
    const contradictionWeight = 15;    // 每个矛盾权重
    const correlationBreakWeight = 20; // 每个相关性断裂权重
    const outlierWeight = 10;          // 每个异常值权重

    const rawScore =
      contradictionsCount * contradictionWeight +
      correlationBreaksCount * correlationBreakWeight +
      outlierCount * outlierWeight;

    // 限制在0-maxPossibleScore范围内
    return Math.min(maxPossibleScore, Math.max(0, rawScore));
  }

  /**
   * 检测CMI与医保扣款的相关性断裂
   * 预期：CMI上升 -> 扣款减少（效率提升），或至少不显著增加
   */
  detectCMIvsDeductionBreak(
    performanceData: DeptPerformanceData[],
    insuranceData: MedicalInsuranceDeduction[]
  ): StatisticalAnomaly | null {
    // 按月份排序
    const sortedPerformance = [...performanceData].sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    // 按科室汇总每月扣款
    const monthlyDeductionMap = new Map<string, number>();
    for (const ded of insuranceData) {
      const current = monthlyDeductionMap.get(ded.month) || 0;
      monthlyDeductionMap.set(ded.month, current + ded.deductionAmount);
    }

    const cmiData: number[] = [];
    const deductionData: number[] = [];
    const months: string[] = [];

    for (const perf of sortedPerformance) {
      const deduction = monthlyDeductionMap.get(perf.month) || 0;
      cmiData.push(perf.CMI);
      deductionData.push(deduction);
      months.push(perf.month);
    }

    if (cmiData.length < 3) {
      return null;
    }

    // 预期：CMI与扣款负相关（CMI高=技术难度高=扣款少）
    const correlation = this.calculateCorrelation(cmiData, deductionData);

    // 检测正相关（异常）
    if (correlation.coefficient > 0.3) {
      return {
        metric1: 'CMI',
        metric2: '医保扣款',
        correlationType: 'positive',
        expectedRelation: '预期负相关（CMI高则扣款少）',
        actualValue: correlation.coefficient,
        deviation: correlation.coefficient - (-0.5),
      };
    }

    return null;
  }

  /**
   * 检测收支结余与均次费用的相关性断裂
   * 预期：均次费用高 -> 结余低（成本高）
   */
  detectSurplusvsAvgCostBreak(
    performanceData: DeptPerformanceData[]
  ): StatisticalAnomaly | null {
    if (performanceData.length < 3) {
      return null;
    }

    // 按月份排序
    const sorted = [...performanceData].sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    const surplusData = sorted.map(p => p.surplus);
    const avgCostData = sorted.map(p => p.avgCostPerCase);

    // 预期：均次费用与结余负相关
    const correlation = this.calculateCorrelation(surplusData, avgCostData);

    // 检测正相关或零相关（异常）
    if (correlation.coefficient > 0.2) {
      return {
        metric1: '收支结余',
        metric2: '均次费用',
        correlationType: correlation.coefficient > 0 ? 'positive' : 'none',
        expectedRelation: '预期负相关（均次费用高则结余低）',
        actualValue: correlation.coefficient,
        deviation: correlation.coefficient - (-0.5),
      };
    }

    return null;
  }

  /**
   * 检测药占比与耗材比的相关性
   * 预期：药占比高 -> 耗材比低（替代效应）
   */
  detectDrugvsMaterialRatioBreak(
    materialsData: DrugAndMaterialUsage[]
  ): StatisticalAnomaly | null {
    if (materialsData.length < 3) {
      return null;
    }

    // 按月份排序
    const sorted = [...materialsData].sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    const drugRatioData = sorted.map(m => m.drugRatio);
    const materialRatioData = sorted.map(m => m.materialRatio);

    // 预期：药占比与耗材比负相关
    const correlation = this.calculateCorrelation(drugRatioData, materialRatioData);

    // 检测正相关（异常）
    if (correlation.coefficient > 0.3) {
      return {
        metric1: '药占比',
        metric2: '耗材比',
        correlationType: 'positive',
        expectedRelation: '预期负相关（药品与耗材存在替代效应）',
        actualValue: correlation.coefficient,
        deviation: correlation.coefficient - (-0.5),
      };
    }

    return null;
  }

  /**
   * 检测床位使用率的异常值
   */
  detectBedUtilizationOutlier(
    performanceData: DeptPerformanceData[]
  ): OutlierResult | null {
    if (performanceData.length < 4) {
      return null;
    }

    const bedUtilRates = performanceData.map(p => p.bedUtilizationRate);
    return this.detectOutlier(bedUtilRates, 1.5);
  }

  /**
   * 检测均次费用的异常值
   */
  detectAvgCostOutlier(
    performanceData: DeptPerformanceData[]
  ): OutlierResult | null {
    if (performanceData.length < 4) {
      return null;
    }

    const avgCosts = performanceData.map(p => p.avgCostPerCase);
    return this.detectOutlier(avgCosts, 1.5);
  }

  /**
   * 对科室全部数据进行统计异常检测
   */
  analyzeForDept(
    performanceData: DeptPerformanceData[],
    insuranceData: MedicalInsuranceDeduction[],
    materialsData: DrugAndMaterialUsage[]
  ): StatisticalAnomaly[] {
    const anomalies: StatisticalAnomaly[] = [];

    // 过滤当前科室数据
    const deptId = performanceData[0]?.deptId || insuranceData[0]?.deptId || materialsData[0]?.deptId;
    const deptPerformance = performanceData.filter(p => p.deptId === deptId);
    const deptInsurance = insuranceData.filter(i => i.deptId === deptId);
    const deptMaterials = materialsData.filter(m => m.deptId === deptId);

    // CMI与扣款相关性检测
    const cmiDeductionAnomaly = this.detectCMIvsDeductionBreak(
      deptPerformance,
      deptInsurance
    );
    if (cmiDeductionAnomaly) {
      anomalies.push(cmiDeductionAnomaly);
    }

    // 收支结余与均次费用相关性检测
    const surplusAvgCostAnomaly = this.detectSurplusvsAvgCostBreak(deptPerformance);
    if (surplusAvgCostAnomaly) {
      anomalies.push(surplusAvgCostAnomaly);
    }

    // 药占比与耗材比相关性检测
    if (deptMaterials.length > 0) {
      const drugMaterialAnomaly = this.detectDrugvsMaterialRatioBreak(deptMaterials);
      if (drugMaterialAnomaly) {
        anomalies.push(drugMaterialAnomaly);
      }
    }

    return anomalies;
  }
}

// 导出单例
export const statisticalAnalyzer = new StatisticalAnalyzer();

export default StatisticalAnalyzer;