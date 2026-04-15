# 科室绩效-医保联合异常检测系统

## 项目简介

### 背景与痛点

在医院运营管理中，科室绩效数据（收支结余、CMI、均次费用）与医保扣款记录、药品耗材比之间存在复杂的关联关系。传统管理方式存在以下痛点：

- **信息孤岛**：绩效数据、医保扣款、药品耗材数据分散在不同系统中，难以联合分析
- **隐性异常难发现**：科室指标表面达标，但实际存在「绩效好但医保大额扣款」等隐性矛盾
- **手工核查效率低**：科主任和绩效办需要花费大量时间手工比对数据、排查异常
- **缺乏量化工具**：异常判定依赖人工经验，缺乏统一的量化规则和自动化检测手段

### 核心价值

本系统将科室绩效数据与医保扣款记录、药品耗材比进行**联合建模**，通过**指标矛盾规则引擎**和**统计异常检测器**自动检测「指标达标但实际亏损」的隐性异常，输出科室异常台账 HTML 报告与 CSV 明细清单，辅助科主任主动核查，提升医院精细化管理水平。

### 典型应用场景

1. **每月定期核查**：每月5日导出上月数据，自动生成异常报告
2. **科主任自查**：科室可自主上传数据，生成专属异常台账
3. **医保办对账**：结合医保扣款明细，定位高扣款科室和异常原因
4. **绩效办分析**：横向对比各科室风险评分，支持绩效决策

---

## 技术架构

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLI 交互层 (commander)                       │
│         analyze / report / export / interactive 命令                  │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         数据加载层                                    │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐            │
│  │  绩效数据     │  │  医保扣款    │  │  药品耗材    │            │
│  │  加载器       │  │  加载器      │  │  加载器      │            │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘            │
│         │                  │                  │                    │
│         ▼                  ▼                  ▼                    │
│  ┌─────────────────────────────────────────────────────────┐       │
│  │              统一数据加载器 (CombinedDataLoader)          │       │
│  │              - 格式路由 (CSV/JSON/Excel)                  │       │
│  │              - 数据完整性验证                             │       │
│  └─────────────────────────────────────────────────────────┘       │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         分析引擎层                                    │
│  ┌─────────────────────────┐    ┌─────────────────────────┐        │
│  │   指标矛盾规则引擎       │    │    统计异常检测器        │        │
│  │   (ContradictionRules)  │    │ (StatisticalAnalyzer)   │        │
│  │                         │    │                         │        │
│  │  • 绩效达标但高扣款     │    │  • 皮尔逊相关系数       │        │
│  │  • 药占高但耗材正常     │    │  • 相关性断裂检测       │        │
│  │  • CMI升但扣款增        │    │  • IQR 异常值检测       │        │
│  │  • 床位高但收入低       │    │  • 异常评分计算         │        │
│  │  • 费用异常波动         │    │                         │        │
│  └───────────┬─────────────┘    └───────────┬─────────────┘        │
│              │                              │                      │
│              └────────────┬─────────────────┘                      │
│                           ▼                                        │
│  ┌─────────────────────────────────────────────────────────┐       │
│  │              综合异常分析引擎 (ComprehensiveAnalyzer)    │       │
│  │              - 整合矛盾 + 统计异常                        │       │
│  │              - 计算风险评分                              │       │
│  │              - 排序与筛选                                │       │
│  └─────────────────────────────────────────────────────────┘       │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         报告输出层                                    │
│  ┌─────────────────────────┐    ┌─────────────────────────┐        │
│  │    HTML 报告生成器       │    │    CSV 清单导出器       │        │
│  │ (HtmlReportGenerator)   │    │   (CsvExporter)        │        │
│  │                         │    │                         │        │
│  │  • 汇总统计卡片         │    │  • 矛盾清单 CSV         │        │
│  │  • 矛盾清单表格         │    │  • 统计异常 CSV         │        │
│  │  • 统计异常表格         │    │  • 科室汇总 CSV         │        │
│  │  • 科室明细表格         │    │                         │        │
│  └─────────────────────────┘    └─────────────────────────┘        │
└─────────────────────────────────────────────────────────────────────┘
```

### 模块说明

| 模块 | 路径 | 功能 |
|------|------|------|
| **类型定义** | `src/types/` | TypeScript 接口定义 |
| **数据加载器** | `src/loaders/` | 绩效/医保/耗材数据加载，支持 CSV/JSON/Excel |
| **规则配置** | `src/config/` | 矛盾检测阈值配置 |
| **分析引擎** | `src/engine/` | 矛盾规则引擎 + 统计异常检测 + 综合分析 |
| **报告生成器** | `src/reports/` | HTML 报告 + CSV 导出 |
| **CLI 工具** | `src/cli/` | 命令行交互入口 |

---

## 目录结构

```
dept-performance-insurance-analyzer/
├── src/
│   ├── types/           # TypeScript 类型定义
│   │   └── index.ts
│   ├── loaders/         # 数据加载器
│   │   ├── performanceLoader.ts   # 绩效数据加载
│   │   ├── insuranceLoader.ts     # 医保扣款加载
│   │   ├── materialsLoader.ts     # 药品耗材加载
│   │   ├── combinedLoader.ts      # 统一加载器
│   │   └── __tests__/             # 单元测试
│   ├── config/          # 配置文件
│   │   ├── index.ts
│   │   └── rulesConfig.ts
│   ├── engine/          # 分析引擎
│   │   ├── contradictionRules.ts   # 矛盾规则
│   │   ├── contradictionDetector.ts # 矛盾检测
│   │   ├── statisticalAnalyzer.ts  # 统计分析
│   │   ├── comprehensiveAnalyzer.ts # 综合分析
│   │   └── __tests__/               # 单元测试
│   ├── reports/        # 报告生成
│   │   ├── htmlReportGenerator.ts  # HTML 报告
│   │   ├── csvExporter.ts          # CSV 导出
│   │   └── __tests__/             # 单元测试
│   ├── cli/            # CLI 工具
│   │   ├── index.ts               # 主入口
│   │   └── __tests__/             # 集成测试
│   └── index.ts        # 模块导出
├── data/                # 示例数据目录
│   ├── performance/     # 绩效数据 CSV
│   ├── insurance/       # 医保扣款 CSV
│   └── materials/       # 药品耗材 CSV
├── docs/                # 文档目录
│   ├── REPORT_GUIDE.md  # 报告解读指南
│   └── THRESHOLD_GUIDE.md # 阈值配置指南
├── scripts/             # 辅助脚本
│   └── generateMockData.ts # 模拟数据生成
├── dist/                # 编译输出目录
├── package.json
├── tsconfig.json
├── jest.config.js
└── README.md
```

---

## 安装与构建

### 环境要求

- Node.js >= 18.0.0
- npm >= 8.0.0

### 安装步骤

```bash
# 克隆项目（若从 GitHub 克隆）
# git clone <repository-url>
# cd dept-performance-insurance-analyzer

