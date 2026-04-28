/**
 * 测试代码生成器
 *
 * 基于页面分析报告 + 用户测试需求，调用 LLM 生成测试代码
 * 支持两种模式：
 * - playwright-first: 优先生成 Playwright 选择器代码，不可靠的用 Midscene 兜底
 * - midscene-only: 全部使用 Midscene AI 操作（兼容旧方式）
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { callLLM, extractCode } from './llm-client.js';
import type { PageAnalysis } from './vlm-analyzer.js';
import 'dotenv/config';

// ─── 类型定义 ───

export interface GenerateOptions {
  /** 项目名称 */
  projectName: string;
  /** 页面分析报告 */
  pageAnalysis: PageAnalysis;
  /** 测试需求描述 */
  testRequirements: string;
  /** 代码生成模式 */
  mode?: 'playwright-first' | 'midscene-only';
  /** 输出格式 */
  outputFormat?: 'spec' | 'standalone' | 'both';
}

export interface GeneratedTest {
  fileName: string;
  filePath: string;
  code: string;
  strategy: 'selector' | 'midscene' | 'hybrid';
}

// ─── Prompt 加载 ───

function loadGeneratePrompt(): string {
  const promptPath = path.resolve(process.cwd(), 'prompts/generate-test.md');
  if (!fs.existsSync(promptPath)) {
    throw new Error(`Prompt 模板不存在: ${promptPath}`);
  }
  return fs.readFileSync(promptPath, 'utf-8');
}

function loadFixPrompt(): string {
  const promptPath = path.resolve(process.cwd(), 'prompts/fix-selector.md');
  if (!fs.existsSync(promptPath)) {
    throw new Error(`Prompt 模板不存在: ${promptPath}`);
  }
  return fs.readFileSync(promptPath, 'utf-8');
}

// ─── 分析元素策略 ───

function analyzeStrategy(analysis: PageAnalysis): 'selector' | 'midscene' | 'hybrid' {
  if (analysis.elements.length === 0) return 'midscene';

  const avgConfidence =
    analysis.elements.reduce((sum, el) => sum + el.confidence, 0) / analysis.elements.length;

  if (avgConfidence >= 0.8) return 'selector';
  if (avgConfidence < 0.5) return 'midscene';
  return 'hybrid';
}

// ─── 代码生成 ───

/**
 * 根据分析报告和需求生成测试代码
 */
export async function generateTest(options: GenerateOptions): Promise<GeneratedTest[]> {
  const {
    projectName,
    pageAnalysis,
    testRequirements,
    mode = 'playwright-first',
    outputFormat = 'spec',
  } = options;

  const results: GeneratedTest[] = [];
  const strategy = mode === 'midscene-only' ? 'midscene' : analyzeStrategy(pageAnalysis);

  console.log(`📝 代码生成策略: ${strategy} (模式: ${mode})`);
  console.log(`   元素数量: ${pageAnalysis.elements.length}`);

  // 构建 Prompt
  let prompt = loadGeneratePrompt();
  prompt = prompt.replace('{{PAGE_ANALYSIS}}', JSON.stringify(pageAnalysis, null, 2));
  prompt = prompt.replace('{{TEST_REQUIREMENTS}}', testRequirements);

  // 如果是 Playwright Test 格式
  if (outputFormat === 'spec' || outputFormat === 'both') {
    console.log('🔧 生成 Playwright Test 格式...');

    const systemPrompt = `你是一个专业的 Playwright + Midscene 测试代码生成器。

## 核心原则：Playwright 优先
尽可能多使用 Playwright 原生 API，Midscene 仅用于语义断言和视觉验证。

## 严禁使用：
- waitForLoadState('networkidle') — 百度等复杂站点永远不完成
- .first(N) — Playwright 的 first() 不接受参数
- 不必要的 Midscene 操作（有选择器时不要用 aiTap/aiInput）

## 当前策略: ${strategy}
- selector: 全部用 Playwright 选择器（fill, click, keyboard.press, waitForURL, waitForSelector, expect + locator）
- hybrid: 高置信度用选择器，低置信度用 try/catch + Midscene 降级
- midscene: 全部用 Midscene AI 操作

## 正确的等待方式：
- 页面跳转：waitForURL(/pattern/, { timeout: 10000 })
- 元素出现：waitForSelector('#id', { timeout: 10000 })
- 断言等待：expect(locator).toBeVisible({ timeout: 5000 })

## 正确的数据提取方式：
- 全部文本：locator.allTextContents()
- 前N条：allTextContents().slice(0, N)
- 计数：locator.count()

## 代码格式：
- Playwright Test (.spec.ts) 格式
- import { cdpTest as test, expect } from '../../src/lib/fixture.js';
- 每个 test 函数接收 { cdpPage, agent } 参数
- cdpPage = Playwright Page, agent = Midscene PlaywrightAgent`;

    const llmResponse = await callLLM([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt },
    ]);

    const code = extractCode(llmResponse);
    const fileName = `${projectName}.spec.ts`;
    const filePath = path.resolve(process.cwd(), 'tests', projectName, fileName);

    // 确保目录存在
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, code, 'utf-8');

    results.push({ fileName, filePath, code, strategy });
    console.log(`✅ 已生成: ${filePath}`);
  }

  // 如果是独立脚本格式
  if (outputFormat === 'standalone' || outputFormat === 'both') {
    console.log('🔧 生成独立脚本格式...');

    const systemPrompt = `你是一个专业的 Playwright + Midscene 测试代码生成器。
当前策略: ${strategy}
生成独立脚本 (.standalone.ts) 格式的代码。
使用 connectBrowser() 和 createAgent() 手动管理连接。
import 路径:
  import { connectBrowser, disconnectBrowser } from '../../src/lib/connection.js';
  import { createAgent } from '../../src/lib/agent-factory.js';`;

    const llmResponse = await callLLM([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt },
    ]);

    const code = extractCode(llmResponse);
    const fileName = 'main.standalone.ts';
    const filePath = path.resolve(process.cwd(), 'tests', projectName, fileName);

    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, code, 'utf-8');

    results.push({ fileName, filePath, code, strategy });
    console.log(`✅ 已生成: ${filePath}`);
  }

  return results;
}

/**
 * 修复失败的测试代码
 * 将失败的选择器操作替换为 Midscene AI 操作
 */
export async function fixFailedTest(
  failedCode: string,
  errorMessage: string,
  pageAnalysis?: PageAnalysis,
): Promise<string> {
  console.log('🔧 修复失败的测试代码...');

  let prompt = loadFixPrompt();
  prompt = prompt.replace('{{FAILED_CODE}}', failedCode);
  prompt = prompt.replace('{{ERROR_MESSAGE}}', errorMessage);
  prompt = prompt.replace(
    '{{PAGE_ANALYSIS}}',
    pageAnalysis ? JSON.stringify(pageAnalysis, null, 2) : '无分析报告',
  );

  const llmResponse = await callLLM([
    {
      role: 'system',
      content: '你是一个 Playwright 测试修复专家。遵循最小修改原则：只修改导致失败的代码行。优先用 Playwright 方式修复（换选择器、改等待策略），只在 Playwright 完全无法解决时才用 Midscene 替代。直接输出修复后的完整 TypeScript 代码。',
    },
    { role: 'user', content: prompt },
  ]);

  return extractCode(llmResponse);
}
