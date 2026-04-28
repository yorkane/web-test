# Mid-Playwright 自动化测试 — CodeBuddy Rules

> 本规则用于指导 AI 在 mid-playwright 项目中生成 Playwright + Midscene 自动化测试代码。
> **核心原则：Playwright 优先，Midscene 仅用于语义兜底。**

---

## 一、项目概述

本项目是一个基于 **CDP 远程连接** 的 Playwright + Midscene.js 自动化测试框架。通过 Playwright 的 `connectOverCDP` 连接远程 Chrome 浏览器，结合 Midscene AI 视觉操作做语义兜底。

**技术栈**：TypeScript + Playwright + Midscene.js + dotenv  
**运行方式**：`npx playwright test tests/<项目名>/`  
**项目类型**：ESModule (`"type": "module"`)

---

## 二、强制规则（违反将导致测试失败）

### 2.1 导入规范

```typescript
// ✅ 唯一正确的导入方式
import { cdpTest as test, expect } from '../../src/lib/fixture.js';

// ❌ 禁止以下导入
import { test } from '@playwright/test';        // 不使用原生 test
import { chromium } from 'playwright';           // 不在 spec 中直连浏览器
import { PlaywrightAgent } from '@midscene/web'; // 不手动创建 agent
```

### 2.2 Fixture 参数

每个 test 函数固定接收 `{ cdpPage, agent }` 两个参数：

```typescript
test('测试名', async ({ cdpPage, agent }) => {
  // cdpPage: Playwright Page 实例（已通过 CDP 连接远程浏览器）
  // agent:   Midscene PlaywrightAgent 实例（AI 视觉操作）
});
```

- `cdpPage` — 等价于 Playwright 的 `page`，支持所有 Playwright Page API
- `agent` — Midscene AI agent，支持 `aiAct`、`aiTap`、`aiInput`、`aiQuery`、`aiAssert`、`aiWaitFor` 等

### 2.3 禁止事项

| 禁止写法 | 原因 | 正确替代 |
|----------|------|---------|
| `waitForLoadState('networkidle')` | 百度等复杂站点永远不会 idle，导致超时 | `waitForURL()` / `waitForSelector()` |
| `.first(N)` | Playwright 的 `first()` 不接受参数 | `allTextContents().slice(0, N)` |
| `page.goto()` | 变量名不对 | `cdpPage.goto()` |
| 在有选择器时用 `agent.aiTap()` | 浪费 AI 资源，速度慢 | `cdpPage.click(selector)` |
| 在有选择器时用 `agent.aiInput()` | 同上 | `cdpPage.fill(selector, text)` |
| 硬编码 CDP 地址 | 环境变量管理 | 读取 `process.env` |
| `import ... from '...'` 不带 `.js` 后缀 | ESModule 要求 | 加 `.js` 后缀 |

---

## 三、代码编写规范

### 3.1 文件结构

```
tests/
  └── <项目名>/
      └── <项目名>.spec.ts    # Playwright Test 文件
```

每个测试项目一个目录，每个 `.spec.ts` 聚焦一个功能。

### 3.2 标准测试模板

```typescript
import { cdpTest as test, expect } from '../../src/lib/fixture.js';

test.describe('功能模块名称', () => {

  test('具体测试场景', async ({ cdpPage, agent }) => {
    // 1. 导航（必须用 domcontentloaded，禁止 networkidle）
    await cdpPage.goto('https://target-url.com', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    // 2. Playwright 选择器操作
    await cdpPage.fill('#input-id', '输入内容');
    await cdpPage.click('#button-id');
    await cdpPage.keyboard.press('Enter');

    // 3. Playwright 等待（不用 networkidle）
    await cdpPage.waitForURL(/\/expected-path/, { timeout: 10000 });
    await cdpPage.waitForSelector('#result-container', { timeout: 10000 });

    // 4. Playwright 断言
    const count = await cdpPage.locator('.result-item').count();
    expect(count).toBeGreaterThan(0);
    await expect(cdpPage.locator('h3').first()).toBeVisible();

    // 5. 数据提取（Playwright 原生）
    const texts = await cdpPage.locator('.item-title').allTextContents();
    const top3 = texts.slice(0, 3);
    console.log('提取结果:', top3);

    // 6. Midscene 语义断言（仅用于需要理解页面含义时）
    await agent.aiAssert('页面显示了与搜索关键词相关的结果');
  });

});
```

