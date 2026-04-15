/**
 * 指标矛盾规则引擎
 * 科室绩效-医保联合异常检测系统
 *
 * 检测「绩效达标但医保大额扣款」等矛盾模式
 */

import {
  ContradictionType,
  Severity,
  Contradiction,
  ContradictionRule,
  DeptPerformanceData,
  MedicalInsuranceDeduction,
  DrugAndMaterialUsage,
} from '../types';
import { loadThresholdConfig, reloadRulesConfig, ThresholdConfig, getDefaultThresholds } from '../config/rulesConfig';

// 规则检测输入数据接口
interface RuleInputData {
  performance: DeptPerformanceData | null;
  insurance: MedicalInsuranceDeduction[];
  materials: DrugAndMaterialUsage | null;
  previousPerformance?: DeptPerformanceData;
  previousInsurance?: MedicalInsuranceDeduction[];
}

// 运行时阈值配置（可动态重载）
let RUNTIME_THRESHOLDS: ThresholdConfig = getDefaultThresholds();

// 初始化时从配置文件加载阈值
try {
  RUNTIME_THRESHOLDS = loadThresholdConfig();
} catch (error) {
  console.warn('[ContradictionRules] Failed to load threshold config, using defaults');
}

// 规则1：绩效达标但医保大额扣款
// 检测逻辑：科室有结余（绩效达标）但存在大额医保扣款
function detectPerformanceGoodButDeductionHigh(data: RuleInputData): Contradiction | null {
  const { performance, insurance } = data;

  if (!performance || insurance.length === 0) {
    return null;
  }

  const { surplus } = performance;
  const totalDeduction = insurance.reduce((sum, item) => sum + item.deductionAmount, 0);

  // 条件：结余 > 0 且 扣款金额 > 高阈值
  if (surplus > RUNTIME_THRESHOLDS.surplusPositiveThreshold &&
      totalDeduction > RUNTIME_THRESHOLDS.deductionHighThreshold) {
    return {
      type: ContradictionType.PerformanceGoodButDeductionHigh,
      description: `科室结余为正(${surplus.toFixed(2)}万元)但医保扣款达${totalDeduction.toFixed(2)}元，存在隐性问题`,
      severity: Severity.High,
      affectedMetrics: ['surplus', 'deductionAmount'],
      recommendation: '建议核查医保扣款明细，确认是否存在分解住院、过度检查等行为',
    };
  }

  return null;
}

// 规则2：药占比超标但耗材比正常
// 检测逻辑：药占比超过阈值但耗材比处于正常范围，可能存在用药不合理
function detectDrugRatioHighButMaterialNormal(data: RuleInputData): Contradiction | null {
  const { materials } = data;

  if (!materials) {
    return null;
  }

  const { drugRatio, materialRatio } = materials;

  // 条件：药占比 > 30% 且 耗材比 < 15%
  if (drugRatio > RUNTIME_THRESHOLDS.drugRatioThreshold &&
      materialRatio < RUNTIME_THRESHOLDS.materialRatioNormalThreshold) {
    return {
      type: ContradictionType.DrugRatioHighButMaterialNormal,
      description: `药占比偏高(${ (drugRatio * 100).toFixed(1) }%)但耗材比正常(${ (materialRatio * 100).toFixed(1) }%)，药品使用可能不合理`,
      severity: Severity.Medium,
      affectedMetrics: ['drugRatio', 'materialRatio'],
      recommendation: '建议核查药品使用结构，评估是否存在辅助用药滥用或药品替换耗材行为',
    };
  }

  return null;
}

// 规则3：CMI上升但医保扣款反而增加
// 检测逻辑：CMI同比上升（技术难度提升）但扣款金额也增加，可能存在操作问题
function detectCMIRisingButDeductionIncreasing(data: RuleInputData): Contradiction | null {
  const { performance, previousPerformance, insurance, previousInsurance } = data;

  if (!performance || !previousPerformance || insurance.length === 0 || !previousInsurance) {
    return null;
  }

  const currentCMI = performance.CMI;
  const previousCMI = previousPerformance.CMI;
  const currentDeduction = insurance.reduce((sum, item) => sum + item.deductionAmount, 0);
  const previousDeduction = previousInsurance.reduce((sum, item) => sum + item.deductionAmount, 0);

  const cmiChange = (currentCMI - previousCMI) / previousCMI;
  const deductionChange = (currentDeduction - previousDeduction) / (previousDeduction || 1);

  // 条件：CMI上升 > 阈值 且 扣款增加 > 0
  if (cmiChange > RUNTIME_THRESHOLDS.cmiChangeThreshold && deductionChange > 0) {
    return {
      type: ContradictionType.CMIRisingButDeductionIncreasing,
      description: `CMI指数同比上升(${ (cmiChange * 100).toFixed(1) }%)但医保扣款同比增加(${ (deductionChange * 100).toFixed(1) }%)，存在操作异常`,
      severity: Severity.High,
      affectedMetrics: ['CMI', 'deductionAmount'],
      recommendation: '建议核查CMI提升对应的医疗行为，确认是否存在编码高套或操作不当',
    };
  }

  return null;
}

