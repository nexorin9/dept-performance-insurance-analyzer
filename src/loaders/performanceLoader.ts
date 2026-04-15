/**
 * 绩效数据加载器
 * 支持 CSV、JSON、Excel 三种格式
 */

import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse';
import * as XLSX from 'xlsx';
import { DeptPerformanceData } from '../types';

// 文件格式枚举
export enum DataFormat {
  CSV = 'csv',
  JSON = 'json',
  EXCEL = 'excel',
  UNKNOWN = 'unknown',
}

/**
 * 根据文件扩展名判断数据格式
 */
export function detectFormat(filePath: string): DataFormat {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.csv':
      return DataFormat.CSV;
    case '.json':
      return DataFormat.JSON;
    case '.xlsx':
    case '.xls':
      return DataFormat.EXCEL;
    default:
      return DataFormat.UNKNOWN;
  }
}

/**
 * 解析CSV格式绩效数据
 */
export async function parseCSVPerformance(filePath: string): Promise<DeptPerformanceData[]> {
  return new Promise((resolve, reject) => {
    const results: DeptPerformanceData[] = [];

    fs.createReadStream(filePath)
      .pipe(parse({
        columns: true,
        skip_empty_lines: true,
        trim: true,
        cast: true,
      }))
      .on('data', (row: Record<string, unknown>) => {
        const record = mapRowToPerformanceData(row);
        if (record) {
          results.push(record);
        }
      })
      .on('end', () => {
        resolve(results);
      })
      .on('error', (err: Error) => {
        reject(err);
      });
  });
}

/**
 * 解析JSON格式绩效数据
 */
export function parseJSONPerformance(filePath: string): DeptPerformanceData[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(content);

  // 支持数组或单个对象的格式
  const dataArray = Array.isArray(data) ? data : [data];

  return dataArray
    .map((item) => mapRowToPerformanceData(item as Record<string, unknown>))
    .filter((item): item is DeptPerformanceData => item !== null);
}

/**
 * 解析Excel格式绩效数据
 */
export function parseExcelPerformance(filePath: string): DeptPerformanceData[] {
  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet);

  return jsonData
    .map((row) => mapRowToPerformanceData(row))
    .filter((item): item is DeptPerformanceData => item !== null);
}

/**
 * 将原始行数据映射为 DeptPerformanceData
 */
function mapRowToPerformanceData(row: Record<string, unknown>): DeptPerformanceData | null {
  try {
    // 支持多种字段命名方式（兼容不同数据源）
    const deptId = String(row['deptId'] || row['科室ID'] || row['科室编号'] || '');
    const deptName = String(row['deptName'] || row['科室名称'] || row['科室'] || '');
    const month = String(row['month'] || row['月份'] || row['统计月份'] || '');

    if (!deptId || !month) {
      return null;
    }

    return {
      deptId,
      deptName,
      month,
      revenue: Number(row['revenue'] || row['收入'] || row['revenue_wan'] || 0),
      expense: Number(row['expense'] || row['支出'] || row['expense_wan'] || 0),
      surplus: Number(row['surplus'] || row['结余'] || row['收支结余'] || 0),
      CMI: Number(row['CMI'] || row['cmi'] || row['病例组合指数'] || 0),
      avgCostPerCase: Number(row['avgCostPerCase'] || row['均次费用'] || row['avg_cost'] || 0),
      actualBeds: Number(row['actualBeds'] || row['actualBeds'] || row['实际床位'] || 0),
      bedUtilizationRate: Number(row['bedUtilizationRate'] || row['bedUtilizationRate'] || row['床位使用率'] || 0),
    };
  } catch {
    return null;
  }
}

/**
 * 加载绩效数据（主入口函数）
 * @param filePath 数据文件路径
 * @returns 绩效数据数组
 */
export async function loadPerformanceData(filePath: string): Promise<DeptPerformanceData[]> {
  const format = detectFormat(filePath);

  switch (format) {
    case DataFormat.CSV:
      return parseCSVPerformance(filePath);
    case DataFormat.JSON:
      return parseJSONPerformance(filePath);
    case DataFormat.EXCEL:
      return parseExcelPerformance(filePath);
    default:
      throw new Error(`Unsupported data format: ${format}. Supported formats: CSV, JSON, Excel (.xlsx, .xls)`);
  }
}

export default loadPerformanceData;