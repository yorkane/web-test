# Mid-Playwright 项目

基于 CDP 远程连接的 Playwright + Midscene.js 自动化测试框架。

## 技术栈

- TypeScript + ESModule (`"type": "module"`)
- Playwright (CDP `connectOverCDP` 远程连接)
- Midscene.js (AI 视觉语义操作)
- dotenv (环境变量管理)

## 核心约束

1. `import { cdpTest as test, expect } from '../../src/lib/fixture.js'`
2. 参数 `{ cdpPage, agent }`，cdpPage = Playwright Page，agent = Midscene Agent
3. **Playwright 优先**（90%+），Midscene 仅语义兜底
4. 禁止 `networkidle`、`.first(N)`、`waitForTimeout`
5. 用 `waitForURL()` / `waitForSelector({ timeout })` 替代
6. 导入路径带 `.js` 后缀

## 项目结构

```
src/lib/fixture.ts      — cdpTest fixture (cdpPage + agent)
src/lib/connection.ts    — CDP 连接管理
src/lib/agent-factory.ts — Midscene Agent 工厂
tests/<项目名>/<项目名>.spec.ts — 测试代码
```

## 运行

```bash
npx playwright test tests/<项目名>/
```

## 详细规则

- `.codebuddy/rules/` — 编码规范、代码生成、修复规则
- `.codebuddy/skills/` — 测试代码生成 Skill
