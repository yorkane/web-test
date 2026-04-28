/**
 * PlaywrightAgent 工厂
 * 标准化 Midscene Agent 创建，统一配置
 */
import type { Page } from 'playwright';
import { PlaywrightAgent } from '@midscene/web/playwright';
import 'dotenv/config';

export interface AgentOptions {
  /** 页面导航后等待网络空闲的超时时间（毫秒），默认 5000 */
  waitForNavigationTimeout?: number;
  /** 操作后等待网络空闲的超时时间（毫秒），默认 3000 */
  waitForNetworkIdleTimeout?: number;
  /** 是否强制在同一标签页导航，默认 true */
  forceSameTabNavigation?: boolean;
  /** Agent 的上下文提示，帮助 AI 理解页面背景 */
  aiActContext?: string;
}

/**
 * 创建 PlaywrightAgent 实例
 * @param page - Playwright Page 实例
 * @param options - Agent 配置选项
 */
export function createAgent(page: Page, options?: AgentOptions): PlaywrightAgent {
  const agent = new PlaywrightAgent(page, {
    waitForNavigationTimeout: options?.waitForNavigationTimeout ?? 5000,
    waitForNetworkIdleTimeout: options?.waitForNetworkIdleTimeout ?? 3000,
    forceSameTabNavigation: options?.forceSameTabNavigation ?? true,
    aiActContext: options?.aiActContext,
    generateReport: process.env.MIDSCENE_GENERATE_REPORT !== 'false',
  });

  console.log('🤖 Midscene Agent 已创建');
  return agent;
}
