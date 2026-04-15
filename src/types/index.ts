/**
 * 数据模型类型定义
 * 科室绩效-医保联合异常检测系统
 */

// 数据格式枚举
export enum DataFormat {
  CSV = 'csv',
  JSON = 'json',
  EXCEL = 'excel',
  UNKNOWN = 'unknown',
}

// 矛盾类型枚举
export enum ContradictionType {
  PerformanceGoodButDeductionHigh = 'PerformanceGoodButDeductionHigh',
  DrugRatioHighButMaterialNormal = 'DrugRatioHighButMaterialNormal',
  CMIRisingButDeductionIncreasing = 'CMIRisingButDeductionIncreasing',
  BedUtilHighButRevenueLow = 'BedUtilHighButRevenueLow',
  ExpenseAbnormalSpike = 'ExpenseAbnormalSpike',
}

// 严重程度枚举
export enum Severity {
  Low = 'low',
  Medium = 'medium',
  High = 'high',
  Critical = 'critical',
}

// 绩效数据接口
export interface DeptPerformanceData {
  deptId: string;
  deptName: string;
  month: string; // YYYY-MM 格式
  revenue: number;        // 收入（万元）
  expense: number;       // 支出（万元）
  surplus: number;       // 结余（万元）
  CMI: number;           // 病例组合指数
  avgCostPerCase: number; // 均次费用（元）
  actualBeds: number;    // 实际开放床位数
  bedUtilizationRate: number; // 床位使用率（0-1）
}

// 医保扣款数据接口
export interface MedicalInsuranceDeduction {
  deptId: string;
  month: string; // YYYY-MM 格式
  deductionType: string;  // 扣款类型
  deductionAmount: number; // 扣款金额（元）
  reasonCode: string;      // 原因代码
  description: string;    // 扣款描述
  claimId: string;        // 结算ID
}

// 药品耗材使用数据接口
export interface DrugAndMaterialUsage {
  deptId: string;
  month: string; // YYYY-MM 格式
  drugCost: number;     // 药品费用（万元）
  materialCost: number; // 耗材费用（万元）
  drugRatio: number;    // 药占比（0-1）
  materialRatio: number; // 耗材比（0-1）
  totalCost: number;    // 总费用（万元）
}

// 矛盾信息接口
export interface Contradiction {
  type: ContradictionType;
  description: string;
  severity: Severity;
  affectedMetrics: string[];
  recommendation: string;
}

// 统计异常接口
export interface StatisticalAnomaly {
  metric1: string;
  metric2: string;
  correlationType: 'positive' | 'negative' | 'none';
  expectedRelation: string;
  actualValue: number;
  deviation: number; // 偏差程度
}

// 联合分析结果接口
export interface CombinedAnalysisResult {
  deptId: string;
  deptName: string;
  month: string;
  contradictions: Contradiction[];
  statisticalAnomalies: StatisticalAnomaly[];
  riskScore: number; // 0-100
}

// 矛盾规则接口
export interface ContradictionRule {
  type: ContradictionType;
  detect: (data: {
    performance: DeptPerformanceData | null;
    insurance: MedicalInsuranceDeduction[];
    materials: DrugAndMaterialUsage | null;
    previousPerformance?: DeptPerformanceData;
    previousInsurance?: MedicalInsuranceDeduction[];
  }) => Contradiction | null;
  severity: Severity;
  description: string;
}

// 数据完整性验证结果
export interface DataIntegrityResult {
  isValid: boolean;
  missingDepts: string[];
  missingMonths: string[];
  errors: string[];
}

// 阈值配置接口
export interface ThresholdConfig {
  surplusPositiveThreshold: number;     // 结余为正的阈值（万元）
  deductionHighThreshold: number;         // 大额扣款阈值（元）
  drugRatioThreshold: number;             // 药占比超标阈值（0-1）
  materialRatioNormalThreshold: number;  // 耗材比正常上限（0-1）
  cmiChangeThreshold: number;             // CMI变化阈值（0-1）
  bedUtilHighThreshold: number;           // 床位使用率高阈值（0-1）
  revenueLowThreshold: number;            // 收入低阈值（万元）
  expenseSpikeThreshold: number;         // 支出异常波动阈值（比例）
}

// 分析报告汇总
export interface AnalysisSummary {
  totalDepts: number;
  anomalyDepts: number;
  avgRiskScore: number;
  contradictionCounts: Record<ContradictionType, number>;
  generatedAt: string;
  analysisPeriod: {
    startMonth: string;
    endMonth: string;
  };
}

// CSV导出记录接口
export interface ContradictionExportRecord {
  deptId: string;
  deptName: string;
  month: string;
  contradictionType: string;
  severity: string;
  description: string;
  affectedMetrics: string;
  recommendation: string;
}

export interface StatisticalAnomalyExportRecord {
  deptId: string;
  deptName: string;
  month: string;
  metric1: string;
  metric2: string;
  correlationType: string;
  expectedRelation: string;
  actualValue: number;
  deviation: number;
}
