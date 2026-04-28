---
name: midscene-playwright-automation
description: |
  基于 VLM 页面分析 + Playwright 代码生成 + Midscene AI 兜底的三层自动化测试框架。
  
  核心工作流：
  1. 用 VLM（qwen3-vl）分析页面截图，识别交互元素和选择器
  2. 用 LLM（qwen3.5-plus）根据分析报告和测试需求生成 Playwright 测试代码
  3. 运行测试，失败的用例自动降级为 Midscene AI 操作重试

  当用户需要以下任务时使用此技能：
  - 编写浏览器自动化测试脚本
  - 通过 CDP 连接远程浏览器进行自动化操作
  - 对 Web 应用进行 UI 测试、表单填写、数据采集
  - 验证前端功能、页面状态、用户流程
  - 自动生成和管理按项目分目录的测试脚本

  技术栈：Midscene.js + Playwright + TypeScript + VLM/LLM
allowed-tools:
  - Bash
  - FileWrite
  - FileRead
---

> **关键规则——违反将导致工作流失败：**
>
> 1. **所有配置从 `.env` 文件加载**，禁止在脚本中硬编码 CDP 地址、API 密钥等配置。
> 2. **始终使用 CDP 远程连接模式**，不使用 Puppeteer 本地启动或 Bridge 模式。
> 3. **导入路径必须使用 `@midscene/web/playwright`**，不使用 puppeteer 或 chrome-bridge。
> 4. **每个 Midscene 命令必须同步运行**，不要在后台执行，等前一个操作完成后再执行下一个。
> 5. **优先使用 Playwright 原生选择器**，只在选择器不可靠时降级到 Midscene AI 操作。
> 6. **完成任务后必须报告结果**，包括关键数据、截图路径、执行步骤摘要。

## 项目概览

本项目是一个**三层自动化测试框架**，核心理念：**「先看懂，再写码，写不好用AI兜底」**。

```
Phase 1: VLM 分析页面  →  页面结构化报告（元素 + 选择器 + 测试建议）
Phase 2: LLM 生成代码  →  混合模式测试脚本（选择器优先 + Midscene 兜底）
Phase 3: 智能运行      →  运行 → 失败降级 → 修复 → 重跑
```

### 项目结构

```
mid-playwright/
├── .env                          # 所有可配置项
├── package.json
├── tsconfig.json
├── playwright.config.ts          # Playwright 测试配置
├── SKILL.md                      # 本文件（Agent 编写脚本参考）
│
├── src/lib/
│   ├── connection.ts             # CDP 连接管理器
│   ├── agent-factory.ts          # PlaywrightAgent 工厂
│   ├── fixture.ts                # Playwright Test fixture
│   ├── llm-client.ts             # LLM/VLM 统一客户端
│   ├── vlm-analyzer.ts           # VLM 页面分析器
│   ├── test-generator.ts         # 测试代码生成器
│   └── smart-runner.ts           # 智能运行器（降级逻辑）
│
├── prompts/                      # Prompt 模板
│   ├── analyze-page.md           # 页面分析 prompt
│   ├── generate-test.md          # 代码生成 prompt
│   └── fix-selector.md           # 修复选择器 prompt
│
├── tests/                        # 按项目分目录的测试脚本
│   └── example/
│
├── analysis/                     # 页面分析结果（自动生成）
│   └── <项目名>/
│       ├── screenshots/          # 页面截图
│       ├── dom-snapshot.json     # DOM 快照
│       └── page-analysis.json    # 结构化分析报告
│
└── scripts/
    ├── new-project.ts            # 创建新测试项目（模板方式）
    ├── analyze.ts                # CLI：分析页面
    ├── generate.ts               # CLI：生成测试代码
    └── smart-test.ts             # CLI：智能全流程测试
```

### 环境变量

所有配置均通过 `.env` 文件管理：

```bash
# CDP 远程浏览器连接地址
CDP_ENDPOINT=wss://cdp1-midu241.ai-t.wtvdev.com/

# VLM 模型配置（页面截图分析 + Midscene 运行时使用）
OPENAI_BASE_URL=https://vllm235-1.ai-t.wtvdev.com/v1
OPENAI_API_KEY=123
MIDSCENE_MODEL_NAME=qwen3-vl
MIDSCENE_MODEL_FAMILY=qwen3.6

# LLM 模型配置（代码生成用）
LLM_BASE_URL=https://bigmodels-donghua.ai-t.wtvdev.com/bailian/compatible-mode/v1/
LLM_API_KEY=sk-xxx
LLM_MODEL_NAME=qwen3.5-plus

# 浏览器视口
VIEWPORT_WIDTH=1280
VIEWPORT_HEIGHT=768

# 测试超时
TEST_TIMEOUT=120000
NAVIGATION_TIMEOUT=30000
```

## 推荐工作流：三步智能测试

