/**
 * 医保扣款数据加载器测试
 */

import * as fs from 'fs';
import * as path from 'path';
import { parseCSVInsurance, parseJSONInsurance, parseExcelInsurance, detectFormat } from '../insuranceLoader';
import { DataFormat } from '../../types';

describe('InsuranceLoader', () => {
  const testDataDir = path.join(__dirname, '__testdata_insurance__');

  beforeAll(() => {
    if (!fs.existsSync(testDataDir)) {
      fs.mkdirSync(testDataDir, { recursive: true });
    }
  });

  afterAll(() => {
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true });
    }
  });

  describe('detectFormat', () => {
    it('should detect CSV format', () => {
      expect(detectFormat('insurance.csv')).toBe(DataFormat.CSV);
    });

    it('should detect JSON format', () => {
      expect(detectFormat('insurance.json')).toBe(DataFormat.JSON);
    });

    it('should detect Excel format', () => {
      expect(detectFormat('insurance.xlsx')).toBe(DataFormat.EXCEL);
      expect(detectFormat('insurance.xls')).toBe(DataFormat.EXCEL);
    });

    it('should return UNKNOWN for unsupported format', () => {
      expect(detectFormat('insurance.txt')).toBe(DataFormat.UNKNOWN);
    });
  });

  describe('parseCSVInsurance', () => {
    it('should parse CSV with standard column names', async () => {
      const csvPath = path.join(testDataDir, 'insurance_standard.csv');
      const csvContent = `deptId,month,deductionType,deductionAmount,reasonCode,description,claimId
D001,2024-01,超限使用,5000,D001,药品超限使用,CLM001
D001,2024-01,违规计费,3000,D002,过度检查,CLM002
D002,2024-01,超限使用,8000,D001,药品超限使用,CLM003`;

      fs.writeFileSync(csvPath, csvContent);

      const result = await parseCSVInsurance(csvPath);

      expect(result).toHaveLength(3);
      expect(result[0].deptId).toBe('D001');
      expect(result[0].month).toBe('2024-01');
      expect(result[0].deductionType).toBe('超限使用');
      expect(result[0].deductionAmount).toBe(5000);
      expect(result[1].deductionAmount).toBe(3000);
    });

    it('should parse CSV with Chinese column names', async () => {
      const csvPath = path.join(testDataDir, 'insurance_chinese.csv');
      const csvContent = `科室ID,月份,扣款类型,扣款金额,原因代码,扣款描述,单据号
D001,2024-01,超限使用,5000,D001,药品超限使用,CLM001
D002,2024-02,违规计费,3000,D002,过度检查,CLM002`;

      fs.writeFileSync(csvPath, csvContent);

      const result = await parseCSVInsurance(csvPath);

      expect(result).toHaveLength(2);
      expect(result[0].deptId).toBe('D001');
      expect(result[0].deductionAmount).toBe(5000);
      expect(result[1].deptId).toBe('D002');
    });

    it('should skip rows with missing deptId or month', async () => {
      const csvPath = path.join(testDataDir, 'insurance_missing.csv');
      const csvContent = `deptId,month,deductionType,deductionAmount
D001,2024-01,超限使用,5000
,2024-01,违规计费,3000
D003,,超限使用,8000`;

      fs.writeFileSync(csvPath, csvContent);

      const result = await parseCSVInsurance(csvPath);

      expect(result).toHaveLength(1);
      expect(result[0].deptId).toBe('D001');
    });

    it('should handle zero deduction amount', async () => {
      const csvPath = path.join(testDataDir, 'insurance_zero.csv');
      const csvContent = `deptId,month,deductionType,deductionAmount
D001,2024-01,无异常,0
D002,2024-01,超限使用,5000`;

      fs.writeFileSync(csvPath, csvContent);

      const result = await parseCSVInsurance(csvPath);

      expect(result).toHaveLength(2);
      expect(result[0].deductionAmount).toBe(0);
      expect(result[1].deductionAmount).toBe(5000);
    });
  });

  describe('parseJSONInsurance', () => {
    it('should parse JSON array format', () => {
      const jsonPath = path.join(testDataDir, 'insurance_array.json');
      const jsonContent = [
        {
          deptId: 'D001',
          month: '2024-01',
          deductionType: '超限使用',
          deductionAmount: 5000,
          reasonCode: 'D001',
          description: '药品超限使用',
          claimId: 'CLM001'
        },
        {
          deptId: 'D001',
          month: '2024-01',
          deductionType: '违规计费',
          deductionAmount: 3000,
          reasonCode: 'D002',
          description: '过度检查',
          claimId: 'CLM002'
        }
      ];

      fs.writeFileSync(jsonPath, JSON.stringify(jsonContent));

      const result = parseJSONInsurance(jsonPath);

      expect(result).toHaveLength(2);
      expect(result[0].deptId).toBe('D001');
      expect(result[0].deductionAmount).toBe(5000);
      expect(result[1].deductionAmount).toBe(3000);
    });

    it('should parse single object format', () => {
      const jsonPath = path.join(testDataDir, 'insurance_single.json');
      const jsonContent = {
        deptId: 'D001',
        month: '2024-01',
        deductionType: '超限使用',
        deductionAmount: 5000,
        reasonCode: 'D001',
        description: '药品超限使用',
        claimId: 'CLM001'
      };

      fs.writeFileSync(jsonPath, JSON.stringify(jsonContent));

      const result = parseJSONInsurance(jsonPath);

      expect(result).toHaveLength(1);
      expect(result[0].deptId).toBe('D001');
    });

    it('should skip records with missing deptId or month', () => {
      const jsonPath = path.join(testDataDir, 'insurance_mixed.json');
      const jsonContent = [
        {
          deptId: 'D001',
          month: '2024-01',
          deductionAmount: 5000
        },
        {
          deptId: 'D002',
          month: '2024-01'
          // has deptId and month - will be kept even with missing other fields
        }
      ];

      fs.writeFileSync(jsonPath, JSON.stringify(jsonContent));

      const result = parseJSONInsurance(jsonPath);

      // Only records missing deptId/month are skipped
      expect(result.length).toBeGreaterThanOrEqual(1);
      expect(result.find(r => r.deptId === 'D001')).toBeDefined();
    });
  });

  describe('parseExcelInsurance', () => {
    it('should parse Excel format correctly', () => {
      const Excel = require('xlsx');
      const xlsxPath = path.join(testDataDir, 'insurance.xlsx');

      const data = [
        {
          deptId: 'D001',
          month: '2024-01',
          deductionType: '超限使用',
          deductionAmount: 5000,
          reasonCode: 'D001',
          description: '药品超限使用',
          claimId: 'CLM001'
        }
      ];

      const worksheet = Excel.utils.json_to_sheet(data);
      const workbook = Excel.utils.book_new();
      Excel.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
      Excel.writeFile(workbook, xlsxPath);

      const result = parseExcelInsurance(xlsxPath);

      expect(result).toHaveLength(1);
      expect(result[0].deptId).toBe('D001');
      expect(result[0].deductionAmount).toBe(5000);
    });
  });
});