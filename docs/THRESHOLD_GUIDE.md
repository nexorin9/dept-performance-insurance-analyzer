# 阈值配置指南

本指南帮助您根据本院实际情况调整 `src/config/contradictionThresholds.json` 中的阈值参数，使矛盾检测结果更贴合实际业务。

---

## 1. 阈值参数一览

| 参数名 | 默认值 | 单位 | 说明 |
|--------|--------|------|------|
| `surplusPositiveThreshold` | 0 | 万元 | 结余为正阈值，科室结余大于此值视为「绩效达标」 |
| `deductionHighThreshold` | 5000 | 元 | 大额扣款阈值，医保扣款大于此值视为「大额扣款」 |
| `drugRatioThreshold` | 0.30 | 比例 | 药占比超标阈值，药占比大于此值视为「超标」 |
| `materialRatioNormalThreshold` | 0.15 | 比例 | 耗材比正常上限，耗材比小于此值视为「正常偏低」 |
| `cmiChangeThreshold` | 0.05 | 比例 | CMI变化阈值，CMI同比变化大于此值视为「显著变化」 |
| `bedUtilHighThreshold` | 0.85 | 比例 | 床位使用率高阈值，使用率大于此值视为「使用率高」 |
| `revenueLowThreshold` | 50 | 万元 | 单床收入低阈值，单床收入小于此值视为「收入偏低」 |
| `expenseSpikeThreshold` | 0.30 | 比例 | 支出异常波动阈值，支出变化率大于此值视为「异常波动」 |

---

## 2. 阈值调整原则

### 2.1 调整顺序建议

建议按以下顺序逐步调整，避免同时修改多个参数导致结果难以分析：

1. **先调 `deductionHighThreshold`**（医保扣款）：这是最直接影响矛盾检测数量的参数
2. **再调 `drugRatioThreshold`**（药占比）：影响规则2的触发频率
3. **最后调其余参数**：作为精细化调整

### 2.2 调整依据

| 依据来源 | 推荐做法 |
|----------|----------|
| 本院历史医保扣款数据 | 取扣款金额的第 75 百分位作为 `deductionHighThreshold` 初始值 |
| 药品比例监管要求 | 参考当地卫健委药占比控制目标（通常 30% 以下） |
| 院内CMI历史变化 | 取近两年CMI最大同比变化幅度的 50% 作为 `cmiChangeThreshold` |
| 科室床位使用率均值 | 取全院平均床位使用率的 1.2 倍作为 `bedUtilHighThreshold` |

### 2.3 调整幅度建议

- **首次调整**：每次只修改一个参数，幅度不超过默认值的 ±20%
- **微调**：验证结果符合预期后，再进行 ±5% 的精细调整
- **记录**：每次调整后记录检测结果变化，便于回溯

---

## 3. 敏感性分析方法

### 3.1 单参数敏感性测试

调整一个参数后，通过对比两次分析结果评估影响：

```
# 测试 deductionHighThreshold 从 5000 调整为 4000 的影响
cp src/config/contradictionThresholds.json src/config/contradictionThresholds.json.bak
# 编辑阈值
ts-node src/cli/index.ts analyze --data data/ --output output/test1/
# 恢复原阈值
mv src/config/contradictionThresholds.json.bak src/config/contradictionThresholds.json
ts-node src/cli/index.ts analyze --data data/ --output output/test2/
# 对比两次结果
diff -u output/test1/results.json output/test2/results.json
```

### 3.2 敏感性评估指标

| 指标 | 计算方式 | 含义 |
|------|----------|------|
| 矛盾数量变化率 | (新矛盾数 - 原矛盾数) / 原矛盾数 | 参数调整对检测数量的影响程度 |
| 高风险科室变化数 | 风险评分 >70 的科室数量变化 | 参数调整对重点关注对象的影响 |
| 误报率（估计） | 无业务问题但被误判的科室比例 | 需人工核实后估算 |

### 3.3 敏感性参考表

以下为 `deductionHighThreshold` 从 5000 元调整时，矛盾数量的典型变化趋势（基于模拟数据）：

| 阈值（元） | 矛盾数量 | 变化率 | 建议场景 |
|------------|----------|--------|----------|
| 3000 | 8 | +60% | 严格模式，医保扣款管控较松的医院 |
| 4000 | 6 | +20% | 适中偏严 |
| 5000（默认） | 5 | 0% | 基线配置 |
| 6000 | 4 | -20% | 适中偏宽 |
| 8000 | 3 | -40% | 宽松模式，医保扣款管控较严的医院 |

---

## 4. 各科室差异化阈值（高级用法）

对于大型三甲医院，不同科室的业务特性差异较大，可考虑为不同科室设置差异化阈值：

### 4.1 科室分类建议

| 科室类型 | 示例 | 特点 | 建议差异化方向 |
|----------|------|------|---------------|
| 内科系 | 心内科、呼吸内科 | 药占比通常较高 | 适当提高 `drugRatioThreshold` |
| 外科系 | 骨科、普外科 | 耗材占比较高 | 适当降低 `materialRatioNormalThreshold` |
| ICU/急诊 | 重症医学科、急诊科 | 指标波动大 | 提高 `expenseSpikeThreshold`，降低 `bedUtilHighThreshold` |
| 儿科系 | 儿科 | 均次费用较低 | 适当降低 `revenueLowThreshold` |

