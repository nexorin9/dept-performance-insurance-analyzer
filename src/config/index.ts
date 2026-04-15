/**
 * 配置模块导出
 */

export {
  ThresholdConfig,
  RulesConfig,
  loadThresholdConfig,
  loadRulesConfig,
  reloadRulesConfig,
  getDefaultThresholds,
  getCachedConfig,
  isConfigLoaded,
} from './rulesConfig';

export { default as contradictionThresholds } from './contradictionThresholds.json';