### 方式一：全流程一键执行（推荐）

```bash
npx tsx scripts/smart-test.ts <项目名> <URL> --req "测试需求描述"
```

示例：
```bash
# 百度搜索测试
npx tsx scripts/smart-test.ts baidu https://www.baidu.com \
  --req "在搜索框输入关键词，点击搜索按钮，验证搜索结果列表出现"

# 登录页面测试
npx tsx scripts/smart-test.ts my-login https://example.com/login \
  --req "测试登录功能：正确用户名密码登录成功，错误密码提示错误"
```

全流程自动执行：
1. **分析**：截图 + VLM 分析页面结构
2. **生成**：LLM 生成混合模式测试代码
3. **运行**：执行测试 → 失败自动降级 → 修复 → 重跑

### 方式二：分步执行

```bash
# Step 1: 分析页面
npx tsx scripts/analyze.ts my-app https://example.com --scroll --context "测试搜索功能"
# → 生成 analysis/my-app/page-analysis.json

# Step 2: 生成测试代码
npx tsx scripts/generate.ts my-app --req "测试搜索功能，验证结果"
# → 生成 tests/my-app/my-app.spec.ts

# Step 3: 运行 + 自动降级
npx tsx scripts/smart-test.ts my-app --run-only
# → 运行测试，失败自动修复重试
```

### 方式三：手动编写（传统方式）

当自动生成的代码不满足需求时，可以手动编写或修改：

```bash
# 创建模板项目
npx tsx scripts/new-project.ts my-webapp

# 手动编辑测试文件
# tests/my-webapp/my-webapp.spec.ts

# 运行测试
npx playwright test tests/my-webapp/
```

## 代码编写规范

### 三种操作策略

根据元素识别的可靠性，选择不同的操作方式：

#### 策略 1：纯 Playwright 选择器（高置信度）

当元素有稳定的 id、data-testid、aria-label 时：

```typescript
// ✅ 精确选择器操作
await cdpPage.fill('#username', 'admin');
await cdpPage.fill('[data-testid="password"]', '123456');
await cdpPage.click('button[type="submit"]');

// ✅ Playwright 原生断言
await expect(cdpPage.locator('.welcome-msg')).toBeVisible();
```

#### 策略 2：混合模式（中置信度）

当选择器可能不稳定时，使用 try/catch 降级：

```typescript
// 🔄 选择器 + Midscene 降级
try {
  await cdpPage.click('.search-btn', { timeout: 5000 });
} catch {
  await agent.aiTap('搜索按钮');
}
```

#### 策略 3：纯 Midscene AI（低置信度/动态内容）

当无法获取可靠选择器时：

```typescript
// 🤖 AI 视觉操作
await agent.aiAct('在搜索框中输入 "关键词"，然后点击搜索按钮');
await agent.aiWaitFor('搜索结果列表已加载');
await agent.aiAssert('页面上显示了搜索结果');
```

### Playwright Test 格式（推荐）

```typescript
import { cdpTest as test, expect } from '../../src/lib/fixture.js';

test.describe('测试套件名称', () => {

  test('测试用例名称', async ({ cdpPage, agent }) => {
    // 1. 导航到目标页面
    await cdpPage.goto('https://target-website.com', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    // 2. 操作（根据置信度选择策略）
    await cdpPage.fill('#search-input', '关键词');
    try {
      await cdpPage.click('#search-btn', { timeout: 5000 });
    } catch {
      await agent.aiTap('搜索按钮');
    }

    // 3. 等待
    await agent.aiWaitFor('搜索结果已加载');

    // 4. 提取数据
    const data = await agent.aiQuery<Array<{ title: string }>>( 
      '{title: string}[], 获取前3条搜索结果的标题',
    );
    expect(data?.length).toBeGreaterThan(0);

    // 5. 断言
    await agent.aiAssert('页面上显示了搜索结果');
  });

});
```

### 独立脚本格式

```typescript
import { connectBrowser, disconnectBrowser } from '../../src/lib/connection.js';
import { createAgent } from '../../src/lib/agent-factory.js';

async function main() {
  const { browser, page } = await connectBrowser();

  try {
    await page.goto('https://target-website.com', { waitUntil: 'domcontentloaded' });
    const agent = createAgent(page);

    // 操作 + 验证
    await agent.aiAct('描述操作');
    const data = await agent.aiQuery('描述数据');
    await agent.aiAssert('描述断言');

    await agent.destroy();
  } finally {
    await disconnectBrowser(browser);
  }
}

main();
```

## Midscene Agent API 速查

### 交互操作