# 安装依赖
npm install

# 构建项目（TypeScript 编译为 JavaScript）
npm run build

# 生成示例数据（可选）
npm run generate-data
```

### 验证安装

```bash
# 运行测试套件
npm test

# 查看 CLI 帮助
npx ts-node src/cli/index.ts --help
```

---

## 使用示例

### 1. 执行完整分析流程

```bash
# 方式一：使用 CLI 命令（推荐）
npx ts-node src/cli/index.ts analyze --data data/ --format csv

# 方式二：使用 npm scripts
npm run analyze -- --data data/ --format csv
```

### 2. 生成 HTML 报告

```bash
# 基于已有分析结果生成报告
npx ts-node src/cli/index.ts report --data output/results.json --output reports/

# 或一步完成分析+报告
npx ts-node src/cli/index.ts analyze --data data/ --format csv --output reports/
```

### 3. 导出 CSV 清单

```bash
# 导出矛盾清单
npx ts-node src/cli/index.ts export --data output/results.json --type contradictions --output data/export/

# 导出统计异常
npx ts-node src/cli/index.ts export --data output/results.json --type statistical --output data/export/

# 导出科室汇总
npx ts-node src/cli/index.ts export --data output/results.json --type summary --output data/export/
```

### 4. 交互式查询

```bash
# 进入交互模式，输入科室ID或月份查询
npx ts-node src/cli/index.ts interactive
```

### 5. 调整阈值后重新分析

```bash
# 编辑阈值配置
vim src/config/contradictionThresholds.json

