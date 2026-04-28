/**
 * VLM 页面分析器
 *
 * 核心职责：
 * 1. 连接远程浏览器，导航到目标 URL
 * 2. 截取页面截图（支持多屏滚动）
 * 3. 可选提取 DOM/Accessibility 快照
 * 4. 调用 VLM 分析页面结构
 * 5. 输出结构化的 PageAnalysis JSON
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Page } from 'playwright';
import { connectBrowser, disconnectBrowser } from './connection.js';
import { callVLM, extractJSON } from './llm-client.js';
import 'dotenv/config';

// ─── 类型定义 ───

export interface ElementSelector {
  css?: string;
  xpath?: string;
  text?: string;
  placeholder?: string;
  ariaLabel?: string;
  testId?: string;
}

export interface PageElement {
  name: string;
  type: 'input' | 'button' | 'link' | 'select' | 'checkbox' | 'radio' | 'textarea' | 'other';
  description: string;
  region: string;
  selectors: ElementSelector;
  confidence: number;
  interactionHint: string;
}

export interface PageRegion {
  name: string;
  description: string;
}

export interface PageAnalysis {
  url: string;
  title: string;
  description: string;
  timestamp: string;
  screenshots: string[];
  domSnapshotPath?: string;
  regions: PageRegion[];
  elements: PageElement[];
  suggestedTestScenarios: string[];
}

export interface AnalyzeOptions {
  /** 是否滚动截图（多屏拼接），默认 false */
  scroll?: boolean;
  /** 是否提取 DOM 快照辅助分析，默认 true */
  extractDOM?: boolean;
  /** 测试需求上下文（帮助 VLM 理解分析方向） */
  testContext?: string;
  /** 已有的 Page 实例（外部连接时传入） */
  page?: Page;
}

// ─── Prompt 加载 ───

function loadPromptTemplate(): string {
  const promptPath = path.resolve(process.cwd(), 'prompts/analyze-page.md');
  if (!fs.existsSync(promptPath)) {
    throw new Error(`Prompt 模板不存在: ${promptPath}`);
  }
  return fs.readFileSync(promptPath, 'utf-8');
}

// ─── 截图 ───

async function captureScreenshots(
  page: Page,
  outputDir: string,
  scroll: boolean,
): Promise<string[]> {
  const screenshotPaths: string[] = [];

  // 首屏截图
  const firstPath = path.join(outputDir, 'screenshot_0.png');
  const firstBuffer = await page.screenshot({ fullPage: false });
  fs.writeFileSync(firstPath, firstBuffer);
  screenshotPaths.push(firstPath);
  console.log('📸 首屏截图完成');

  if (scroll) {
    // 滚动截图：获取页面总高度，逐屏截图
    const viewportHeight = page.viewportSize()?.height || 768;
    const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    const screensToCapture = Math.min(Math.ceil(scrollHeight / viewportHeight), 5); // 最多5屏

    for (let i = 1; i < screensToCapture; i++) {
      await page.evaluate((y) => window.scrollTo(0, y), i * viewportHeight);
      await page.waitForTimeout(500); // 等待渲染
      const buf = await page.screenshot({ fullPage: false });
      const p = path.join(outputDir, `screenshot_${i}.png`);
      fs.writeFileSync(p, buf);
      screenshotPaths.push(p);
      console.log(`📸 第 ${i + 1} 屏截图完成`);
    }

    // 回到顶部
    await page.evaluate(() => window.scrollTo(0, 0));
  }

  return screenshotPaths;
}

// ─── DOM 快照 ───

