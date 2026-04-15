# Department Performance - Insurance Joint Anomaly Detection System

## Project Overview

### Background & Pain Points

In hospital operations management, there are complex correlations between department performance data (revenue/expense surplus, CMI, average cost per case) and insurance deduction records, drug and material ratios. Traditional management approaches have the following pain points:

- **Information Silos**: Performance data, insurance deductions, and drug/material data are scattered across different systems, making joint analysis difficult
- **Hidden Anomalies Hard to Detect**: Department metrics appear to meet targets, but there are hidden contradictions such as "good performance but large insurance deductions"
- **Low Manual Review Efficiency**: Department heads and performance offices spend significant time manually comparing data and investigating anomalies
- **Lack of Quantitative Tools**: Anomaly determination relies on manual experience, lacking unified quantitative rules and automated detection methods

### Core Value

This system performs **joint modeling** of department performance data with insurance deduction records and drug/material ratios. Through an **indicator contradiction rule engine** and **statistical anomaly detector**, it automatically detects hidden anomalies where "metrics meet targets but actual losses occur." It outputs department anomaly ledger HTML reports and CSV detail lists, assisting department heads in proactive investigation and improving hospital refined management level.

### Typical Use Cases

1. **Monthly Regular Review**: Export previous month's data on the 5th of each month, automatically generating anomaly reports
2. **Department Head Self-Inspection**: Departments can independently upload data to generate dedicated anomaly ledgers
3. **Insurance Office Reconciliation**: Combined with insurance deduction details, locate high-deduction departments and anomaly causes
4. **Performance Office Analysis**: Horizontally compare risk scores across departments to support performance decisions

---

## Technical Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLI Interaction Layer (commander)            │
│         analyze / report / export / interactive commands             │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         Data Loading Layer                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐            │
│  │  Performance │  │   Insurance  │  │   Materials  │            │
│  │    Loader    │  │    Loader    │  │    Loader    │            │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘            │
│         │                  │                  │                    │
│         ▼                  ▼                  ▼                    │
│  ┌─────────────────────────────────────────────────────────┐       │
│  │              Combined Data Loader (CombinedDataLoader)   │       │
│  │              - Format Routing (CSV/JSON/Excel)          │       │
│  │              - Data Integrity Validation                 │       │
│  └─────────────────────────────────────────────────────────┘       │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         Analysis Engine Layer                        │
│  ┌─────────────────────────┐    ┌─────────────────────────┐        │
│  │   Contradiction Rules   │    │  Statistical Analyzer │        │
│  │    Engine (Rules)       │    │   (StatisticalAnalyzer)│        │
│  │                         │    │                         │        │
│  │  • Performance OK but  │    │  • Pearson Correlation │        │
│  │    high deductions     │    │  • Correlation Break    │        │
│  │  • High drug ratio but │    │  • IQR Anomaly Detection│        │
│  │    normal materials    │    │  • Anomaly Score Calc   │        │
│  │  • CMI up but deduc-   │    │                         │        │
│  │    tions up            │    │                         │        │
│  │  • High beds but low   │    │                         │        │
│  │    revenue            │    │                         │        │
│  │  • Cost abnormal       │    │                         │        │
│  │    fluctuation        │    │                         │        │
│  └───────────┬─────────────┘    └───────────┬─────────────┘        │
│              │                              │                      │
│              └────────────┬─────────────────┘                      │
│                           ▼                                        │
│  ┌─────────────────────────────────────────────────────────┐       │
│  │       Comprehensive Analysis Engine (ComprehensiveAnalyzer)│       │
│  │              - Integrate Contradiction + Statistical     │       │
│  │              - Calculate Risk Scores                      │       │
│  │              - Sorting & Filtering                       │       │
│  └─────────────────────────────────────────────────────────┘       │
└─────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         Report Output Layer                          │
│  ┌─────────────────────────┐    ┌─────────────────────────┐        │
│  │    HTML Report Gen     │    │      CSV Exporter      │        │
│  │ (HtmlReportGenerator)   │    │    (CsvExporter)      │        │
│  │                         │    │                         │        │
│  │  • Summary Cards       │    │  • Contradictions CSV  │        │
│  │  • Contradiction List  │    │  • Statistical CSV     │        │
│  │  • Statistical Table   │    │  • Department Summary  │        │
│  │  • Department Details   │    │                        │        │
│  └─────────────────────────┘    └─────────────────────────┘        │
└─────────────────────────────────────────────────────────────────────┘
```

### Module Description

| Module | Path | Function |
|--------|------|----------|
| **Type Definitions** | `src/types/` | TypeScript interface definitions |
| **Data Loaders** | `src/loaders/` | Performance/Insurance/Materials data loading, supports CSV/JSON/Excel |
| **Rules Configuration** | `src/config/` | Contradiction detection threshold configuration |
| **Analysis Engine** | `src/engine/` | Contradiction rule engine + Statistical anomaly detection + Comprehensive analysis |
| **Report Generator** | `src/reports/` | HTML report + CSV export |
| **CLI Tool** | `src/cli/` | Command-line interaction entry |

---

## Directory Structure

```
dept-performance-insurance-analyzer/
├── src/
│   ├── types/           # TypeScript type definitions
│   │   └── index.ts
│   ├── loaders/         # Data loaders
│   │   ├── performanceLoader.ts   # Performance data loader
│   │   ├── insuranceLoader.ts     # Insurance deduction loader
│   │   ├── materialsLoader.ts     # Drug/materials loader
│   │   ├── combinedLoader.ts      # Unified loader
│   │   └── __tests__/             # Unit tests
│   ├── config/          # Configuration files
│   │   ├── index.ts
│   │   └── rulesConfig.ts
│   ├── engine/          # Analysis engine
│   │   ├── contradictionRules.ts   # Contradiction rules
│   │   ├── contradictionDetector.ts # Contradiction detection
│   │   ├── statisticalAnalyzer.ts  # Statistical analysis
│   │   ├── comprehensiveAnalyzer.ts # Comprehensive analysis
│   │   └── __tests__/               # Unit tests
│   ├── reports/        # Report generation
│   │   ├── htmlReportGenerator.ts  # HTML report
│   │   ├── csvExporter.ts          # CSV export
│   │   └── __tests__/             # Unit tests
│   ├── cli/            # CLI tool
│   │   ├── index.ts               # Main entry
│   │   └── __tests__/             # Integration tests
│   └── index.ts        # Module exports
├── data/                # Sample data directory
│   ├── performance/     # Performance data CSV
│   ├── insurance/       # Insurance deduction CSV
│   └── materials/       # Drug/materials CSV
├── docs/                # Documentation directory
│   ├── REPORT_GUIDE.md  # Report interpretation guide
│   └── THRESHOLD_GUIDE.md # Threshold configuration guide
├── scripts/             # Utility scripts
│   └── generateMockData.ts # Mock data generation
├── dist/                # Build output directory
├── package.json
├── tsconfig.json
├── jest.config.js
└── README.md
```

---

## Installation & Build

### Environment Requirements

- Node.js >= 18.0.0
- npm >= 8.0.0

### Installation Steps

```bash
# Clone project (if cloning from GitHub)
# git clone <repository-url>
# cd dept-performance-insurance-analyzer

