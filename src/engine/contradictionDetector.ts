/**
 * 矛盾检测执行器
 * 科室绩效-医保联合异常检测系统
 *
 * 调用规则引擎对全部科室数据执行矛盾检测
 */

import {
  Contradiction,
  ContradictionType,
  Severity,
  DeptPerformanceData,
  MedicalInsuranceDeduction,
  DrugAndMaterialUsage,
} from '../types';
import { contradictionRules, getRuleSeverity } from './contradictionRules';

/**
 * 矛盾检测结果（带科室信息）
 */
export interface DeptContradictionResult {
  deptId: string;
  deptName: string;
  month: string;
  contradiction: Contradiction;
}

/**
 * 检测结果统计
 */
export interface DetectionStatistics {
  totalDeptMonthCombinations: number;
  totalContradictions: number;
  contradictionsByType: Record<ContradictionType, number>;
  contradictionsBySeverity: Record<Severity, number>;
  highRiskDepts: string[];
}

/**
 * 矛盾检测执行器
 * 负责对科室数据进行矛盾检测
 */
export class ContradictionDetector {
  private rules = contradictionRules;

  /**
   * 对单个科室执行矛盾检测
   */
  detectForDept(
    deptId: string,
    deptName: string,
    month: string,
    performance: DeptPerformanceData | null,
    insurance: MedicalInsuranceDeduction[],
    materials: DrugAndMaterialUsage | null,
    previousPerformance?: DeptPerformanceData,
    previousInsurance?: MedicalInsuranceDeduction[]
  ): Contradiction[] {
    const contradictions: Contradiction[] = [];

    for (const rule of this.rules) {
      try {
        const ruleInput = {
          performance,
          insurance,
          materials,
          previousPerformance,
          previousInsurance,
        };

        const result = rule.detect(ruleInput);
        if (result) {
          contradictions.push(result);
        }
      } catch (error) {
        // 单条规则检测失败不影响其他规则，继续检测
        console.warn(`规则 ${rule.type} 检测失败:`, error);
      }
    }

    return contradictions;
  }

  /**
   * 遍历所有 deptId/month 组合，调用规则引擎
   * 返回所有检测到的矛盾
   */
  detectAll(
    performanceData: DeptPerformanceData[],
    insuranceData: MedicalInsuranceDeduction[],
    materialsData: DrugAndMaterialUsage[]
  ): DeptContradictionResult[] {
    const results: DeptContradictionResult[] = [];

    // 构建医保扣款查找映射: deptId -> month -> MedicalInsuranceDeduction[]
    const insuranceMap = new Map<string, Map<string, MedicalInsuranceDeduction[]>>();
    for (const ins of insuranceData) {
      if (!insuranceMap.has(ins.deptId)) {
        insuranceMap.set(ins.deptId, new Map());
      }
      const monthMap = insuranceMap.get(ins.deptId)!;
      if (!monthMap.has(ins.month)) {
        monthMap.set(ins.month, []);
      }
      monthMap.get(ins.month)!.push(ins);
    }

    // 构建药品耗材查找映射: deptId -> month -> DrugAndMaterialUsage
    const materialsMap = new Map<string, Map<string, DrugAndMaterialUsage>>();
    for (const mat of materialsData) {
      if (!materialsMap.has(mat.deptId)) {
        materialsMap.set(mat.deptId, new Map());
      }
      materialsMap.get(mat.deptId)!.set(mat.month, mat);
    }

    // 按 deptId/month 分组绩效数据
    const perfMap = new Map<string, DeptPerformanceData>();
    for (const perf of performanceData) {
      const key = `${perf.deptId}-${perf.month}`;
      perfMap.set(key, perf);
    }

    // 获取所有唯一的 deptId/month 组合
    const combinations = new Set<string>();
    for (const perf of performanceData) {
      combinations.add(`${perf.deptId}-${perf.month}`);
    }

    // 处理每个组合
    for (const combo of combinations) {
      const [deptId, month] = combo.split('-');
      const perf = perfMap.get(combo) || null;
      const ins = insuranceMap.get(deptId)?.get(month) || [];
      const mat = materialsMap.get(deptId)?.get(month) || null;

      // 获取上一个月的绩效数据（用于比较）
      const prevMonth = this.getPreviousMonth(month);
      const prevKey = `${deptId}-${prevMonth}`;
      const prevPerf = perfMap.get(prevKey) || undefined;
      const prevIns = insuranceMap.get(deptId)?.get(prevMonth) || undefined;

      // 获取科室名称
      const deptName = perf?.deptName || deptId;

      // 执行检测
      const contradictions = this.detectForDept(
        deptId,
        deptName,
        month,
        perf,
        ins,
        mat,
        prevPerf,
        prevIns
      );

      // 添加结果
      for (const contradiction of contradictions) {
        results.push({
          deptId,
          deptName,
          month,
          contradiction,
        });
      }
    }

    return results;
  }

