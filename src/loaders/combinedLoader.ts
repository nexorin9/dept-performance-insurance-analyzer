/**
 * 统一数据加载器
 * 整合绩效数据、医保扣款数据、药品耗材数据加载器，并实现数据完整性验证
 */

import { DeptPerformanceData, MedicalInsuranceDeduction, DrugAndMaterialUsage, DataIntegrityResult } from '../types';
import { loadPerformanceData } from './performanceLoader';
import { loadInsuranceData } from './insuranceLoader';
import { loadMaterialsData } from './materialsLoader';

/**
 * 统一数据加载器
 * 整合三个数据加载器，提供统一的数据加载和验证接口
 */
export class CombinedDataLoader {
  private performanceData: DeptPerformanceData[] = [];
  private insuranceData: MedicalInsuranceDeduction[] = [];
  private materialsData: DrugAndMaterialUsage[] = [];

  /**
   * 加载全部三种数据源
   */
  async loadAllData(
    performancePath: string,
    insurancePath: string,
    materialsPath: string
  ): Promise<{
    performance: DeptPerformanceData[];
    insurance: MedicalInsuranceDeduction[];
    materials: DrugAndMaterialUsage[];
  }> {
    // 并行加载三种数据
    const [performance, insurance, materials] = await Promise.all([
      loadPerformanceData(performancePath),
      loadInsuranceData(insurancePath),
      loadMaterialsData(materialsPath),
    ]);

    this.performanceData = performance;
    this.insuranceData = insurance;
    this.materialsData = materials;

    return {
      performance: this.performanceData,
      insurance: this.insuranceData,
      materials: this.materialsData,
    };
  }

  /**
   * 单独加载绩效数据
   */
  async loadPerformance(performancePath: string): Promise<DeptPerformanceData[]> {
    this.performanceData = await loadPerformanceData(performancePath);
    return this.performanceData;
  }

  /**
   * 单独加载医保扣款数据
   */
  async loadInsurance(insurancePath: string): Promise<MedicalInsuranceDeduction[]> {
    this.insuranceData = await loadInsuranceData(insurancePath);
    return this.insuranceData;
  }

  /**
   * 单独加载药品耗材数据
   */
  async loadMaterials(materialsPath: string): Promise<DrugAndMaterialUsage[]> {
    this.materialsData = await loadMaterialsData(materialsPath);
    return this.materialsData;
  }

  /**
   * 获取已加载的绩效数据
   */
  getPerformanceData(): DeptPerformanceData[] {
    return this.performanceData;
  }

  /**
   * 获取已加载的医保扣款数据
   */
  getInsuranceData(): MedicalInsuranceDeduction[] {
    return this.insuranceData;
  }

  /**
   * 获取已加载的药品耗材数据
   */
  getMaterialsData(): DrugAndMaterialUsage[] {
    return this.materialsData;
  }

  /**
   * 验证数据完整性
   * 检查各数据源的 deptId/month 是否对齐
   */
  validateDataIntegrity(): DataIntegrityResult {
    const errors: string[] = [];
    const missingDepts: string[] = [];
    const missingMonths: string[] = [];

    // 获取各数据源的 deptId 和 month 集合
    const perfDepts = new Set(this.performanceData.map(p => p.deptId));
    const perfMonths = new Set(this.performanceData.map(p => p.month));

    const insuranceDepts = new Set(this.insuranceData.map(i => i.deptId));
    const insuranceMonths = new Set(this.insuranceData.map(i => i.month));

    const materialsDepts = new Set(this.materialsData.map(m => m.deptId));
    const materialsMonths = new Set(this.materialsData.map(m => m.month));

    // 检查绩效数据是否有数据
    if (this.performanceData.length === 0) {
      errors.push('绩效数据为空');
    }

    // 检查医保数据是否有数据
    if (this.insuranceData.length === 0) {
      errors.push('医保扣款数据为空');
    }

    // 检查药品耗材数据是否有数据
    if (this.materialsData.length === 0) {
      errors.push('药品耗材数据为空');
    }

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

    // 检查重复记录
    const perfDuplicates = this.findDuplicates(
      this.performanceData.map(p => `${p.deptId}-${p.month}`)
    );
    if (perfDuplicates.length > 0) {
      errors.push(`绩效数据存在重复记录: ${perfDuplicates.join(', ')}`);
    }

    const materialsDuplicates = this.findDuplicates(
      this.materialsData.map(m => `${m.deptId}-${m.month}`)
    );
    if (materialsDuplicates.length > 0) {
      errors.push(`药品耗材数据存在重复记录: ${materialsDuplicates.join(', ')}`);
    }

    return {
      isValid: errors.length === 0 && missingDepts.length === 0 && missingMonths.length === 0,
      missingDepts,
      missingMonths,
      errors,
    };
  }

  /**
   * 查找重复的 key
   */
  private findDuplicates(keys: string[]): string[] {
    const seen = new Set<string>();
    const duplicates: string[] = [];

    for (const key of keys) {
      if (seen.has(key)) {
        duplicates.push(key);
      } else {
        seen.add(key);
      }
    }

    return duplicates;
  }

  /**
   * 按科室和月份获取绩效数据
   */
  getPerformanceByDeptAndMonth(deptId: string, month: string): DeptPerformanceData | null {
    return this.performanceData.find(p => p.deptId === deptId && p.month === month) || null;
  }

  /**
   * 按科室和月份获取医保扣款数据
   */
  getInsuranceByDeptAndMonth(deptId: string, month: string): MedicalInsuranceDeduction[] {
    return this.insuranceData.filter(i => i.deptId === deptId && i.month === month);
  }

  /**
   * 按科室和月份获取药品耗材数据
   */
  getMaterialsByDeptAndMonth(deptId: string, month: string): DrugAndMaterialUsage | null {
    return this.materialsData.find(m => m.deptId === deptId && m.month === month) || null;
  }

  /**
   * 获取所有科室ID列表
   */
  getAllDeptIds(): string[] {
    const depts = new Set([
      ...this.performanceData.map(p => p.deptId),
      ...this.insuranceData.map(i => i.deptId),
      ...this.materialsData.map(m => m.deptId),
    ]);
    return Array.from(depts).sort();
  }

  /**
   * 获取所有月份列表
   */
  getAllMonths(): string[] {
    const months = new Set([
      ...this.performanceData.map(p => p.month),
      ...this.insuranceData.map(i => i.month),
      ...this.materialsData.map(m => m.month),
    ]);
    return Array.from(months).sort();
  }

  /**
   * 获取汇总统计信息
   */
  getSummary(): {
    totalPerformanceRecords: number;
    totalInsuranceRecords: number;
    totalMaterialsRecords: number;
    deptCount: number;
    monthCount: number;
  } {
    const deptIds = this.getAllDeptIds();
    const months = this.getAllMonths();

    return {
      totalPerformanceRecords: this.performanceData.length,
      totalInsuranceRecords: this.insuranceData.length,
      totalMaterialsRecords: this.materialsData.length,
      deptCount: deptIds.length,
      monthCount: months.length,
    };
  }
}

export default CombinedDataLoader;
