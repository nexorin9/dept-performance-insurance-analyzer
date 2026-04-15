/**
 * 规则配置加载器
 * 科室绩效-医保联合异常检测系统
 *
 * 负责加载、验证和动态重载矛盾检测阈值配置
 */

import * as fs from 'fs';
import * as path from 'path';

export interface ThresholdConfig {
  surplusPositiveThreshold: number;        // 结余为正（万元）
  deductionHighThreshold: number;          // 大额扣款阈值（元）
  drugRatioThreshold: number;             // 药占比超标阈值（0-1）
  materialRatioNormalThreshold: number;   // 耗材比正常上限（0-1）
  cmiChangeThreshold: number;             // CMI变化阈值（0-1）
  bedUtilHighThreshold: number;           // 床位使用率高阈值（0-1）
  revenueLowThreshold: number;             // 收入低阈值（万元）
  expenseSpikeThreshold: number;          // 支出异常波动阈值（0-1）
}

export interface RulesConfig {
  thresholds: ThresholdConfig;
  version: string;
  lastModified: string;
}

const REQUIRED_THRESHOLD_KEYS: (keyof ThresholdConfig)[] = [
  'surplusPositiveThreshold',
  'deductionHighThreshold',
  'drugRatioThreshold',
  'materialRatioNormalThreshold',
  'cmiChangeThreshold',
  'bedUtilHighThreshold',
  'revenueLowThreshold',
  'expenseSpikeThreshold',
];

let cachedConfig: RulesConfig | null = null;

/**
 * 验证阈值配置完整性
 */
function validateThresholds(thresholds: Partial<ThresholdConfig>): thresholds is ThresholdConfig {
  for (const key of REQUIRED_THRESHOLD_KEYS) {
    if (!(key in thresholds) || typeof thresholds[key] !== 'number') {
      console.error(`Missing or invalid threshold: ${key}`);
      return false;
    }
  }
  return true;
}

/**
 * 加载阈值配置文件
 */
export function loadThresholdConfig(configPath?: string): ThresholdConfig {
  const defaultPath = path.resolve(__dirname, 'contradictionThresholds.json');
  const filePath = configPath || defaultPath;

  try {
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    const rawConfig = JSON.parse(fileContent);

    // 提取阈值配置（排除 _description 等元数据字段）
    const thresholds: Partial<ThresholdConfig> = {};
    for (const key of REQUIRED_THRESHOLD_KEYS) {
      if (key in rawConfig) {
        thresholds[key] = rawConfig[key];
      }
    }

    if (!validateThresholds(thresholds)) {
      throw new Error('Threshold configuration validation failed');
    }

    console.log(`[Config] Loaded threshold config from: ${filePath}`);
    return thresholds as ThresholdConfig;
  } catch (error) {
    if (error instanceof Error) {
      console.error(`[Config] Failed to load threshold config: ${error.message}`);
    }
    // 返回默认配置作为降级方案
    return getDefaultThresholds();
  }
}

/**
 * 获取默认阈值配置
 */
export function getDefaultThresholds(): ThresholdConfig {
  return {
    surplusPositiveThreshold: 0,
    deductionHighThreshold: 5000,
    drugRatioThreshold: 0.3,
    materialRatioNormalThreshold: 0.15,
    cmiChangeThreshold: 0.05,
    bedUtilHighThreshold: 0.85,
    revenueLowThreshold: 50,
    expenseSpikeThreshold: 0.3,
  };
}

/**
 * 加载完整规则配置（带缓存）
 */
export function loadRulesConfig(configPath?: string): RulesConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  const thresholds = loadThresholdConfig(configPath);
  cachedConfig = {
    thresholds,
    version: '1.0.0',
    lastModified: new Date().toISOString(),
  };

  return cachedConfig;
}

/**
 * 动态重载配置（运行时更新）
 */
export function reloadRulesConfig(configPath?: string): RulesConfig {
  cachedConfig = null;
  return loadRulesConfig(configPath);
}

/**
 * 获取当前缓存的配置
 */
export function getCachedConfig(): RulesConfig | null {
  return cachedConfig;
}

/**
 * 检查配置是否已加载
 */
export function isConfigLoaded(): boolean {
  return cachedConfig !== null;
}

export default {
  loadThresholdConfig,
  loadRulesConfig,
  reloadRulesConfig,
  getDefaultThresholds,
  getCachedConfig,
  isConfigLoaded,
};