// 规则4：床位使用率高但收入低
// 检测逻辑：床位使用率高但收入偏低，可能存在住院门槛低或检查过多问题
function detectBedUtilHighButRevenueLow(data: RuleInputData): Contradiction | null {
  const { performance } = data;

  if (!performance) {
    return null;
  }

  const { bedUtilizationRate, revenue, actualBeds, month } = performance;

  // 计算月均床位收入
  const monthRevenuePerBed = revenue / actualBeds;

  // 条件：床位使用率 > 高阈值 且 单床收入 < 低阈值
  if (bedUtilizationRate > RUNTIME_THRESHOLDS.bedUtilHighThreshold &&
      monthRevenuePerBed < RUNTIME_THRESHOLDS.revenueLowThreshold) {
    return {
      type: ContradictionType.BedUtilHighButRevenueLow,
      description: `床位使用率偏高(${ (bedUtilizationRate * 100).toFixed(1) }%)但单床收入偏低(${ monthRevenuePerBed.toFixed(2) }万元)，住院效益不佳`,
      severity: Severity.Medium,
      affectedMetrics: ['bedUtilizationRate', 'revenue', 'actualBeds'],
      recommendation: '建议核查住院患者结构，评估是否存在低门槛入院或检查过度情况',
    };
  }

  return null;
}

// 规则5：支出异常波动
// 检测逻辑：支出环比或同比出现异常波动
function detectExpenseAbnormalSpike(data: RuleInputData): Contradiction | null {
  const { performance, previousPerformance } = data;

  if (!performance || !previousPerformance) {
    return null;
  }

  const { expense, month } = performance;
  const { expense: prevExpense } = previousPerformance;

  // 计算支出变化率
  const expenseChange = (expense - prevExpense) / (prevExpense || 1);

  // 条件：支出波动超过阈值
  if (Math.abs(expenseChange) > RUNTIME_THRESHOLDS.expenseSpikeThreshold) {
    const direction = expenseChange > 0 ? '增加' : '减少';
    return {
      type: ContradictionType.ExpenseAbnormalSpike,
      description: `支出${direction}${ (Math.abs(expenseChange) * 100).toFixed(1) }%，波动异常`,
      severity: expenseChange > 0 ? Severity.High : Severity.Low,
      affectedMetrics: ['expense'],
      recommendation: expenseChange > 0
        ? '建议核查支出明细，确认是否存在药品耗材价格调整或新增支出项目'
        : '建议确认支出减少原因，排除数据统计口径变化',
    };
  }

  return null;
}

// 矛盾规则数组
export const contradictionRules: ContradictionRule[] = [
  {
    type: ContradictionType.PerformanceGoodButDeductionHigh,
    detect: detectPerformanceGoodButDeductionHigh,
    severity: Severity.High,
    description: '绩效达标但医保大额扣款',
  },
  {
    type: ContradictionType.DrugRatioHighButMaterialNormal,
    detect: detectDrugRatioHighButMaterialNormal,
    severity: Severity.Medium,
    description: '药占比超标但耗材比正常',
  },
  {
    type: ContradictionType.CMIRisingButDeductionIncreasing,
    detect: detectCMIRisingButDeductionIncreasing,
    severity: Severity.High,
    description: 'CMI上升但医保扣款反而增加',
  },
  {
    type: ContradictionType.BedUtilHighButRevenueLow,
    detect: detectBedUtilHighButRevenueLow,
    severity: Severity.Medium,
    description: '床位使用率高但收入低',
  },
  {
    type: ContradictionType.ExpenseAbnormalSpike,
    detect: detectExpenseAbnormalSpike,
    severity: Severity.Medium,
    description: '支出异常波动',
  },
];

// 获取规则严重程度
export function getRuleSeverity(ruleType: ContradictionType): Severity {
  const rule = contradictionRules.find(r => r.type === ruleType);
  return rule ? rule.severity : Severity.Low;
}

// 获取规则描述
export function getRuleDescription(ruleType: ContradictionType): string {
  const rule = contradictionRules.find(r => r.type === ruleType);
  return rule ? rule.description : '';
}

// 更新阈值配置（运行时动态更新）
export function updateThresholds(newThresholds: Partial<ThresholdConfig>): void {
  Object.assign(RUNTIME_THRESHOLDS, newThresholds);
  console.log('[ContradictionRules] Thresholds updated at runtime');
}

// 获取当前阈值配置
export function getCurrentThresholds(): ThresholdConfig {
  return { ...RUNTIME_THRESHOLDS };
}

// 从配置文件重载阈值（运行时动态重载）
export function reloadThresholdsFromConfig(configPath?: string): ThresholdConfig {
  const rulesConfig = reloadRulesConfig(configPath);
  RUNTIME_THRESHOLDS = rulesConfig.thresholds;
  console.log('[ContradictionRules] Thresholds reloaded from config file');
  return RUNTIME_THRESHOLDS;
}

export default contradictionRules;