# Install dependencies
npm install

# Build project (TypeScript compiles to JavaScript)
npm run build

# Generate sample data (optional)
npm run generate-data
```

### Verify Installation

```bash
# Run test suite
npm test

# View CLI help
npx ts-node src/cli/index.ts --help
```

---

## Usage Examples

### 1. Execute Complete Analysis Flow

```bash
# Method 1: Using CLI command (recommended)
npx ts-node src/cli/index.ts analyze --data data/ --format csv

# Method 2: Using npm scripts
npm run analyze -- --data data/ --format csv
```

### 2. Generate HTML Report

```bash
# Generate report based on existing analysis results
npx ts-node src/cli/index.ts report --data output/results.json --output reports/

# Or one-step analysis + report
npx ts-node src/cli/index.ts analyze --data data/ --format csv --output reports/
```

### 3. Export CSV Lists

```bash
# Export contradiction list
npx ts-node src/cli/index.ts export --data output/results.json --type contradictions --output data/export/

# Export statistical anomalies
npx ts-node src/cli/index.ts export --data output/results.json --type statistical --output data/export/

# Export department summary
npx ts-node src/cli/index.ts export --data output/results.json --type summary --output data/export/
```

### 4. Interactive Query

```bash
# Enter interactive mode, input department ID or month to query
npx ts-node src/cli/index.ts interactive
```

### 5. Re-analyze After Adjusting Thresholds

```bash
# Edit threshold configuration
vim src/config/contradictionThresholds.json