# 重新执行分析
npx ts-node src/cli/index.ts analyze --data data/ --format csv
```

---

## CLI 命令详解

| 命令 | 说明 | 主要参数 |
|------|------|----------|
| `analyze` | 执行数据分析 | `--data` 数据目录, `--format` 格式(csv/json/excel), `--output` 输出目录 |
| `report` | 生成 HTML 报告 | `--data` 分析结果JSON, `--output` 报告输出目录 |
| `export` | 导出 CSV 清单 | `--data` 分析结果JSON, `--type` 清单类型, `--output` 输出目录 |
| `interactive` | 交互式查询 | 无参数，启动交互模式 |

### 常用命令示例

```bash
# 完整分析流程
npx ts-node src/cli/index.ts analyze --data data/ --format csv --output output/

# 生成报告
npx ts-node src/cli/index.ts report --data output/results.json --output reports/

# 导出所有 CSV
npx ts-node src/cli/index.ts export --data output/results.json --output data/export/
```

---

## HTML 报告区块说明

生成的 HTML 报告包含以下区块：

### 1. 汇总统计卡片

```
┌────────────────┬────────────────┬────────────────┬────────────────┐
│   分析科室数    │   异常科室数    │  平均风险评分   │  异常科室占比  │
│      36        │       8        │     42.5       │    22.2%      │
└────────────────┴────────────────┴────────────────┴────────────────┘
```

- **分析科室数**：本次分析的科室总量
- **异常科室数**：检测出矛盾或统计异常的科室数
- **平均风险评分**：所有科室风险评分的均值（0-100）
- **异常科室占比**：异常科室数 / 分析科室数

### 2. 矛盾清单表格

| 科室 | 月份 | 矛盾类型 | 严重程度 | 描述 | 涉及指标 | 建议 |
|------|------|----------|----------|------|----------|------|
| 心内科 | 2026-03 | 绩效达标但高扣款 | 高 | 结余为正但医保扣款超过5000元 | 结余, 医保扣款 | 核查计费与结算口径差异 |

严重程度颜色标识：
- 🔴 **高（High）**：需立即核查
- 🟡 **中（Medium）**：2周内核查
- 🟢 **低（Low）**：持续观察

### 3. 统计异常表格

| 科室 | 月份 | 指标关系 | 预期关系 | 实际值 | 偏差 |
|------|------|----------|----------|--------|------|
| 呼吸科 | 2026-03 | CMI ↗️ 医保扣款 | CMI上升时扣款应下降 | +15.2% | 偏高 |

### 4. 科室明细表格

包含所有分析科室的详细数据，支持按风险评分排序和导出。

---

## 输出文件说明

| 文件类型 | 路径 | 说明 |
|----------|------|------|
| **分析结果** | `output/results.json` | 完整分析结果（JSON 格式） |
| **HTML 报告** | `reports/analysis-report-YYYYMMDD.html` | 可视化报告（浏览器打开） |
| **矛盾清单** | `data/export/contradictions.csv` | 矛盾明细（UTF-8 BOM 编码） |
| **统计异常** | `data/export/statistical_anomalies.csv` | 统计异常明细 |
| **科室汇总** | `data/export/dept_summary.csv` | 各科室风险评分汇总 |
| **运行日志** | `logs/cli-run.log` | 执行过程日志 |

---

## 数据格式要求

### 绩效数据 (CSV/JSON/Excel)

```
deptId, deptName, month, revenue, expense, surplus, CMI, avgCostPerCase, actualBeds, bedUtilizationRate
D001, 心内科, 2026-03, 1500000, 1200000, 300000, 1.35, 8500, 50, 0.92
```

### 医保扣款数据

```
deptId, month, deductionType, deductionAmount, reasonCode, description, claimId
D001, 2026-03, 超限计费, 5200, DRG001, DRG分组超限, CLM202603001
```

### 药品耗材数据

```
deptId, month, drugCost, materialCost, drugRatio, materialRatio, totalCost
D001, 2026-03, 450000, 180000, 0.32, 0.12, 1400000
```

**注意**：所有文件的 `deptId` 和 `month` 字段需对齐，否则会报数据完整性错误。

---

## 相关文档

- [报告解读指南](docs/REPORT_GUIDE.md) - 详细说明报告各区块含义与使用建议
- [阈值配置指南](docs/THRESHOLD_GUIDE.md) - 如何根据本院实际情况调整检测阈值

---

## 扩展阅读

### 相关项目

- [医院绩效管理分析系统](docs/) - 绩效数据分析相关
- [医保对账工具](docs/) - 医保结算对账相关

---

## 许可证

MIT License

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
