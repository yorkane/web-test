/**
 * Playwright Test Fixture
 * 为 Playwright Test 提供自动 CDP 连接和 Midscene Agent 注入
 *
 * 使用方式：
 *   import { test } from '../../src/lib/fixture';
 *   test('测试名称', async ({ page, agent, ai, aiQuery }) => { ... });
 */
import { test as base } from '@playwright/test';
import { chromium, type Browser } from 'playwright';
import { PlaywrightAgent } from '@midscene/web/playwright';
import type { PlayWrightAiFixtureType } from '@midscene/web/playwright';
import { PlaywrightAiFixture } from '@midscene/web/playwright';
import 'dotenv/config';

/**
 * 方式一：使用 Midscene 官方 Fixture（推荐用于标准页面测试）
 * 提供 ai, aiQuery, aiAssert, aiTap, aiInput, aiScroll, aiWaitFor 等
 */
export const test = base.extend<PlayWrightAiFixtureType>(
  PlaywrightAiFixture({
    waitForNetworkIdleTimeout: 3000,
    generateReport: process.env.MIDSCENE_GENERATE_REPORT !== 'false',
  }),
);

/**
 * 方式二：自定义 Fixture，自动通过 CDP 连接远程浏览器
 * 适用于需要控制远程浏览器的场景
 */
export type CdpFixtures = {
  cdpBrowser: Browser;
  cdpPage: import('playwright').Page;
  agent: PlaywrightAgent;
};

export const cdpTest = base.extend<CdpFixtures>({
  cdpBrowser: async ({}, use) => {
    const endpoint = process.env.CDP_ENDPOINT;
    if (!endpoint) {
      throw new Error('CDP_ENDPOINT 环境变量未配置，请在 .env 中设置');
    }
    // 通过 /json/version 解析真实的 WebSocket 地址
    let wsUrl = endpoint;
    try {
      let httpUrl = endpoint.replace(/^wss:\/\//, 'https://').replace(/^ws:\/\//, 'http://');
      const urlObj = new URL(httpUrl);
      httpUrl = `${urlObj.protocol}//${urlObj.host}/json/version`;
      const resp = await fetch(httpUrl);
      const data = await resp.json() as { webSocketDebuggerUrl?: string };
      if (data.webSocketDebuggerUrl) {
        const parsed = new URL(data.webSocketDebuggerUrl.replace(/^ws/, 'http'));
        const orig = new URL(endpoint.replace(/^ws/, 'http'));
        const proto = endpoint.startsWith('wss://') ? 'wss://' : 'ws://';
        wsUrl = `${proto}${orig.host}${parsed.pathname}`;
      }
    } catch { /* 解析失败则使用原始地址 */ }
    const browser = await chromium.connectOverCDP(wsUrl);
    await use(browser);
    await browser.close();
  },

  cdpPage: async ({ cdpBrowser }, use) => {
    const context = cdpBrowser.contexts()[0] || await cdpBrowser.newContext();
    const page = await context.newPage();
    const width = parseInt(process.env.VIEWPORT_WIDTH || '1280', 10);
    const height = parseInt(process.env.VIEWPORT_HEIGHT || '768', 10);
    await page.setViewportSize({ width, height });
    await use(page);
    await page.close();
  },

  agent: async ({ cdpPage }, use) => {
    const agent = new PlaywrightAgent(cdpPage, {
      waitForNavigationTimeout: 5000,
      waitForNetworkIdleTimeout: 3000,
      forceSameTabNavigation: true,
      generateReport: process.env.MIDSCENE_GENERATE_REPORT !== 'false',
    });
    await use(agent);
    await agent.destroy();
  },
});

export { expect } from '@playwright/test';
