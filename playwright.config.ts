import { defineConfig } from '@playwright/test';
import 'dotenv/config';

const timeout = parseInt(process.env.TEST_TIMEOUT || '120000', 10);

export default defineConfig({
  testDir: './tests',
  timeout,
  expect: {
    timeout: 10000,
  },
  fullyParallel: false,  // Midscene 操作需要串行执行
  retries: 0,
  workers: 1,            // 单 worker，避免并发导致 CDP 冲突
  reporter: [
    ['list'],
    ['@midscene/web/playwright-reporter', { type: 'merged' }],
  ],
  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
});
