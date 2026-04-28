# Mid-Playwright

基于 **VLM 页面分析 + Playwright 代码生成 + Midscene AI 兜底** 的三层自动化测试框架。

**核心理念：「先看懂，再写码，写不好用 AI 兜底」**

```
测试需求 + URL
    ↓
Phase 1: VLM 分析页面 → 页面结构化报告（元素 + 选择器 + 测试建议）
    ↓
Phase 2: LLM 生成代码 → 混合模式测试脚本（Playwright 选择器优先）
    ↓
Phase 3: 智能运行     → 运行 → 失败降级为 Midscene AI → 重跑
    ↓
测试报告 + 最终代码
```

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境

复制 `.env.example` 为 `.env` 并修改配置：

```bash
cp .env.example .env
```

关键配置项：
- `CDP_ENDPOINT` — 远程浏览器 CDP WebSocket 地址
- `OPENAI_BASE_URL` / `OPENAI_API_KEY` — VLM 模型服务（页面分析 + Midscene 运行时）
- `LLM_BASE_URL` / `LLM_API_KEY` — LLM 模型服务（代码生成）

### 3. 一键智能测试

```bash
npx tsx scripts/smart-test.ts baidu https://www.baidu.com \
  --req "在搜索框输入关键词，点击搜索，验证搜索结果"
```

## 使用方式

### 全流程一键执行（推荐）

```bash
npx tsx scripts/smart-test.ts <项目名> <URL> --req "测试需求"
```

自动完成：分析页面 → 生成代码 → 运行测试 → 失败降级重试

### 分步执行

```bash
# Step 1: 分析页面
npm run analyze -- my-app https://example.com --scroll

# Step 2: 生成测试代码
npm run generate -- my-app --req "测试登录功能"

# Step 3: 智能运行
npm run smart-test -- my-app --run-only
```

### 传统方式

```bash
# 创建模板项目
npm run new:project -- my-webapp

# 直接运行测试
npx playwright test tests/my-webapp/
```

## 三种操作策略

| 策略 | 适用场景 | 代码示例 |
|------|---------|---------|
| 纯 Playwright | 有稳定 id / testId | `page.click('#submit')` |
| 混合降级 | 选择器可能不稳定 | `try { page.click('.btn') } catch { agent.aiTap('按钮') }` |
| 纯 Midscene | 动态内容，无选择器 | `agent.aiAct('点击搜索按钮')` |

## 项目结构

```
mid-playwright/
├── .env                      # 配置（CDP、VLM、LLM 等）
├── playwright.config.ts      # Playwright 配置
├── SKILL.md                  # Agent 脚本编写指引
├── src/lib/
│   ├── connection.ts         # CDP 连接管理
│   ├── agent-factory.ts      # Agent 工厂
│   ├── fixture.ts            # Playwright Test Fixture
│   ├── llm-client.ts         # LLM/VLM 统一客户端
│   ├── vlm-analyzer.ts       # VLM 页面分析器
│   ├── test-generator.ts     # 测试代码生成器
│   └── smart-runner.ts       # 智能运行器（降级）
├── prompts/                  # Prompt 模板
├── tests/                    # 测试项目（按目录划分）
├── analysis/                 # 页面分析结果（自动生成）
└── scripts/
    ├── analyze.ts            # CLI: 分析页面
    ├── generate.ts           # CLI: 生成测试
    ├── smart-test.ts         # CLI: 智能全流程
    └── new-project.ts        # 新项目脚手架
```

## Agent 编写脚本

参阅 [SKILL.md](./SKILL.md) 获取完整的 API 指南和编写规范。

## 技术栈

- **Playwright** — 浏览器自动化（CDP 远程连接）
- **Midscene.js** — AI 视觉驱动操作（降级兜底）
- **qwen3-vl** — VLM 页面截图分析
- **qwen3.5-plus** — LLM 代码生成
- **TypeScript** — 类型安全
- **dotenv** — 环境变量管理
