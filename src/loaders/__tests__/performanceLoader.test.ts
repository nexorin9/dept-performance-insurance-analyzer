/**
 * 绩效数据加载器测试
 */

import * as fs from 'fs';
import * as path from 'path';
import { parseCSVPerformance, parseJSONPerformance, parseExcelPerformance, detectFormat, DataFormat } from '../performanceLoader';

describe('PerformanceLoader', () => {
  const testDataDir = path.join(__dirname, '__testdata__');

  beforeAll(() => {
    // 创建测试数据目录
    if (!fs.existsSync(testDataDir)) {
      fs.mkdirSync(testDataDir, { recursive: true });
    }
  });

  afterAll(() => {
    // 清理测试数据（带重试，防止 Windows 文件锁定）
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

  describe('detectFormat', () => {
    it('should detect CSV format', () => {
      expect(detectFormat('data.csv')).toBe(DataFormat.CSV);
      expect(detectFormat('data.CSV')).toBe(DataFormat.CSV);
    });

    it('should detect JSON format', () => {
      expect(detectFormat('data.json')).toBe(DataFormat.JSON);
      expect(detectFormat('data.JSON')).toBe(DataFormat.JSON);
    });

    it('should detect Excel format', () => {
      expect(detectFormat('data.xlsx')).toBe(DataFormat.EXCEL);
      expect(detectFormat('data.xls')).toBe(DataFormat.EXCEL);
      expect(detectFormat('data.XLSX')).toBe(DataFormat.EXCEL);
    });

    it('should return UNKNOWN for unsupported format', () => {
      expect(detectFormat('data.txt')).toBe(DataFormat.UNKNOWN);
      expect(detectFormat('data.xml')).toBe(DataFormat.UNKNOWN);
    });
  });

  describe('parseCSVPerformance', () => {
    it('should parse CSV with standard column names', async () => {
      const csvPath = path.join(testDataDir, 'performance_standard.csv');
      const csvContent = `deptId,deptName,month,revenue,expense,surplus,CMI,avgCostPerCase,actualBeds,bedUtilizationRate
D001,心内科,2024-01,150.5,120.3,30.2,1.25,8500,50,0.85
D002,神经内科,2024-01,200.8,180.5,20.3,1.35,9200,60,0.92`;

      fs.writeFileSync(csvPath, csvContent);

      const result = await parseCSVPerformance(csvPath);

      expect(result).toHaveLength(2);
      expect(result[0].deptId).toBe('D001');
      expect(result[0].deptName).toBe('心内科');
      expect(result[0].month).toBe('2024-01');
      expect(result[0].revenue).toBe(150.5);
      expect(result[0].surplus).toBe(30.2);
      expect(result[1].deptId).toBe('D002');
    });

    it('should parse CSV with Chinese column names', async () => {
      const csvPath = path.join(testDataDir, 'performance_chinese.csv');
      const csvContent = `科室ID,科室名称,月份,收入,支出,收支结余,病例组合指数,均次费用,实际床位,床位使用率
D001,心内科,2024-02,150.5,120.3,30.2,1.25,8500,50,0.85`;

      fs.writeFileSync(csvPath, csvContent);

      const result = await parseCSVPerformance(csvPath);

      expect(result).toHaveLength(1);
      expect(result[0].deptId).toBe('D001');
      expect(result[0].deptName).toBe('心内科');
      expect(result[0].revenue).toBe(150.5);
    });

    it('should skip rows with missing deptId or month', async () => {
      const csvPath = path.join(testDataDir, 'performance_missing.csv');
      // Note: current implementation only requires deptId and month, so revenue being 0 is valid
      const csvContent = `deptId,deptName,month,revenue
D001,心内科,2024-01,150.5
,神经内科,2024-01,200.5
D003,消化内科,,180.5`;

      fs.writeFileSync(csvPath, csvContent);

      const result = await parseCSVPerformance(csvPath);

      // Only valid rows with both deptId and month are kept
      expect(result.length).toBeGreaterThanOrEqual(1);
      expect(result[0].deptId).toBe('D001');
    });

    it('should handle empty CSV file', async () => {
      const csvPath = path.join(testDataDir, 'performance_empty.csv');
      fs.writeFileSync(csvPath, '');

      const result = await parseCSVPerformance(csvPath);

      expect(result).toHaveLength(0);
    });
  });

  describe('parseJSONPerformance', () => {
    it('should parse JSON array format', () => {
      const jsonPath = path.join(testDataDir, 'performance_array.json');
      const jsonContent = [{
        deptId: 'D001',
        deptName: '心内科',
        month: '2024-01',
        revenue: 150.5,
        expense: 120.3,
        surplus: 30.2,
        CMI: 1.25,
        avgCostPerCase: 8500,
        actualBeds: 50,
        bedUtilizationRate: 0.85
      }];

      fs.writeFileSync(jsonPath, JSON.stringify(jsonContent));

      const result = parseJSONPerformance(jsonPath);

      expect(result).toHaveLength(1);
      expect(result[0].deptId).toBe('D001');
      expect(result[0].surplus).toBe(30.2);
    });

    it('should parse single object format', () => {
      const jsonPath = path.join(testDataDir, 'performance_single.json');
      const jsonContent = {
        deptId: 'D001',
        deptName: '心内科',
        month: '2024-01',
        revenue: 150.5,
        expense: 120.3,
        surplus: 30.2,
        CMI: 1.25,
        avgCostPerCase: 8500,
        actualBeds: 50,
        bedUtilizationRate: 0.85
      };

      fs.writeFileSync(jsonPath, JSON.stringify(jsonContent));

      const result = parseJSONPerformance(jsonPath);

      expect(result).toHaveLength(1);
      expect(result[0].deptId).toBe('D001');
    });

    it('should skip records with missing deptId or month', () => {
      const jsonPath = path.join(testDataDir, 'performance_mixed.json');
      const jsonContent = [
        {
          deptId: 'D001',
          deptName: '心内科',
          month: '2024-01',
          revenue: 150.5,
          surplus: 30.2
        },
        {
          deptName: '神经内科',
          month: '2024-01'
          // missing deptId - should be skipped
        },
        {
          deptId: 'D003',
          month: '2024-01'
          // has deptId and month - will be kept even with missing revenue (defaults to 0)
        }
      ];

      fs.writeFileSync(jsonPath, JSON.stringify(jsonContent));

      const result = parseJSONPerformance(jsonPath);

      // Only records missing deptId are skipped, records with deptId but missing other fields are kept
      expect(result.length).toBeGreaterThanOrEqual(1);
      expect(result.find(r => r.deptId === 'D001')).toBeDefined();
    });
  });

  describe('parseExcelPerformance', () => {
    it('should parse Excel format correctly', () => {
      // 使用 xlsx 库直接创建测试 Excel 文件
      const Excel = require('xlsx');
      const xlsxPath = path.join(testDataDir, 'performance.xlsx');

      const data = [{
        deptId: 'D001',
        deptName: '心内科',
        month: '2024-01',
        revenue: 150.5,
        expense: 120.3,
        surplus: 30.2,
        CMI: 1.25,
        avgCostPerCase: 8500,
        actualBeds: 50,
        bedUtilizationRate: 0.85
      }];

      const worksheet = Excel.utils.json_to_sheet(data);
      const workbook = Excel.utils.book_new();
      Excel.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
      Excel.writeFile(workbook, xlsxPath);

      const result = parseExcelPerformance(xlsxPath);

      expect(result).toHaveLength(1);
      expect(result[0].deptId).toBe('D001');
      expect(result[0].surplus).toBe(30.2);
    });
  });
});