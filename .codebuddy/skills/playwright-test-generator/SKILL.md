---
name: playwright-test-generator
description: 当用户要求为某个网页或 URL 生成自动化测试用例、编写 Playwright 测试代码、或测试某个功能时使用此 Skill。支持搜索、登录、表单提交、导航等各类 Web 测试场景。
---

# Playwright 测试代码生成 Skill

## 概述

本 Skill 用于在 mid-playwright 项目中生成高质量的 Playwright + Midscene 自动化测试代码。

## 工作流程

### 步骤 1：确认测试需求

向用户确认以下信息：
- 目标 URL
- 要测试的功能（搜索、登录、导航等）
- 验证条件（期望看到什么结果）

### 步骤 2：创建测试文件

在 `tests/<项目名>/` 目录下创建 `<项目名>.spec.ts` 文件。

### 步骤 3：编写测试代码

遵循以下固定结构：

```typescript
import { cdpTest as test, expect } from '../../src/lib/fixture.js';

test.describe('功能描述', () => {
  test('测试场景', async ({ cdpPage, agent }) => {
    // 1. 导航
    await cdpPage.goto('URL', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });
    // 2. Playwright 操作
    // 3. Playwright 等待
    // 4. Playwright 断言
    // 5. Midscene 语义验证（可选）
  });
});
```

### 步骤 4：验证代码

运行测试确认通过：

```bash
npx playwright test tests/<项目名>/
```

## 关键约束

参考规则文件 `.codebuddy/rules/core-convention/RULE.mdc` 获取完整编码规范。

核心要点：
1. 导入 `cdpTest as test` 和 `expect`，路径带 `.js`
2. 参数解构 `{ cdpPage, agent }`
3. Playwright 操作优先，Midscene 仅语义兜底
4. 禁止 `networkidle`、`.first(N)`、`waitForTimeout`
5. 所有 `waitForSelector` 必须带 `{ timeout }`

## 场景模板

### 搜索功能

参考 `references/search-example.ts`

### 登录功能

参考 `references/login-example.ts`

### 混合降级

参考 `references/hybrid-example.ts`

## Midscene Agent API

参考 `references/midscene-api.md` 获取完整 API 文档。

## 环境配置

| 变量 | 用途 | 示例 |
|------|------|------|
| `CDP_ENDPOINT` | 远程浏览器 | `wss://cdp1-midu241.ai-t.wtvdev.com/` |
| `NAVIGATION_TIMEOUT` | 导航超时 | `30000` |
| `TEST_TIMEOUT` | 测试超时 | `120000` |