  /**
   * 根据矛盾类型计算严重程度评分
   */
  getSeverityScore(contradiction: Contradiction): number {
    const baseScores: Record<Severity, number> = {
      [Severity.Low]: 25,
      [Severity.Medium]: 50,
      [Severity.High]: 75,
      [Severity.Critical]: 100,
    };

    return baseScores[contradiction.severity] || 0;
  }

  /**
   * 计算单个科室的综合风险评分
   */
  getDeptRiskScore(contradictions: Contradiction[]): number {
    if (contradictions.length === 0) return 0;

    // 加权评分：各矛盾严重程度分数之和，受矛盾数量衰减
    const totalScore = contradictions.reduce((sum, c) => sum + this.getSeverityScore(c), 0);
    const decayFactor = 1 / (1 + contradictions.length * 0.1);

    return Math.min(100, Math.round(totalScore * decayFactor));
  }

  /**
   * 将 Contradiction 转为可读字符串
   */
  formatContradiction(contradiction: Contradiction): string {
    const severityLabel = {
      [Severity.Low]: '⚪ 低',
      [Severity.Medium]: '🟡 中',
      [Severity.High]: '🟠 高',
      [Severity.Critical]: '🔴 严重',
    };

    const label = severityLabel[contradiction.severity] || '⚪ 低';
    const metrics = contradiction.affectedMetrics.join(', ');

    return [
      `[${label}] ${contradiction.description}`,
      `影响指标: ${metrics}`,
      `建议: ${contradiction.recommendation}`,
    ].join('\n    ');
  }

  /**
   * 格式化检测结果统计
   */
  formatStatistics(stats: DetectionStatistics): string {
    const lines: string[] = [
      '=== 矛盾检测统计 ===',
      `总检测组合数: ${stats.totalDeptMonthCombinations}`,
      `检测到矛盾总数: ${stats.totalContradictions}`,
      '',
      '按类型统计:',
    ];

    for (const [type, count] of Object.entries(stats.contradictionsByType)) {
      if (count > 0) {
        lines.push(`  ${type}: ${count}`);
      }
    }

    lines.push('', '按严重程度统计:');
    for (const [severity, count] of Object.entries(stats.contradictionsBySeverity)) {
      if (count > 0) {
        lines.push(`  ${severity}: ${count}`);
      }
    }

    if (stats.highRiskDepts.length > 0) {
      lines.push('', `高风险科室 (评分>=75): ${stats.highRiskDepts.join(', ')}`);
    }

    return lines.join('\n');
  }

  /**
   * 计算检测统计信息
   */
  calculateStatistics(results: DeptContradictionResult[]): DetectionStatistics {
    const contradictionsByType: Record<ContradictionType, number> = {
      [ContradictionType.PerformanceGoodButDeductionHigh]: 0,
      [ContradictionType.DrugRatioHighButMaterialNormal]: 0,
      [ContradictionType.CMIRisingButDeductionIncreasing]: 0,
      [ContradictionType.BedUtilHighButRevenueLow]: 0,
      [ContradictionType.ExpenseAbnormalSpike]: 0,
    };

    const contradictionsBySeverity: Record<Severity, number> = {
      [Severity.Low]: 0,
      [Severity.Medium]: 0,
      [Severity.High]: 0,
      [Severity.Critical]: 0,
    };

    const highRiskDepts: Set<string> = new Set();

    // 按科室聚合矛盾
    const deptScores = new Map<string, { score: number; months: Set<string> }>();

    for (const result of results) {
      contradictionsByType[result.contradiction.type]++;
      contradictionsBySeverity[result.contradiction.severity]++;

      // 累计科室评分
      const existing = deptScores.get(result.deptId) || { score: 0, months: new Set() };
      existing.score += this.getSeverityScore(result.contradiction);
      existing.months.add(result.month);
      deptScores.set(result.deptId, existing);
    }

    // 计算高风险科室（评分 >= 75）
    for (const [deptId, data] of deptScores.entries()) {
      const decayFactor = 1 / (1 + data.months.size * 0.1);
      const finalScore = Math.min(100, Math.round(data.score * decayFactor));
      if (finalScore >= 75) {
        highRiskDepts.add(deptId);
      }
    }

    // 计算总检测组合数
    const uniqueCombos = new Set<string>();
    for (const result of results) {
      uniqueCombos.add(`${result.deptId}-${result.month}`);
    }

    return {
      totalDeptMonthCombinations: uniqueCombos.size,
      totalContradictions: results.length,
      contradictionsByType,
      contradictionsBySeverity,
      highRiskDepts: Array.from(highRiskDepts),
    };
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

export default ContradictionDetector;
