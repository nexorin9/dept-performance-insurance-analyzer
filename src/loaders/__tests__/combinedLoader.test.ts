/**
 * 统一数据加载器测试
 */

import * as fs from 'fs';
import * as path from 'path';
import { CombinedDataLoader } from '../combinedLoader';

describe('CombinedDataLoader', () => {
  const testDataDir = path.join(__dirname, '__testdata__');

  beforeAll(() => {
    if (!fs.existsSync(testDataDir)) {
      fs.mkdirSync(testDataDir, { recursive: true });
    }
  });

  afterAll(() => {
    const rmrf = (dir: string, retries = 3): void => {
      if (!fs.existsSync(dir)) return;
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {
        if (retries > 0) {
          setTimeout(() => rmrf(dir, retries - 1), 200);
        }
      }
    };
    rmrf(testDataDir);
  });

  describe('loadAllData', () => {
    it('should load all three data sources', async () => {
      // 创建测试数据文件
      const perfCsvPath = path.join(testDataDir, 'perf.csv');
      fs.writeFileSync(perfCsvPath, `deptId,deptName,month,revenue,expense,surplus,CMI,avgCostPerCase,actualBeds,bedUtilizationRate
D001,心内科,2024-01,150.5,120.3,30.2,1.25,8500,50,0.85
D002,神经内科,2024-01,200.8,180.5,20.3,1.35,9200,60,0.92`);

      const insuranceCsvPath = path.join(testDataDir, 'insurance.csv');
      fs.writeFileSync(insuranceCsvPath, `deptId,month,deductionType,deductionAmount,reasonCode,description,claimId
D001,2024-01,超限使用,5000,D001,药品超限使用,CLM001
D002,2024-01,超限使用,8000,D001,药品超限使用,CLM002`);

      const materialsCsvPath = path.join(testDataDir, 'materials.csv');
      fs.writeFileSync(materialsCsvPath, `deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost
D001,2024-01,50.5,30.2,0.35,0.21,144.3
D002,2024-01,65.8,25.6,0.42,0.16,156.7`);

      const loader = new CombinedDataLoader();
      const result = await loader.loadAllData(perfCsvPath, insuranceCsvPath, materialsCsvPath);

      expect(result.performance).toHaveLength(2);
      expect(result.insurance).toHaveLength(2);
      expect(result.materials).toHaveLength(2);
      expect(result.performance[0].deptId).toBe('D001');
      expect(result.insurance[0].deductionAmount).toBe(5000);
    });
  });

  describe('validateDataIntegrity', () => {
    it('should return valid for complete data', async () => {
      const perfCsvPath = path.join(testDataDir, 'perf_valid.csv');
      fs.writeFileSync(perfCsvPath, `deptId,deptName,month,revenue,expense,surplus,CMI,avgCostPerCase,actualBeds,bedUtilizationRate
D001,心内科,2024-01,150.5,120.3,30.2,1.25,8500,50,0.85`);

      const insuranceCsvPath = path.join(testDataDir, 'insurance_valid.csv');
      fs.writeFileSync(insuranceCsvPath, `deptId,month,deductionType,deductionAmount,reasonCode,description,claimId
D001,2024-01,超限使用,5000,D001,药品超限使用,CLM001`);

      const materialsCsvPath = path.join(testDataDir, 'materials_valid.csv');
      fs.writeFileSync(materialsCsvPath, `deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost
D001,2024-01,50.5,30.2,0.35,0.21,144.3`);

      const loader = new CombinedDataLoader();
      await loader.loadAllData(perfCsvPath, insuranceCsvPath, materialsCsvPath);
      const validation = loader.validateDataIntegrity();

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
      expect(validation.missingDepts).toHaveLength(0);
      expect(validation.missingMonths).toHaveLength(0);
    });

    it('should detect missing depts', async () => {
      const perfCsvPath = path.join(testDataDir, 'perf_missing_dept.csv');
      fs.writeFileSync(perfCsvPath, `deptId,deptName,month,revenue,expense,surplus,CMI,avgCostPerCase,actualBeds,bedUtilizationRate
D001,心内科,2024-01,150.5,120.3,30.2,1.25,8500,50,0.85`);

      const insuranceCsvPath = path.join(testDataDir, 'insurance_missing_dept.csv');
      fs.writeFileSync(insuranceCsvPath, `deptId,month,deductionType,deductionAmount,reasonCode,description,claimId
D001,2024-01,超限使用,5000,D001,药品超限使用,CLM001
D002,2024-01,超限使用,8000,D001,药品超限使用,CLM002`);

      const materialsCsvPath = path.join(testDataDir, 'materials_missing_dept.csv');
      fs.writeFileSync(materialsCsvPath, `deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost
D001,2024-01,50.5,30.2,0.35,0.21,144.3`);

      const loader = new CombinedDataLoader();
      await loader.loadAllData(perfCsvPath, insuranceCsvPath, materialsCsvPath);
      const validation = loader.validateDataIntegrity();

      expect(validation.isValid).toBe(false);
      expect(validation.missingDepts.length).toBeGreaterThan(0);
      expect(validation.missingDepts[0]).toContain('D002');
    });

    it('should detect empty performance data', async () => {
      const perfCsvPath = path.join(testDataDir, 'perf_empty.csv');
      fs.writeFileSync(perfCsvPath, `deptId,deptName,month,revenue,expense,surplus,CMI,avgCostPerCase,actualBeds,bedUtilizationRate`);

      const insuranceCsvPath = path.join(testDataDir, 'insurance_empty.csv');
      fs.writeFileSync(insuranceCsvPath, `deptId,month,deductionType,deductionAmount,reasonCode,description,claimId
D001,2024-01,超限使用,5000,D001,药品超限使用,CLM001`);

      const materialsCsvPath = path.join(testDataDir, 'materials_empty.csv');
      fs.writeFileSync(materialsCsvPath, `deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost
D001,2024-01,50.5,30.2,0.35,0.21,144.3`);

      const loader = new CombinedDataLoader();
      await loader.loadAllData(perfCsvPath, insuranceCsvPath, materialsCsvPath);
      const validation = loader.validateDataIntegrity();

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('绩效数据为空');
    });
  });

  describe('getAllDeptIds and getAllMonths', () => {
    it('should return all unique dept IDs and months', async () => {
      const perfCsvPath = path.join(testDataDir, 'perf_depts.csv');
      fs.writeFileSync(perfCsvPath, `deptId,deptName,month,revenue,expense,surplus,CMI,avgCostPerCase,actualBeds,bedUtilizationRate
D001,心内科,2024-01,150.5,120.3,30.2,1.25,8500,50,0.85
D002,神经内科,2024-01,200.8,180.5,20.3,1.35,9200,60,0.92
D001,心内科,2024-02,160.5,125.3,35.2,1.28,8600,50,0.87`);

      const insuranceCsvPath = path.join(testDataDir, 'insurance_depts.csv');
      fs.writeFileSync(insuranceCsvPath, `deptId,month,deductionType,deductionAmount,reasonCode,description,claimId
D001,2024-01,超限使用,5000,D001,药品超限使用,CLM001
D002,2024-01,超限使用,8000,D001,药品超限使用,CLM002
D001,2024-02,超限使用,4500,D001,药品超限使用,CLM003`);

      const materialsCsvPath = path.join(testDataDir, 'materials_depts.csv');
      fs.writeFileSync(materialsCsvPath, `deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost
D001,2024-01,50.5,30.2,0.35,0.21,144.3
D002,2024-01,65.8,25.6,0.42,0.16,156.7
D001,2024-02,48.5,28.2,0.33,0.19,146.8`);

      const loader = new CombinedDataLoader();
      await loader.loadAllData(perfCsvPath, insuranceCsvPath, materialsCsvPath);

      const deptIds = loader.getAllDeptIds();
      expect(deptIds).toContain('D001');
      expect(deptIds).toContain('D002');

      const months = loader.getAllMonths();
      expect(months).toContain('2024-01');
      expect(months).toContain('2024-02');
    });
  });

  describe('getSummary', () => {
    it('should return correct summary statistics', async () => {
      const perfCsvPath = path.join(testDataDir, 'perf_summary.csv');
      fs.writeFileSync(perfCsvPath, `deptId,deptName,month,revenue,expense,surplus,CMI,avgCostPerCase,actualBeds,bedUtilizationRate
D001,心内科,2024-01,150.5,120.3,30.2,1.25,8500,50,0.85
D002,神经内科,2024-01,200.8,180.5,20.3,1.35,9200,60,0.92`);

      const insuranceCsvPath = path.join(testDataDir, 'insurance_summary.csv');
      fs.writeFileSync(insuranceCsvPath, `deptId,month,deductionType,deductionAmount,reasonCode,description,claimId
D001,2024-01,超限使用,5000,D001,药品超限使用,CLM001
D002,2024-01,超限使用,8000,D001,药品超限使用,CLM002`);

      const materialsCsvPath = path.join(testDataDir, 'materials_summary.csv');
      fs.writeFileSync(materialsCsvPath, `deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost
D001,2024-01,50.5,30.2,0.35,0.21,144.3
D002,2024-01,65.8,25.6,0.42,0.16,156.7`);

      const loader = new CombinedDataLoader();
      await loader.loadAllData(perfCsvPath, insuranceCsvPath, materialsCsvPath);

      const summary = loader.getSummary();

      expect(summary.totalPerformanceRecords).toBe(2);
      expect(summary.totalInsuranceRecords).toBe(2);
      expect(summary.totalMaterialsRecords).toBe(2);
      expect(summary.deptCount).toBe(2);
      expect(summary.monthCount).toBe(1);
    });
  });

  describe('getPerformanceByDeptAndMonth', () => {
    it('should return correct performance data', async () => {
      const perfCsvPath = path.join(testDataDir, 'perf_lookup.csv');
      fs.writeFileSync(perfCsvPath, `deptId,deptName,month,revenue,expense,surplus,CMI,avgCostPerCase,actualBeds,bedUtilizationRate
D001,心内科,2024-01,150.5,120.3,30.2,1.25,8500,50,0.85
D002,神经内科,2024-01,200.8,180.5,20.3,1.35,9200,60,0.92`);

      const insuranceCsvPath = path.join(testDataDir, 'insurance_lookup.csv');
      fs.writeFileSync(insuranceCsvPath, `deptId,month,deductionType,deductionAmount,reasonCode,description,claimId
D001,2024-01,超限使用,5000,D001,药品超限使用,CLM001`);

      const materialsCsvPath = path.join(testDataDir, 'materials_lookup.csv');
      fs.writeFileSync(materialsCsvPath, `deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost
D001,2024-01,50.5,30.2,0.35,0.21,144.3`);

      const loader = new CombinedDataLoader();
      await loader.loadAllData(perfCsvPath, insuranceCsvPath, materialsCsvPath);

      const result = loader.getPerformanceByDeptAndMonth('D001', '2024-01');

      expect(result).not.toBeNull();
      expect(result?.deptId).toBe('D001');
      expect(result?.surplus).toBe(30.2);
    });

    it('should return null for non-existent combination', async () => {
      const perfCsvPath = path.join(testDataDir, 'perf_lookup_null.csv');
      fs.writeFileSync(perfCsvPath, `deptId,deptName,month,revenue,expense,surplus,CMI,avgCostPerCase,actualBeds,bedUtilizationRate
D001,心内科,2024-01,150.5,120.3,30.2,1.25,8500,50,0.85`);

      const insuranceCsvPath = path.join(testDataDir, 'insurance_lookup_null.csv');
      fs.writeFileSync(insuranceCsvPath, `deptId,month,deductionType,deductionAmount,reasonCode,description,claimId
D001,2024-01,超限使用,5000,D001,药品超限使用,CLM001`);

      const materialsCsvPath = path.join(testDataDir, 'materials_lookup_null.csv');
      fs.writeFileSync(materialsCsvPath, `deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost
D001,2024-01,50.5,30.2,0.35,0.21,144.3`);

      const loader = new CombinedDataLoader();
      await loader.loadAllData(perfCsvPath, insuranceCsvPath, materialsCsvPath);

      const result = loader.getPerformanceByDeptAndMonth('D999', '2024-01');
      expect(result).toBeNull();
    });
  });

  describe('getInsuranceByDeptAndMonth', () => {
    it('should return all insurance records for dept and month', async () => {
      const perfCsvPath = path.join(testDataDir, 'perf_insurance.csv');
      fs.writeFileSync(perfCsvPath, `deptId,deptName,month,revenue,expense,surplus,CMI,avgCostPerCase,actualBeds,bedUtilizationRate
D001,心内科,2024-01,150.5,120.3,30.2,1.25,8500,50,0.85`);

      const insuranceCsvPath = path.join(testDataDir, 'insurance_multi.csv');
      fs.writeFileSync(insuranceCsvPath, `deptId,month,deductionType,deductionAmount,reasonCode,description,claimId
D001,2024-01,超限使用,5000,D001,药品超限使用,CLM001
D001,2024-01,违规计费,3000,D002,过度检查,CLM002
D001,2024-02,超限使用,4500,D001,药品超限使用,CLM003`);

      const materialsCsvPath = path.join(testDataDir, 'materials_insurance.csv');
      fs.writeFileSync(materialsCsvPath, `deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost
D001,2024-01,50.5,30.2,0.35,0.21,144.3`);

      const loader = new CombinedDataLoader();
      await loader.loadAllData(perfCsvPath, insuranceCsvPath, materialsCsvPath);

      const result = loader.getInsuranceByDeptAndMonth('D001', '2024-01');

      expect(result).toHaveLength(2);
      expect(result[0].deductionAmount).toBe(5000);
      expect(result[1].deductionAmount).toBe(3000);
    });
  });

  describe('getMaterialsByDeptAndMonth', () => {
    it('should return correct materials data', async () => {
      const perfCsvPath = path.join(testDataDir, 'perf_materials.csv');
      fs.writeFileSync(perfCsvPath, `deptId,deptName,month,revenue,expense,surplus,CMI,avgCostPerCase,actualBeds,bedUtilizationRate
D001,心内科,2024-01,150.5,120.3,30.2,1.25,8500,50,0.85`);

      const insuranceCsvPath = path.join(testDataDir, 'insurance_materials.csv');
      fs.writeFileSync(insuranceCsvPath, `deptId,month,deductionType,deductionAmount,reasonCode,description,claimId
D001,2024-01,超限使用,5000,D001,药品超限使用,CLM001`);

      const materialsCsvPath = path.join(testDataDir, 'materials_single.csv');
      fs.writeFileSync(materialsCsvPath, `deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost
D001,2024-01,50.5,30.2,0.35,0.21,144.3`);

      const loader = new CombinedDataLoader();
      await loader.loadAllData(perfCsvPath, insuranceCsvPath, materialsCsvPath);

      const result = loader.getMaterialsByDeptAndMonth('D001', '2024-01');

      expect(result).not.toBeNull();
      expect(result?.drugRatio).toBe(0.35);
      expect(result?.materialRatio).toBe(0.21);
    });
  });
});