async function extractDOMSnapshot(page: Page, outputDir: string): Promise<string> {
  console.log('🌳 提取 DOM 快照...');

  // 提取精简的页面结构（可交互元素）
  const snapshot = await page.evaluate(() => {
    const interactiveSelectors = 'a, button, input, select, textarea, [role="button"], [role="link"], [role="textbox"], [onclick], [data-testid]';
    const elements = document.querySelectorAll(interactiveSelectors);
    return Array.from(elements).map((el) => {
      const rect = el.getBoundingClientRect();
      return {
        tag: el.tagName.toLowerCase(),
        type: (el as HTMLInputElement).type || undefined,
        id: el.id || undefined,
        className: el.className?.toString().substring(0, 100) || undefined,
        text: el.textContent?.trim().substring(0, 50) || undefined,
        placeholder: (el as HTMLInputElement).placeholder || undefined,
        ariaLabel: el.getAttribute('aria-label') || undefined,
        testId: el.getAttribute('data-testid') || undefined,
        role: el.getAttribute('role') || undefined,
        href: (el as HTMLAnchorElement).href || undefined,
        rect: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) },
      };
    }).filter((e) => e.rect.w > 0 && e.rect.h > 0); // 过滤不可见元素
  });

  const snapshotStr = JSON.stringify(snapshot, null, 2);

  // 截断过长的快照
  const maxLen = 8000;
  const truncated = snapshotStr.length > maxLen
    ? snapshotStr.substring(0, maxLen) + '\n... (已截断)'
    : snapshotStr;

  const outputPath = path.join(outputDir, 'dom-snapshot.json');
  fs.writeFileSync(outputPath, snapshotStr);
  console.log(`🌳 DOM 快照已保存 (${(snapshotStr.length / 1024).toFixed(1)}KB, ${snapshot.length} 个元素)`);

  return truncated;
}

// ─── 主分析函数 ───

/**
 * 分析指定 URL 的页面
 * @param projectName 项目名称（用于存储分析结果）
 * @param url 目标页面 URL
 * @param options 分析选项
 * @returns 结构化的页面分析结果
 */
export async function analyzePage(
  projectName: string,
  url: string,
  options: AnalyzeOptions = {},
): Promise<PageAnalysis> {
  const { scroll = false, extractDOM = true, testContext } = options;

  // 创建输出目录
  const analysisDir = path.resolve(process.cwd(), 'analysis', projectName);
  const screenshotDir = path.join(analysisDir, 'screenshots');
  fs.mkdirSync(screenshotDir, { recursive: true });

  // 连接浏览器或使用已有 Page
  let page: Page;
  let browser: any = null;
  let shouldDisconnect = false;

  if (options.page) {
    page = options.page;
  } else {
    const conn = await connectBrowser();
    browser = conn.browser;
    page = conn.page;
    shouldDisconnect = true;
  }

  try {
    // 1. 导航到目标页面
    console.log(`🌐 导航到: ${url}`);
    await page.goto(url, {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });
    await page.waitForTimeout(2000); // 等待页面渲染稳定

    const pageTitle = await page.title();

    // 2. 截图
    const screenshots = await captureScreenshots(page, screenshotDir, scroll);

    // 3. DOM 快照
    let domSnapshot = '未提取 DOM 快照';
    if (extractDOM) {
      domSnapshot = await extractDOMSnapshot(page, analysisDir);
    }

    // 4. 构建 VLM Prompt
    let prompt = loadPromptTemplate();
    prompt = prompt.replace('{{DOM_SNAPSHOT}}', domSnapshot);
    prompt = prompt.replace('{{TEST_CONTEXT}}', testContext || '无特定需求，请全面分析页面');

    // 5. 读取首屏截图并调用 VLM
    console.log('🔮 调用 VLM 分析页面...');
    const screenshotBase64 = fs.readFileSync(screenshots[0]).toString('base64');
    const vlmResponse = await callVLM(prompt, screenshotBase64);

    // 6. 解析 VLM 返回
    console.log('📊 解析分析结果...');
    const parsed = extractJSON<Omit<PageAnalysis, 'url' | 'timestamp' | 'screenshots' | 'domSnapshotPath'>>(vlmResponse);

    // 7. 组装最终结果
    const analysis: PageAnalysis = {
      url,
      title: parsed.title || pageTitle,
      description: parsed.description || '',
      timestamp: new Date().toISOString(),
      screenshots,
      domSnapshotPath: extractDOM ? path.join(analysisDir, 'dom-snapshot.json') : undefined,
      regions: parsed.regions || [],
      elements: parsed.elements || [],
      suggestedTestScenarios: parsed.suggestedTestScenarios || [],
    };

    // 8. 保存分析结果
    const outputPath = path.join(analysisDir, 'page-analysis.json');
    fs.writeFileSync(outputPath, JSON.stringify(analysis, null, 2), 'utf-8');
    console.log(`✅ 页面分析完成，结果保存至: ${outputPath}`);
    console.log(`   识别到 ${analysis.elements.length} 个交互元素`);
    console.log(`   建议 ${analysis.suggestedTestScenarios.length} 个测试场景`);

    return analysis;
  } finally {
    if (shouldDisconnect && browser) {
      await disconnectBrowser(browser);
    }
  }
}