### 3.3 操作优先级（必须遵循）

**第一优先：Playwright 原生操作**

```typescript
// 输入
await cdpPage.fill('#kw', '关键词');
await cdpPage.fill('input[name="username"]', 'admin');

// 点击
await cdpPage.click('#submit-btn');
await cdpPage.click('button:has-text("登录")');

// 键盘
await cdpPage.keyboard.press('Enter');
await cdpPage.keyboard.press('Tab');

// 下拉选择
await cdpPage.selectOption('#city', 'hangzhou');

// 复选框
await cdpPage.check('#agree');
```

**第二优先：选择器 + try/catch 降级**

当选择器可能不稳定时（动态 class、非标准结构）：

```typescript
try {
  await cdpPage.click('.dynamic-btn', { timeout: 5000 });
} catch {
  await agent.aiTap('提交按钮');
}

try {
  await cdpPage.fill('.search-box', '关键词', { timeout: 3000 });
} catch {
  await agent.aiInput('关键词', '搜索输入框');
}
```

**第三优先（最后手段）：Midscene AI 操作**

仅在以下场景使用 Midscene：

```typescript
// 1. 语义断言 — 需要理解页面含义
await agent.aiAssert('搜索结果与关键词相关');
await agent.aiAssert('登录成功，显示了用户名');

// 2. 语义等待 — 等待不确定的页面状态
await agent.aiWaitFor('验证码弹窗消失');

// 3. 语义数据提取 — 提取结构不确定的数据
const data = await agent.aiQuery<Array<{ title: string; price: string }>>(
  '{title: string, price: string}[], 获取前5个商品的标题和价格',
);

// 4. 布尔/数值/字符串快捷提取
const isLoggedIn = await agent.aiBoolean('用户是否已登录？');
const total = await agent.aiNumber('购物车商品总数');
const title = await agent.aiString('页面顶部的标题文字');

// 5. 复杂多步操作（多个 AI 步骤合并）
await agent.aiAct('关闭弹窗，然后在搜索框输入关键词，最后点击搜索');
```

### 3.4 等待方式（必须遵循）

```typescript
// ✅ 等待 URL 跳转
await cdpPage.waitForURL(/\/dashboard/, { timeout: 10000 });
await cdpPage.waitForURL('https://example.com/success', { timeout: 10000 });

// ✅ 等待元素出现
await cdpPage.waitForSelector('#content', { timeout: 10000 });
await cdpPage.waitForSelector('.loading', { state: 'hidden', timeout: 10000 });

// ✅ 等待 DOM 加载
await cdpPage.waitForLoadState('domcontentloaded');

// ✅ Playwright expect 自动等待
await expect(cdpPage.locator('.result')).toBeVisible({ timeout: 5000 });
await expect(cdpPage.locator('.items')).toHaveCount(10, { timeout: 10000 });

// ✅ Midscene 语义等待（仅在无法用选择器判断时）
await agent.aiWaitFor('搜索结果已加载完成');

// ❌ 禁止！
await cdpPage.waitForLoadState('networkidle');
await cdpPage.waitForTimeout(5000);  // 尽量避免固定等待
```

### 3.5 断言方式（必须遵循）

```typescript
// ✅ Playwright 原生断言（优先）
await expect(cdpPage).toHaveURL(/\/search/);
await expect(cdpPage).toHaveTitle(/搜索结果/);
await expect(cdpPage.locator('#result')).toBeVisible();
await expect(cdpPage.locator('.item')).toHaveCount(10);
await expect(cdpPage.locator('h1')).toContainText('欢迎');
const value = await cdpPage.inputValue('#kw');
expect(value).toContain('关键词');
const count = await cdpPage.locator('.c-container').count();
expect(count).toBeGreaterThan(3);

// ✅ Midscene 语义断言（仅用于验证页面语义含义）
await agent.aiAssert('搜索结果与关键词相关');
await agent.aiAssert('页面显示了登录成功的提示');
```

