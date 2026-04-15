# 贡献指南

感谢您对科室绩效-医保联合异常检测系统的关注！我们欢迎任何形式的贡献，包括但不限于代码优化、功能扩展、文档完善和问题反馈。

## 开发环境要求

- **Node.js**: 18.0.0 或更高版本
- **npm**: 9.0.0 或更高版本
- **TypeScript**: 5.0 或更高版本
- **操作系统**: Windows / macOS / Linux

## 开发环境搭建

```bash
# 克隆项目
git clone <repository-url>
cd dept-performance-insurance-analyzer

# 安装依赖
npm install

# 安装 TypeScript（若未全局安装）
npm install -g typescript

# 编译 TypeScript
npm run build
```

## 代码风格

本项目使用 ESLint 进行代码风格检查，遵循以下规范：

### ESLint 配置

项目根目录已配置 `.eslintrc.js`，主要规则包括：

- 使用 2 空格缩进
- 语句末尾使用分号
- 变量声明优先使用 `const`，其次 `let`，避免使用 `var`
- 导入语句按字母顺序排序
- 类型定义使用 TypeScript 原生语法

### 代码格式化

```bash
# 运行 ESLint 检查
npm run lint

# 自动修复可修复的问题
npm run lint:fix
```

## 分支管理

- `main`: 主分支，稳定版本
- `develop`: 开发分支，包含最新功能
- `feature/xxx`: 功能分支
- `fix/xxx`: 修复分支
- `docs/xxx`: 文档分支

## 开发流程

### 1. 创建功能分支

```bash
git checkout -b feature/your-feature-name
```

### 2. 开发与测试

```bash
# 运行所有测试
npm test

# 运行测试并生成覆盖率报告
npm run test:coverage

# 运行指定测试文件
npx jest src/loaders/__tests__/performanceLoader.test.ts

# 端到端验证
npm run build
npm run demo
```

### 3. 提交代码

提交信息应清晰描述本次修改的内容：

```
<type>: <subject>

<body>

<footer>
```

type 类型：
- `feat`: 新功能
- `fix`: 修复 bug
- `docs`: 文档修改
- `style`: 代码格式（不影响功能）
- `refactor`: 重构
- `test`: 测试相关
- `chore`: 构建或辅助工具变动

示例：
```
feat: 添加新的矛盾检测规则

- 新增"床位利用率高但收入低"矛盾检测规则
- 支持配置化阈值管理
- 添加对应单元测试

Closes #123
```

### 4. 推送分支

```bash
git push origin feature/your-feature-name
```

### 5. 创建 Pull Request

1. 在 GitHub 上创建 Pull Request
2. 选择目标分支（通常为 `develop`）
3. 填写 PR 描述，说明：
   - 新增或修改的功能
   - 相关的 issue 编号
   - 测试结果
4. 等待代码审查

## Pull Request 审查标准

PR 会被审查以下方面：

- **功能完整性**: 是否解决了预期的问题或实现了预期的功能
- **代码质量**: 是否遵循代码风格规范，是否存在明显的代码异味
- **测试覆盖**: 是否有足够的测试覆盖，新增功能是否有对应的测试
- **文档完善**: 是否更新了相关文档
- **向后兼容**: 是否破坏了现有功能

## 测试指南

### 测试文件命名

- 单元测试: `*.test.ts`
- 集成测试: `*.integration.test.ts`
- 测试文件位置: 与被测试文件在同一目录的 `__tests__/` 子目录中

### 测试编写规范

```typescript
describe('模块名', () => {
  it('应该描述测试的具体行为', () => {
    // Arrange - 准备测试数据
    const input = { ... };

    // Act - 执行待测函数
    const result = someFunction(input);

    // Assert - 验证结果
    expect(result).toBe(expected);
  });
});
```

## 报告问题

如果您发现 bug 或有功能建议，请通过以下方式报告：

1. 在 GitHub Issues 中创建新 issue
2. 选择合适的模板（Bug Report / Feature Request）
3. 详细描述问题或建议
4. 提供复现步骤（针对 bug）

## 许可证

通过贡献代码，您同意将您的贡献以 MIT 许可证授权。

## 联系方式

- 项目维护者: [Maintainer Name]
- 邮箱: [maintainer@example.com]
- 讨论群: [群组链接]

感谢您的贡献！
