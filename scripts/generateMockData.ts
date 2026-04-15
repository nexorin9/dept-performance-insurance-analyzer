/**
 * 模拟数据生成脚本
 * 生成符合真实分布的测试数据，包含可检测的矛盾模式和统计异常
 */

import * as fs from 'fs';
import * as path from 'path';

/** 科室信息 */
interface DeptInfo {
  deptId: string;
  deptName: string;
  type: 'normal' | 'anomaly_deduction' | 'anomaly_drug';
}

/** 科室配置 */
const DEPARTMENTS: DeptInfo[] = [
  { deptId: 'D001', deptName: '心内科', type: 'normal' },
  { deptId: 'D002', deptName: '神经内科', type: 'anomaly_deduction' },
  { deptId: 'D003', deptName: '骨科', type: 'anomaly_drug' },
];

/** 月份范围：2025年1月-12月 */
const MONTHS: string[] = [];
for (let i = 1; i <= 12; i++) {
  MONTHS.push(`2025-${i.toString().padStart(2, '0')}`);
}

/**
 * 生成指定范围内的随机数
 */
function randomInRange(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

/**
 * 生成随机整数
 */
function randomInt(min: number, max: number): number {
  return Math.floor(randomInRange(min, max + 1));
}

/**
 * 格式化数字为字符串（保留2位小数）
 */
function formatNumber(num: number): string {
  return num.toFixed(2);
}

/**
 * 生成绩效数据
 */
function generateMockPerformanceData(): string {
  const header = 'deptId,deptName,month,revenue,expense,surplus,CMI,avgCostPerCase,actualBeds,bedUtilizationRate';
  const rows: string[] = [header];

  for (const dept of DEPARTMENTS) {
    // 基础值（用于生成连贯的数据）
    let baseRevenue = randomInRange(800, 1200);
    let baseCMI = randomInRange(0.9, 1.2);

    for (const month of MONTHS) {
      let revenue, expense, surplus, CMI, avgCostPerCase, actualBeds, bedUtilizationRate;

      if (dept.type === 'normal') {
        // 正常科室：数据符合正常范围
        revenue = baseRevenue * randomInRange(0.95, 1.05);
        expense = revenue * randomInRange(0.75, 0.85);
        surplus = revenue - expense;
        CMI = baseCMI * randomInRange(0.98, 1.02);
        avgCostPerCase = randomInRange(8500, 11000);
        actualBeds = randomInt(45, 55);
        bedUtilizationRate = randomInRange(0.85, 0.95);
      } else if (dept.type === 'anomaly_deduction') {
        // 异常科室1：绩效看起来不错（有结余），但医保扣款高
        // 前半年正常，后半年开始出现矛盾
        const monthNum = parseInt(month.split('-')[1]);
        if (monthNum <= 6) {
          revenue = baseRevenue * randomInRange(0.95, 1.05);
          expense = revenue * randomInRange(0.75, 0.85);
          surplus = revenue - expense;
          CMI = baseCMI * randomInRange(0.98, 1.02);
        } else {
          // 后半年：绩效"变好"（CMI提升），但实际有问题
          revenue = baseRevenue * 1.15 * randomInRange(0.98, 1.02); // 收入增加
          expense = revenue * randomInRange(0.70, 0.78); // 支出比例降低，看起来结余更多
          surplus = revenue - expense; // 结余为正，看起来好
          CMI = baseCMI * 1.2 * randomInRange(0.98, 1.02); // CMI明显上升
        }
        avgCostPerCase = randomInRange(9500, 13000);
        actualBeds = randomInt(50, 60);
        bedUtilizationRate = randomInRange(0.88, 0.98);
      } else {
        // 异常科室2：药占比异常高
        revenue = baseRevenue * randomInRange(0.90, 1.10);
        expense = revenue * randomInRange(0.80, 0.90);
        surplus = revenue - expense;
        CMI = baseCMI * randomInRange(0.95, 1.05);
        avgCostPerCase = randomInRange(10000, 14000); // 均次费用较高
        actualBeds = randomInt(40, 50);
        bedUtilizationRate = randomInRange(0.80, 0.92);
      }

      rows.push([
        dept.deptId,
        dept.deptName,
        month,
        formatNumber(revenue),
        formatNumber(expense),
        formatNumber(surplus),
        formatNumber(CMI),
        formatNumber(avgCostPerCase),
        actualBeds.toString(),
        formatNumber(bedUtilizationRate),
      ].join(','));

      // 更新基础值，使数据有连贯性
      baseRevenue = revenue * randomInRange(0.98, 1.02);
      baseCMI = CMI * randomInRange(0.99, 1.01);
    }
  }

  return rows.join('\n');
}

/**
 * 生成医保扣款数据
 */
function generateMockInsuranceData(): string {
  const header = 'deptId,month,deductionType,deductionAmount,reasonCode,description,claimId';
  const rows: string[] = [header];

  // 扣款类型映射
  const deductionTypes = [
    { type: '超标准收费', code: 'D001' },
    { type: '分解收费', code: 'D002' },
    { type: '过度检查', code: 'D003' },
    { type: '药品违规', code: 'D004' },
    { type: '耗材违规', code: 'D005' },
    { type: '适应症不符', code: 'D006' },
  ];

  let claimIdCounter = 10000;

  for (const dept of DEPARTMENTS) {
    const monthNumList = MONTHS.map(m => parseInt(m.split('-')[1]));

    for (const month of MONTHS) {
      const monthNum = parseInt(month.split('-')[1]);

      if (dept.type === 'normal') {
        // 正常科室：偶有小额扣款
        const numDeductions = randomInt(0, 2);
        for (let i = 0; i < numDeductions; i++) {
          const dt = deductionTypes[randomInt(0, deductionTypes.length - 1)];
          rows.push([
            dept.deptId,
            month,
            dt.type,
            randomInt(100, 800).toString(),
            dt.code,
            `${dt.type}，金额较小`,
            `CLM${claimIdCounter++}`,
          ].join(','));
        }
      } else if (dept.type === 'anomaly_deduction') {
        // 异常科室1：后半年开始频繁大额扣款（触发矛盾：绩效好但扣款多）
        const numDeductions = monthNum <= 6 ? randomInt(1, 3) : randomInt(4, 8);
        for (let i = 0; i < numDeductions; i++) {
          const dt = deductionTypes[randomInt(0, deductionTypes.length - 1)];
          const amount = monthNum <= 6
            ? randomInt(500, 2000)
            : randomInt(3000, 12000); // 大额扣款
          rows.push([
            dept.deptId,
            month,
            dt.type,
            amount.toString(),
            dt.code,
            `${dt.type}，涉及高额扣款`,
            `CLM${claimIdCounter++}`,
          ].join(','));
        }
      } else {
        // 异常科室2：药品和耗材相关扣款较多
        const numDeductions = randomInt(2, 5);
        for (let i = 0; i < numDeductions; i++) {
          const dt = deductionTypes[randomInt(2, 5)]; // 偏向药品/耗材
          rows.push([
            dept.deptId,
            month,
            dt.type,
            randomInt(800, 3500).toString(),
            dt.code,
            `${dt.type}`,
            `CLM${claimIdCounter++}`,
          ].join(','));
        }
      }
    }
  }

  return rows.join('\n');
}

/**
 * 生成药品耗材数据
 */
function generateMockMaterialsData(): string {
  const header = 'deptId,month,drugCost,materialCost,drugRatio,materialRatio,totalCost';
  const rows: string[] = [header];

  for (const dept of DEPARTMENTS) {
    let baseTotalCost = randomInRange(400, 600);

    for (const month of MONTHS) {
      let drugCost, materialCost, drugRatio, materialRatio, totalCost;

      if (dept.type === 'normal') {
        // 正常科室：药占比和耗材比正常
        totalCost = baseTotalCost * randomInRange(0.95, 1.05);
        drugRatio = randomInRange(0.22, 0.28); // 正常药占比 22-28%
        materialRatio = randomInRange(0.12, 0.18); // 正常耗材比 12-18%
        drugCost = totalCost * drugRatio;
        materialCost = totalCost * materialRatio;
      } else if (dept.type === 'anomaly_deduction') {
        // 异常科室1：后半年药占比和耗材比异常
        const monthNum = parseInt(month.split('-')[1]);
        totalCost = baseTotalCost * randomInRange(0.95, 1.05);
        if (monthNum <= 6) {
          drugRatio = randomInRange(0.23, 0.29);
          materialRatio = randomInRange(0.13, 0.19);
        } else {
          // 数据被操纵，药占比和耗材比反而"降低"（虚假数据）
          drugRatio = randomInRange(0.18, 0.24);
          materialRatio = randomInRange(0.10, 0.15);
        }
        drugCost = totalCost * drugRatio;
        materialCost = totalCost * materialRatio;
      } else {
        // 异常科室2：药占比超标
        totalCost = baseTotalCost * randomInRange(1.0, 1.15);
        drugRatio = randomInRange(0.32, 0.42); // 药占比超标 32-42%
        materialRatio = randomInRange(0.10, 0.15); // 耗材比偏低
        drugCost = totalCost * drugRatio;
        materialCost = totalCost * materialRatio;
      }

      rows.push([
        dept.deptId,
        month,
        formatNumber(drugCost),
        formatNumber(materialCost),
        formatNumber(drugRatio),
        formatNumber(materialRatio),
        formatNumber(totalCost),
      ].join(','));

      baseTotalCost = totalCost * randomInRange(0.98, 1.02);
    }
  }

  return rows.join('\n');
}

/**
 * 确保目录存在
 */
function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

/**
 * 主函数
 */
async function main(): Promise<void> {
  const projectRoot = path.resolve(__dirname, '..');
  const dataDir = path.join(projectRoot, 'data');

  // 创建子目录
  ensureDir(path.join(dataDir, 'performance'));
  ensureDir(path.join(dataDir, 'insurance'));
  ensureDir(path.join(dataDir, 'materials'));

  console.log('正在生成模拟数据...');
  console.log('='.repeat(50));

  // 生成绩效数据
  const perfData = generateMockPerformanceData();
  const perfFile = path.join(dataDir, 'performance', 'performance_data.csv');
  fs.writeFileSync(perfFile, perfData, 'utf-8');
  console.log(`✓ 绩效数据已生成: ${perfFile}`);
  console.log(`  - 科室数量: ${DEPARTMENTS.length}`);
  console.log(`  - 月份范围: ${MONTHS[0]} ~ ${MONTHS[MONTHS.length - 1]}`);

  // 生成医保扣款数据
  const insData = generateMockInsuranceData();
  const insFile = path.join(dataDir, 'insurance', 'insurance_deduction_data.csv');
  fs.writeFileSync(insFile, insData, 'utf-8');
  console.log(`✓ 医保扣款数据已生成: ${insFile}`);

  // 生成药品耗材数据
  const matData = generateMockMaterialsData();
  const matFile = path.join(dataDir, 'materials', 'materials_usage_data.csv');
  fs.writeFileSync(matFile, matData, 'utf-8');
  console.log(`✓ 药品耗材数据已生成: ${matFile}`);

  console.log('='.repeat(50));
  console.log('模拟数据生成完成！');
  console.log('');
  console.log('预期可检测的矛盾模式：');
  console.log('1. D002(神经内科)：绩效达标但医保大额扣款（后半年）');
  console.log('2. D003(骨科)：药占比超标但耗材比正常');
  console.log('3. D002(神经内科)：CMI上升但医保扣款反而增加');
  console.log('');
  console.log('数据目录结构：');
  console.log('data/');
  console.log('├── performance/');
  console.log('│   └── performance_data.csv');
  console.log('├── insurance/');
  console.log('│   └── insurance_deduction_data.csv');
  console.log('└── materials/');
  console.log('    └── materials_usage_data.csv');
}

main().catch(console.error);