| API | 用途 | 示例 |
|-----|------|------|
| `agent.aiAct(prompt)` | 自动规划多步操作 | `agent.aiAct('登录并搜索商品')` |
| `agent.aiTap(target)` | 精确点击 | `agent.aiTap('登录按钮')` |
| `agent.aiInput(text, target)` | 输入文本 | `agent.aiInput('hello', '搜索框')` |
| `agent.aiScroll(opts, target?)` | 滚动 | `agent.aiScroll({ scrollType: 'untilBottom' })` |
| `agent.aiHover(target)` | 悬停 | `agent.aiHover('用户头像')` |
| `agent.aiKeyboardPress(key)` | 按键 | `agent.aiKeyboardPress('Enter')` |

### 数据提取

| API | 用途 | 示例 |
|-----|------|------|
| `agent.aiQuery<T>(prompt)` | 提取结构化数据 | `agent.aiQuery<{title:string}[]>(...)` |
| `agent.aiBoolean(prompt)` | 返回布尔值 | `agent.aiBoolean('是否已登录？')` |
| `agent.aiNumber(prompt)` | 返回数值 | `agent.aiNumber('商品价格')` |
| `agent.aiString(prompt)` | 返回字符串 | `agent.aiString('页面标题')` |

### 验证工具

| API | 用途 | 示例 |
|-----|------|------|
| `agent.aiAssert(condition)` | 视觉断言 | `agent.aiAssert('登录成功')` |
| `agent.aiWaitFor(condition)` | 等待条件满足 | `agent.aiWaitFor('页面加载完成')` |

## CLI 命令参考

### `npm run analyze` — 分析页面

```bash
npx tsx scripts/analyze.ts <项目名> <URL> [选项]

选项:
  --scroll           启用多屏滚动截图
  --no-dom           不提取 DOM 快照
  --context "..."    提供测试需求上下文
```

### `npm run generate` — 生成测试代码

```bash
npx tsx scripts/generate.ts <项目名> [选项]

选项:
  --req "..."              测试需求描述
  --req-file <path>        从文件读取需求
  --mode <mode>            playwright-first (默认) | midscene-only
  --format <format>        spec (默认) | standalone | both
```

### `npm run smart-test` — 智能全流程

```bash
# 全流程
npx tsx scripts/smart-test.ts <项目名> <URL> --req "需求"

# 仅运行+降级
npx tsx scripts/smart-test.ts <项目名> --run-only

选项:
  --scroll             分析时启用滚动截图
  --mode <mode>        代码模式
  --max-rounds <n>     最大降级轮次（默认 2）
```

## 编写测试脚本的步骤

当收到编写自动化测试的需求时，按以下步骤操作：

### 1. 分析页面
```bash
npx tsx scripts/analyze.ts <项目名> <URL> --context "测试需求简述"
```

### 2. 查看分析结果
查看 `analysis/<项目名>/page-analysis.json`，了解页面元素和建议选择器。

### 3. 生成测试代码
```bash
npx tsx scripts/generate.ts <项目名> --req "详细的测试需求描述"
```

### 4. 审查生成的代码
查看 `tests/<项目名>/<项目名>.spec.ts`，必要时手动调整。

### 5. 运行测试
```bash
# 带降级的智能运行
npx tsx scripts/smart-test.ts <项目名> --run-only

# 或直接运行
npx playwright test tests/<项目名>/
```

### 6. 查看报告
```bash
# Midscene 可视化报告
ls midscene_run/report/

# 智能测试报告
cat analysis/<项目名>/smart-run-report.json
```

## 最佳实践

1. **先分析再写码**：始终先运行 `analyze` 了解页面结构
2. **选择器优先**：有稳定选择器的操作，不要用 Midscene AI
3. **降级兜底**：不确定的选择器用 try/catch + Midscene 降级
4. **合并操作**：将相关的连续 AI 操作合并到一个 `aiAct` 中
5. **导航后等待**：使用 `aiWaitFor` 确保页面加载完成
6. **明确数据格式**：在 `aiQuery` 中指定返回的 TypeScript 类型
7. **断言要具体**：说「搜索结果至少有3条」而不是「有搜索结果」
8. **每个文件聚焦一个功能**：不要把所有测试放在一个文件里

## 常见问题排查

### CDP 连接失败
- 检查 `.env` 中的 `CDP_ENDPOINT` 是否正确
- 确认远程浏览器服务已启动

### VLM/LLM 调用失败
- 检查 `OPENAI_BASE_URL` 和 `OPENAI_API_KEY`（VLM）
- 检查 `LLM_BASE_URL` 和 `LLM_API_KEY`（LLM）
- 确认模型服务可访问

### 生成的代码质量差
- 提供更详细的 `--context` 或 `--req` 描述
- 使用 `--scroll` 确保 VLM 看到完整页面
- 手动调整生成的代码，再用 `smart-test --run-only` 验证

### 操作超时
- 增加 `NAVIGATION_TIMEOUT` 和 `TEST_TIMEOUT`
- 使用 `aiWaitFor` 而不是固定 sleep
