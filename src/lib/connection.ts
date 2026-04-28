/**
 * CDP 连接管理器
 * 封装 Playwright connectOverCDP 逻辑，所有配置从 .env 读取
 * 自动从 /json/version 解析正确的 WebSocket 调试器地址
 */
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import 'dotenv/config';

export interface BrowserConnection {
  browser: Browser;
  context: BrowserContext;
  page: Page;
}

/**
 * 从 CDP 端点的 /json/version 获取真实的 webSocketDebuggerUrl
 * CDP 代理通常在 HTTPS 端口暴露 HTTP API，但 WebSocket 可能在不同端口
 */
async function resolveWsEndpoint(baseEndpoint: string): Promise<string> {
  // 将 wss:// 或 ws:// 转换为 https:// 或 http:// 以访问 /json/version
  let httpUrl = baseEndpoint
    .replace(/^wss:\/\//, 'https://')
    .replace(/^ws:\/\//, 'http://');

  // 移除末尾的路径部分，只保留 host
  const urlObj = new URL(httpUrl);
  httpUrl = `${urlObj.protocol}//${urlObj.host}/json/version`;

  console.log('🔍 正在查询 CDP 版本信息:', httpUrl);

  const response = await fetch(httpUrl);
  if (!response.ok) {
    throw new Error(`无法获取 CDP 版本信息: HTTP ${response.status}`);
  }

  const data = await response.json() as { webSocketDebuggerUrl?: string };
  let wsUrl = data.webSocketDebuggerUrl;

  if (!wsUrl) {
    throw new Error('/json/version 中未找到 webSocketDebuggerUrl');
  }

  // 解析返回的 WS URL，只提取路径部分
  const returnedParsed = new URL(wsUrl.replace(/^ws/, 'http'));
  const wsPath = returnedParsed.pathname; // e.g. /devtools/browser/xxx

  // 保留原始端点的 protocol + host，拼接返回的路径
  const originalParsed = new URL(baseEndpoint.replace(/^ws/, 'http'));
  const protocol = baseEndpoint.startsWith('wss://') ? 'wss://' : 'ws://';
  wsUrl = `${protocol}${originalParsed.host}${wsPath}`;

  return wsUrl;
}

/**
 * 通过 CDP WebSocket 连接远程浏览器
 * 自动从 /json/version 解析正确的 WebSocket 地址
 * @param endpoint - 可选，覆盖 .env 中的 CDP_ENDPOINT
 * @returns 浏览器连接对象 { browser, context, page }
 */
export async function connectBrowser(endpoint?: string): Promise<BrowserConnection> {
  const cdpEndpoint = endpoint || process.env.CDP_ENDPOINT;

  if (!cdpEndpoint) {
    console.error('❌ CDP_ENDPOINT 环境变量未配置');
    console.log('请在 .env 文件中设置 CDP_ENDPOINT，例如：');
    console.log('CDP_ENDPOINT=wss://your-cdp-endpoint.example.com/');
    process.exit(1);
  }

  console.log('🔌 正在连接远程浏览器...');
  console.log('   CDP 地址:', cdpEndpoint);

  // 自动解析真实的 WebSocket URL
  let wsUrl: string;
  try {
    wsUrl = await resolveWsEndpoint(cdpEndpoint);
    console.log('   解析到 WS:', wsUrl);
  } catch (err) {
    console.warn('⚠️ 无法自动解析 WS 地址，使用原始地址:', (err as Error).message);
    wsUrl = cdpEndpoint;
  }

  const browser = await chromium.connectOverCDP(wsUrl);
  console.log('✅ 已连接远程浏览器');

  // 获取已有的 context 和 page，如果没有则创建新的
  const context = browser.contexts()[0] || await browser.newContext();
  const page = context.pages()[0] || await context.newPage();

  // 设置视口大小
  const width = parseInt(process.env.VIEWPORT_WIDTH || '1280', 10);
  const height = parseInt(process.env.VIEWPORT_HEIGHT || '768', 10);
  await page.setViewportSize({ width, height });
  page
  return { browser, context, page };
}

/**
 * 在已有连接中打开新页面
 */
export async function newPage(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  const width = parseInt(process.env.VIEWPORT_WIDTH || '1280', 10);
  const height = parseInt(process.env.VIEWPORT_HEIGHT || '768', 10);
  await page.setViewportSize({ width, height });
  return page;
}

/**
 * 断开浏览器连接（不关闭远程浏览器）
 */
export async function disconnectBrowser(browser: Browser): Promise<void> {
  try {
    // CDP 模式下 close() 只断开连接，不会关闭远程浏览器
    await browser.close();
    console.log('🔌 已断开浏览器连接');
  } catch (err) {
    console.warn('⚠️ 断开连接时出现警告:', (err as Error).message);
  }
}