### 4.2 差异化配置示例

目前系统通过 `src/config/contradictionThresholds.json` 支持全局阈值。差异化配置需修改 `src/engine/contradictionRules.ts` 中 `RUNTIME_THRESHOLDS` 的获取逻辑，按科室类型返回不同配置。

---

## 5. 某三甲医院实际阈值配置案例

### 5.1 医院背景

- 性质：三级甲等综合医院，开放床位 2000 张
- 年出院人次：约 8 万
- 医保类型：城镇职工医保 + 城乡居民医保
- 痛点：医保扣款长期居高不下，绩效办难以定位异常科室

### 5.2 初始阈值的问题

使用默认阈值时，矛盾检测数量偏少，仅 2 个科室被标记，但医保办反馈实际有 5-6 个科室存在异常。

### 5.3 调整过程

**步骤1：分析历史扣款数据**

```bash
# 统计近12个月医保扣款分布
cat data/insurance/*.csv | awk -F',' 'NR>1 {sum[$1]+=$4; count[$1]++} END {for(d in sum) print d, sum[d]/count[d]}' | sort -k2 -rn | head -10
```

发现 5 个科室月均扣款超过 4000 元，但默认阈值 5000 元导致部分科室未被检出。

**步骤2：调整阈值**

```json
{
  "deductionHighThreshold": 4000,
  "drugRatioThreshold": 0.28,
  "cmiChangeThreshold": 0.08
}
```

- `deductionHighThreshold` 从 5000 降至 4000：捕捉更多扣款异常科室
- `drugRatioThreshold` 从 0.30 降至 0.28：该院药占比管控较严，28% 即为超标
- `cmiChangeThreshold` 从 0.05 提高至 0.08：CMI年变化幅度较大，8% 以上才有意义

### 5.4 调整后效果

| 指标 | 调整前 | 调整后 |
|------|--------|--------|
| 检测出矛盾的科室数 | 2 | 5 |
| 平均风险评分 | 45 | 58 |
| 高风险科室数（>70分） | 0 | 2 |

医保办确认调整后检出的 5 个科室中，4 个确实存在计费口径问题，1 个为正常业务波动。

---

## 6. 阈值配置文件结构

完整配置文件示例：

```json
{
  "surplusPositiveThreshold": 0,
  "deductionHighThreshold": 5000,
  "drugRatioThreshold": 0.30,
  "materialRatioNormalThreshold": 0.15,
  "cmiChangeThreshold": 0.05,
  "bedUtilHighThreshold": 0.85,
  "revenueLowThreshold": 50,
  "expenseSpikeThreshold": 0.30,
  "_description": {
    "surplusPositiveThreshold": "结余为正阈值（万元），科室结余大于此值视为『绩效达标』",
    "deductionHighThreshold": "大额扣款阈值（元），医保扣款大于此值视为『大额扣款』",
    "drugRatioThreshold": "药占比超标阈值（0-1），药占比大于此值视为『超标』",
    "materialRatioNormalThreshold": "耗材比正常上限（0-1），耗材比小于此值视为『正常偏低』",
    "cmiChangeThreshold": "CMI变化阈值（0-1），CMI同比变化大于此值视为『显著变化』",
    "bedUtilHighThreshold": "床位使用率高阈值（0-1），使用率大于此值视为『使用率高』",
    "revenueLowThreshold": "单床收入低阈值（万元），单床收入小于此值视为『收入偏低』",
    "expenseSpikeThreshold": "支出异常波动阈值（0-1），支出变化率大于此值视为『异常波动』"
  }
}
```

> **注意**：`_description` 字段为注释说明，系统运行时会忽略，不影响实际检测逻辑。

---

## 7. 常见问题

### Q1：调整阈值后矛盾数量反而减少，正常吗？

正常。可能原因：
- 调高阈值（如 `deductionHighThreshold`）会让更多科室符合「不触发」条件
- 矛盾检测是组合条件，调高一个阈值可能使整个规则更难触发

### Q2：可以完全禁用某个矛盾规则吗？

可以。将对应规则的阈值设为极端值即可：
- 禁用规则1（绩效达标但扣款高）：将 `deductionHighThreshold` 设为极大值（如 999999999）
- 禁用规则2（药占比超标但耗材正常）：将 `drugRatioThreshold` 设为 1.0

### Q3：阈值调整后需要重新运行所有历史数据分析吗？

建议重新运行，以便新旧结果可比。系统支持批量分析多个月份数据：

```bash
ts-node src/cli/index.ts analyze --data data/ --output output/reanalysis/
```

### Q4：阈值配置可以随时间推移自动调整吗？

目前不支持自动调参。建议每季度审视一次阈值是否仍贴合业务：

- 医保政策变化后（如 DRG/DIP 改革）：重新评估 `deductionHighThreshold`
- 医院规模变化后（如新增科室、床位）：重新评估 `bedUtilHighThreshold`、`revenueLowThreshold`

---

## 8. 参考资料

- 阈值调整前建议阅读 `docs/REPORT_GUIDE.md` 了解矛盾类型定义
- 模拟数据生成脚本 `scripts/generateMockData.ts` 可用于测试不同阈值效果
- 如遇数据完整性错误，参考 `docs/REPORT_GUIDE.md` 第 6 节 FAQ
