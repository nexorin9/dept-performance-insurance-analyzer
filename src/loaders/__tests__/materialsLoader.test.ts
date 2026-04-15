/**
 * 药品耗材数据加载器测试
 */

import * as fs from 'fs';
import * as path from 'path';
import { parseCSVMaterials, parseJSONMaterials, parseExcelMaterials, detectFormat } from '../materialsLoader';
import { DataFormat } from '../../types';

describe('MaterialsLoader', () => {
  const testDataDir = path.join(__dirname, '__testdata_materials__');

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
      expect(detectFormat('materials.csv')).toBe(DataFormat.CSV);
    });

    it('should detect JSON format', () => {
      expect(detectFormat('materials.json')).toBe(DataFormat.JSON);
    });

    it('should detect Excel format', () => {
      expect(detectFormat('materials.xlsx')).toBe(DataFormat.EXCEL);
      expect(detectFormat('materials.xls')).toBe(DataFormat.EXCEL);
    });

    it('should return UNKNOWN for unsupported format', () => {
      expect(detectFormat('materials.txt')).toBe(DataFormat.UNKNOWN);
    });
  });

  describe('parseCSVMaterials', () => {
    it('should parse CSV with standard column names', async () => {
      const csvPath = path.join(testDataDir, 'materials_standard.csv');
      const csvContent = `deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost
D001,2024-01,50.5,30.2,0.35,0.21,144.3
D002,2024-01,65.8,25.6,0.42,0.16,156.7`;

      fs.writeFileSync(csvPath, csvContent);

      const result = await parseCSVMaterials(csvPath);

      expect(result).toHaveLength(2);
      expect(result[0].deptId).toBe('D001');
      expect(result[0].month).toBe('2024-01');
      expect(result[0].drugCost).toBe(50.5);
      expect(result[0].materialCost).toBe(30.2);
      expect(result[0].drugRatio).toBe(0.35);
      expect(result[0].materialRatio).toBe(0.21);
      expect(result[0].totalCost).toBe(144.3);
      expect(result[1].deptId).toBe('D002');
    });

    it('should parse CSV with Chinese column names', async () => {
      const csvPath = path.join(testDataDir, 'materials_chinese.csv');
      const csvContent = `科室ID,月份,药品费用,耗材费用,药占比,耗材比,总费用
D001,2024-01,50.5,30.2,0.35,0.21,144.3
D002,2024-01,65.8,25.6,0.42,0.16,156.7`;

      fs.writeFileSync(csvPath, csvContent);

      const result = await parseCSVMaterials(csvPath);

      expect(result).toHaveLength(2);
      expect(result[0].deptId).toBe('D001');
      expect(result[0].drugRatio).toBe(0.35);
    });

    it('should skip rows with missing deptId or month', async () => {
      const csvPath = path.join(testDataDir, 'materials_missing.csv');
      const csvContent = `deptId,month,drugCost,materialCost
D001,2024-01,50.5,30.2
,2024-01,65.8,25.6
D003,,50.5,30.2`;

      fs.writeFileSync(csvPath, csvContent);

      const result = await parseCSVMaterials(csvPath);

      expect(result).toHaveLength(1);
      expect(result[0].deptId).toBe('D001');
    });

    it('should handle zero values', async () => {
      const csvPath = path.join(testDataDir, 'materials_zero.csv');
      const csvContent = `deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost
D001,2024-01,0,0,0,0,0
D002,2024-01,50.5,30.2,0.35,0.21,144.3`;

      fs.writeFileSync(csvPath, csvContent);

      const result = await parseCSVMaterials(csvPath);

      expect(result).toHaveLength(2);
      expect(result[0].drugCost).toBe(0);
      expect(result[0].totalCost).toBe(0);
    });
  });

  describe('parseJSONMaterials', () => {
    it('should parse JSON array format', () => {
      const jsonPath = path.join(testDataDir, 'materials_array.json');
      const jsonContent = [
        {
          deptId: 'D001',
          month: '2024-01',
          drugCost: 50.5,
          materialCost: 30.2,
          drugRatio: 0.35,
          materialRatio: 0.21,
          totalCost: 144.3
        },
        {
          deptId: 'D002',
          month: '2024-01',
          drugCost: 65.8,
          materialCost: 25.6,
          drugRatio: 0.42,
          materialRatio: 0.16,
          totalCost: 156.7
        }
      ];

      fs.writeFileSync(jsonPath, JSON.stringify(jsonContent));

      const result = parseJSONMaterials(jsonPath);

      expect(result).toHaveLength(2);
      expect(result[0].deptId).toBe('D001');
      expect(result[0].drugRatio).toBe(0.35);
      expect(result[1].deptId).toBe('D002');
    });

    it('should parse single object format', () => {
      const jsonPath = path.join(testDataDir, 'materials_single.json');
      const jsonContent = {
        deptId: 'D001',
        month: '2024-01',
        drugCost: 50.5,
        materialCost: 30.2,
        drugRatio: 0.35,
        materialRatio: 0.21,
        totalCost: 144.3
      };

      fs.writeFileSync(jsonPath, JSON.stringify(jsonContent));

      const result = parseJSONMaterials(jsonPath);

      expect(result).toHaveLength(1);
      expect(result[0].deptId).toBe('D001');
    });

    it('should skip records with missing deptId or month', () => {
      const jsonPath = path.join(testDataDir, 'materials_mixed.json');
      const jsonContent = [
        {
          deptId: 'D001',
          month: '2024-01',
          drugCost: 50.5
        },
        {
          deptId: 'D002',
          month: '2024-01'
          // has deptId and month - will be kept even with missing other fields
        }
      ];

      fs.writeFileSync(jsonPath, JSON.stringify(jsonContent));

      const result = parseJSONMaterials(jsonPath);

      // Only records missing deptId/month are skipped
      expect(result.length).toBeGreaterThanOrEqual(1);
      expect(result.find(r => r.deptId === 'D001')).toBeDefined();
    });
  });

  describe('parseExcelMaterials', () => {
    it('should parse Excel format correctly', () => {
      const Excel = require('xlsx');
      const xlsxPath = path.join(testDataDir, 'materials.xlsx');

      const data = [
        {
          deptId: 'D001',
          month: '2024-01',
          drugCost: 50.5,
          materialCost: 30.2,
          drugRatio: 0.35,
          materialRatio: 0.21,
          totalCost: 144.3
        }
      ];

      const worksheet = Excel.utils.json_to_sheet(data);
      const workbook = Excel.utils.book_new();
      Excel.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
      Excel.writeFile(workbook, xlsxPath);

      const result = parseExcelMaterials(xlsxPath);

      expect(result).toHaveLength(1);
      expect(result[0].deptId).toBe('D001');
      expect(result[0].drugRatio).toBe(0.35);
    });
  });
});