### 3.6 数据提取方式

```typescript
// ✅ Playwright 原生提取（优先）
const allTexts = await cdpPage.locator('h3').allTextContents();
const top3 = allTexts.slice(0, 3);
const firstText = await cdpPage.locator('h3').first().textContent();
const inputVal = await cdpPage.inputValue('#search');
const href = await cdpPage.locator('a.link').first().getAttribute('href');
const count = await cdpPage.locator('.item').count();

// ✅ Midscene 语义提取（仅在 DOM 结构不确定时）
const results = await agent.aiQuery<Array<{ title: string }>>(
  '{title: string}[], 获取搜索结果标题',
);
```

---

## 四、Midscene Agent API 参考

| API | 用途 | 参数 | 返回 |
|-----|------|------|------|
| `agent.aiAct(prompt)` | 多步操作 | 自然语言描述 | void |
| `agent.aiTap(target)` | 点击元素 | 元素描述 | void |
| `agent.aiInput(text, target)` | 输入文本 | 文本, 目标描述 | void |
| `agent.aiHover(target)` | 悬停 | 元素描述 | void |
| `agent.aiScroll(opts, target?)` | 滚动 | `{scrollType, distance}` | void |
| `agent.aiKeyboardPress(key)` | 按键 | 键名 | void |
| `agent.aiAssert(condition)` | 语义断言 | 断言描述 | void |
| `agent.aiWaitFor(condition)` | 等待条件 | 条件描述 | void |
| `agent.aiQuery<T>(prompt)` | 提取数据 | 描述+类型提示 | T |
| `agent.aiBoolean(prompt)` | 布尔判断 | 问题描述 | boolean |
| `agent.aiNumber(prompt)` | 提取数值 | 数值描述 | number |
| `agent.aiString(prompt)` | 提取字符串 | 字符串描述 | string |

---

## 五、环境变量

测试代码中可使用的环境变量（从 `.env` 自动加载）：

| 变量名 | 用途 | 示例值 |
|--------|------|--------|
| `CDP_ENDPOINT` | CDP 远程浏览器地址 | `wss://cdp1-midu241.ai-t.wtvdev.com/` |
| `NAVIGATION_TIMEOUT` | 页面导航超时(ms) | `30000` |
| `TEST_TIMEOUT` | 测试用例超时(ms) | `120000` |
| `VIEWPORT_WIDTH` | 浏览器视口宽度 | `1280` |
| `VIEWPORT_HEIGHT` | 浏览器视口高度 | `768` |

---

## 六、完整示例

### 示例 1：搜索功能测试（Playwright 优先）

```typescript
import { cdpTest as test, expect } from '../../src/lib/fixture.js';

test.describe('百度搜索功能验证', () => {

  test('搜索关键词并验证结果', async ({ cdpPage, agent }) => {
    // 1. 导航
    await cdpPage.goto('https://www.baidu.com', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    // 2. 输入关键词 [Playwright]
    try {
      await cdpPage.fill('#kw', '测试关键词', { timeout: 3000 });
    } catch {
      await cdpPage.fill('#chat-textarea', '测试关键词', { timeout: 3000 });
    }

    // 3. 触发搜索 [Playwright]
    await cdpPage.keyboard.press('Enter');

    // 4. 等待结果页 [Playwright]
    await cdpPage.waitForURL(/\/s\?/, { timeout: 15000 });
    await cdpPage.waitForSelector('#content_left', { timeout: 10000 });

    // 5. 验证结果数量 [Playwright]
    const resultCount = await cdpPage.locator('.c-container').count();
    expect(resultCount).toBeGreaterThan(3);

    // 6. 提取标题 [Playwright]
    const allTitles = await cdpPage.locator('.c-container h3').allTextContents();
    const top3 = allTitles.slice(0, 3).map(t => t.trim());
    console.log('前3条结果:', top3);
    expect(top3.length).toBeGreaterThan(0);

    // 7. 验证分页 [Playwright]
    await expect(cdpPage.locator('#page')).toBeVisible({ timeout: 5000 });

    // 8. 语义验证 [Midscene — 唯一 AI 操作]
    await agent.aiAssert('搜索结果与关键词相关');
  });

});
```

