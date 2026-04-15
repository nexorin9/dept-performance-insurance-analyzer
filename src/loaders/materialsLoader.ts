/**
 * 药品耗材数据加载器
 * 支持 CSV、JSON、Excel 三种格式
 */

import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse';
import * as XLSX from 'xlsx';
import { DrugAndMaterialUsage, DataFormat } from '../types';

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
 * 解析CSV格式药品耗材数据
 */
export async function parseCSVMaterials(filePath: string): Promise<DrugAndMaterialUsage[]> {
  return new Promise((resolve, reject) => {
    const results: DrugAndMaterialUsage[] = [];

    fs.createReadStream(filePath)
      .pipe(parse({
        columns: true,
        skip_empty_lines: true,
        trim: true,
        cast: true,
      }))
      .on('data', (row: Record<string, unknown>) => {
        const record = mapRowToMaterialsData(row);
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
 * 解析JSON格式药品耗材数据
 */
export function parseJSONMaterials(filePath: string): DrugAndMaterialUsage[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(content);

  // 支持数组或单个对象的格式
  const dataArray = Array.isArray(data) ? data : [data];

  return dataArray
    .map((item) => mapRowToMaterialsData(item as Record<string, unknown>))
    .filter((item): item is DrugAndMaterialUsage => item !== null);
}

/**
 * 解析Excel格式药品耗材数据
 */
export function parseExcelMaterials(filePath: string): DrugAndMaterialUsage[] {
  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet);

  return jsonData
    .map((row) => mapRowToMaterialsData(row))
    .filter((item): item is DrugAndMaterialUsage => item !== null);
}

/**
 * 将原始行数据映射为 DrugAndMaterialUsage
 */
function mapRowToMaterialsData(row: Record<string, unknown>): DrugAndMaterialUsage | null {
  try {
    // 支持多种字段命名方式（兼容不同数据源）
    const deptId = String(row['deptId'] || row['科室ID'] || row['科室编号'] || '');
    const month = String(row['month'] || row['月份'] || row['统计月份'] || '');

    if (!deptId || !month) {
      return null;
    }

    return {
      deptId,
      month,
      drugCost: Number(row['drugCost'] || row['药品费用'] || row['drug_cost'] || row['药品'] || 0),
      materialCost: Number(row['materialCost'] || row['耗材费用'] || row['material_cost'] || row['耗材'] || 0),
      drugRatio: Number(row['drugRatio'] || row['药占比'] || row['drug_ratio'] || 0),
      materialRatio: Number(row['materialRatio'] || row['耗材比'] || row['material_ratio'] || 0),
      totalCost: Number(row['totalCost'] || row['总费用'] || row['total_cost'] || 0),
    };
  } catch {
    return null;
  }
}

/**
 * 加载药品耗材数据（主入口函数）
 * @param filePath 数据文件路径
 * @returns 药品耗材数据数组
 */
export async function loadMaterialsData(filePath: string): Promise<DrugAndMaterialUsage[]> {
  const format = detectFormat(filePath);

  switch (format) {
    case DataFormat.CSV:
      return parseCSVMaterials(filePath);
    case DataFormat.JSON:
      return parseJSONMaterials(filePath);
    case DataFormat.EXCEL:
      return parseExcelMaterials(filePath);
    default:
      throw new Error(`Unsupported data format: ${format}. Supported formats: CSV, JSON, Excel (.xlsx, .xls)`);
  }
}

export default loadMaterialsData;