# Re-execute analysis
npx ts-node src/cli/index.ts analyze --data data/ --format csv
```

---

## CLI Command Reference

| Command | Description | Main Parameters |
|---------|-------------|-----------------|
| `analyze` | Execute data analysis | `--data` data directory, `--format` format (csv/json/excel), `--output` output directory |
| `report` | Generate HTML report | `--data` analysis result JSON, `--output` report output directory |
| `export` | Export CSV lists | `--data` analysis result JSON, `--type` list type, `--output` output directory |
| `interactive` | Interactive query | No parameters, starts interactive mode |

### Common Command Examples

```bash
# Complete analysis flow
npx ts-node src/cli/index.ts analyze --data data/ --format csv --output output/

# Generate report
npx ts-node src/cli/index.ts report --data output/results.json --output reports/

# Export all CSV
npx ts-node src/cli/index.ts export --data output/results.json --output data/export/
```

---

## HTML Report Section Description

The generated HTML report contains the following sections:

### 1. Summary Statistics Cards

```
┌────────────────┬────────────────┬────────────────┬────────────────┐
│  Departments   │   Anomalous    │  Avg Risk      │ Anomalous Dept │
│   Analyzed     │  Departments   │    Score       │     Ratio      │
│      36        │       8        │     42.5       │    22.2%      │
└────────────────┴────────────────┴────────────────┴────────────────┘
```

- **Departments Analyzed**: Total number of departments in this analysis
- **Anomalous Departments**: Number of departments with detected contradictions or statistical anomalies
- **Average Risk Score**: Mean of all departments' risk scores (0-100)
- **Anomalous Dept Ratio**: Anomalous departments / Total departments analyzed

### 2. Contradiction List Table

| Dept | Month | Contradiction Type | Severity | Description | Related Metrics | Recommendation |
|------|--------|-----------|----------|-------------|----------------|----------------|
| Cardiology | 2026-03 | Performance OK but High Deductions | High | Surplus is positive but insurance deductions exceed 5000 yuan | Surplus, Insurance Deductions | Investigate billing and settlement caliber differences |

Severity Color Coding:
- 🔴 **High**: Requires immediate investigation
- 🟡 **Medium**: Investigate within 2 weeks
- 🟢 **Low**: Continuous monitoring

### 3. Statistical Anomaly Table

| Dept | Month | Metric Relationship | Expected Relationship | Actual Value | Deviation |
|------|--------|-----------|-----------|--------|------|
| Respiratory | 2026-03 | CMI ↗️ Insurance Deductions | When CMI rises, deductions should decrease | +15.2% | High |

### 4. Department Details Table

Contains detailed data for all analyzed departments, supports sorting by risk score and export.

---

## Output File Description

| File Type | Path | Description |
|-----------|------|-------------|
| **Analysis Results** | `output/results.json` | Complete analysis results (JSON format) |
| **HTML Report** | `reports/analysis-report-YYYYMMDD.html` | Visual report (open in browser) |
| **Contradiction List** | `data/export/contradictions.csv` | Contradiction details (UTF-8 BOM encoding) |
| **Statistical Anomalies** | `data/export/statistical_anomalies.csv` | Statistical anomaly details |
| **Department Summary** | `data/export/dept_summary.csv` | Department risk score summary |
| **Run Logs** | `logs/cli-run.log` | Execution process logs |

---

## Data Format Requirements

### Performance Data (CSV/JSON/Excel)

```
deptId, deptName, month, revenue, expense, surplus, CMI, avgCostPerCase, actualBeds, bedUtilizationRate
D001, Cardiology, 2026-03, 1500000, 1200000, 300000, 1.35, 8500, 50, 0.92
```

### Insurance Deduction Data

```
deptId, month, deductionType, deductionAmount, reasonCode, description, claimId
D001, 2026-03, OverLimitBilling, 5200, DRG001, DRG grouping over limit, CLM202603001
```

### Drug/Materials Data

```
deptId, month, drugCost, materialCost, drugRatio, materialRatio, totalCost
D001, 2026-03, 450000, 180000, 0.32, 0.12, 1400000
```

**Note**: All files' `deptId` and `month` fields must be aligned, otherwise a data integrity error will be reported.

---

## Related Documentation

- [Report Interpretation Guide](docs/REPORT_GUIDE.md) - Detailed explanation of report sections and usage recommendations
- [Threshold Configuration Guide](docs/THRESHOLD_GUIDE.md) - How to adjust detection thresholds based on your hospital's actual situation

---

## Further Reading

### Related Projects

- [Hospital Performance Management Analysis System](docs/) - Performance data analysis related
- [Insurance Reconciliation Tool](docs/) - Insurance settlement reconciliation related

---

## License

MIT License

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
