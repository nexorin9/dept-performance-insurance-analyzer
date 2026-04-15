/**
 * 医保扣款数据加载器
 * 支持 CSV、JSON、Excel 三种格式
 */

import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse';
import * as XLSX from 'xlsx';
import { MedicalInsuranceDeduction, DataFormat } from '../types';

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
 * 解析CSV格式医保扣款数据
 */
export async function parseCSVInsurance(filePath: string): Promise<MedicalInsuranceDeduction[]> {
  return new Promise((resolve, reject) => {
    const results: MedicalInsuranceDeduction[] = [];

    fs.createReadStream(filePath)
      .pipe(parse({
        columns: true,
        skip_empty_lines: true,
        trim: true,
        cast: true,
      }))
      .on('data', (row: Record<string, unknown>) => {
        const record = mapRowToInsuranceData(row);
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
 * 解析JSON格式医保扣款数据
 */
export function parseJSONInsurance(filePath: string): MedicalInsuranceDeduction[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(content);

  // 支持数组或单个对象的格式
  const dataArray = Array.isArray(data) ? data : [data];

  return dataArray
    .map((item) => mapRowToInsuranceData(item as Record<string, unknown>))
    .filter((item): item is MedicalInsuranceDeduction => item !== null);
}

/**
 * 解析Excel格式医保扣款数据
 */
export function parseExcelInsurance(filePath: string): MedicalInsuranceDeduction[] {
  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet);

  return jsonData
    .map((row) => mapRowToInsuranceData(row))
    .filter((item): item is MedicalInsuranceDeduction => item !== null);
}

/**
 * 将原始行数据映射为 MedicalInsuranceDeduction
 */
function mapRowToInsuranceData(row: Record<string, unknown>): MedicalInsuranceDeduction | null {
  try {
    // 支持多种字段命名方式（兼容不同数据源）
    const deptId = String(row['deptId'] || row['科室ID'] || row['科室编号'] || '');
    const month = String(row['month'] || row['月份'] || row['统计月份'] || '');
    const claimId = String(row['claimId'] || row['结算ID'] || row['claim_id'] || row['单据号'] || '');

    if (!deptId || !month) {
      return null;
    }

    return {
      deptId,
      month,
      deductionType: String(row['deductionType'] || row['扣款类型'] || row['deduction_type'] || row['类型'] || ''),
      deductionAmount: Number(row['deductionAmount'] || row['扣款金额'] || row['deduction_amount'] || row['扣款'] || 0),
      reasonCode: String(row['reasonCode'] || row['原因代码'] || row['reason_code'] || row['代码'] || ''),
      description: String(row['description'] || row['扣款描述'] || row['desc'] || row['说明'] || ''),
      claimId,
    };
  } catch {
    return null;
  }
}

/**
 * 加载医保扣款数据（主入口函数）
 * @param filePath 数据文件路径
 * @returns 医保扣款数据数组
 */
export async function loadInsuranceData(filePath: string): Promise<MedicalInsuranceDeduction[]> {
  const format = detectFormat(filePath);

  switch (format) {
    case DataFormat.CSV:
      return parseCSVInsurance(filePath);
    case DataFormat.JSON:
      return parseJSONInsurance(filePath);
    case DataFormat.EXCEL:
      return parseExcelInsurance(filePath);
    default:
      throw new Error(`Unsupported data format: ${format}. Supported formats: CSV, JSON, Excel (.xlsx, .xls)`);
  }
}

export default loadInsuranceData;