### 示例 2：登录功能测试

```typescript
import { cdpTest as test, expect } from '../../src/lib/fixture.js';

test.describe('登录功能测试', () => {

  test('正确密码登录成功', async ({ cdpPage, agent }) => {
    await cdpPage.goto('https://www.saucedemo.com/', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    // Playwright 选择器操作
    await cdpPage.fill('#user-name', 'standard_user');
    await cdpPage.fill('#password', 'secret_sauce');
    await cdpPage.click('#login-button');

    // Playwright 等待 + 断言
    await cdpPage.waitForURL(/inventory/, { timeout: 10000 });
    await expect(cdpPage.locator('.inventory_list')).toBeVisible();

    const itemCount = await cdpPage.locator('.inventory_item').count();
    expect(itemCount).toBeGreaterThan(0);

    // Midscene 语义断言
    await agent.aiAssert('登录成功，页面显示了商品列表');
  });

  test('错误密码登录失败', async ({ cdpPage, agent }) => {
    await cdpPage.goto('https://www.saucedemo.com/', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    await cdpPage.fill('#user-name', 'standard_user');
    await cdpPage.fill('#password', 'wrong_password');
    await cdpPage.click('#login-button');

    // Playwright 断言
    await expect(cdpPage.locator('.error-message-container')).toBeVisible({ timeout: 5000 });
    const errorText = await cdpPage.locator('.error-message-container').textContent();
    expect(errorText).toContain('Username and password do not match');
  });

});
```

### 示例 3：带 try/catch 降级的混合测试

```typescript
import { cdpTest as test, expect } from '../../src/lib/fixture.js';

test.describe('电商搜索测试', () => {

  test('搜索商品并提取信息', async ({ cdpPage, agent }) => {
    await cdpPage.goto('https://shop.example.com', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    // 输入搜索词（选择器降级）
    try {
      await cdpPage.fill('input[name="search"]', '手机壳', { timeout: 3000 });
      await cdpPage.click('button[type="submit"]', { timeout: 3000 });
    } catch {
      await agent.aiInput('手机壳', '搜索框');
      await agent.aiTap('搜索按钮');
    }

    // 等待结果
    await cdpPage.waitForSelector('.product-list', { timeout: 10000 });

    // Playwright 提取 + 断言
    const productCount = await cdpPage.locator('.product-card').count();
    expect(productCount).toBeGreaterThan(0);

    // Midscene 语义提取（DOM 结构不确定时）
    const products = await agent.aiQuery<Array<{ name: string; price: string }>>(
      '{name: string, price: string}[], 获取前3个商品的名称和价格',
    );
    console.log('商品列表:', products);
    expect(products?.length).toBeGreaterThan(0);
  });

});
```

---

## 七、运行命令

```bash
# 运行指定项目的测试
npx playwright test tests/<项目名>/

# 运行所有测试
npx playwright test

# 查看测试报告
npx playwright show-report

# 智能全流程（分析 → 生成 → 运行 → 降级）
npx tsx scripts/smart-test.ts <项目名> <URL> --req "测试需求"

# 只运行 + 降级修复
npx tsx scripts/smart-test.ts <项目名> --run-only
```

---

## 八、常见陷阱速查

| 问题 | 错误写法 | 正确写法 |
|------|---------|---------|
| 超时 | `waitForLoadState('networkidle')` | `waitForURL()` / `waitForSelector()` |
| 语法错误 | `locator.first(3)` | `allTextContents().slice(0, 3)` |
| 变量名 | `page.goto()` | `cdpPage.goto()` |
| 导入缺后缀 | `from '../../src/lib/fixture'` | `from '../../src/lib/fixture.js'` |
| 固定等待 | `await cdpPage.waitForTimeout(5000)` | `await cdpPage.waitForSelector(...)` |
| 过度使用 AI | `agent.aiTap('#submit')` | `cdpPage.click('#submit')` |
| 断言位置 | test 外断言 | test 函数内断言 |
