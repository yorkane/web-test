import { cdpTest as test, expect } from '../../src/lib/fixture.js';

test.describe('百度搜索功能验证', () => {

  test('搜索关键词并验证结果', async ({ cdpPage, agent }) => {
    // 1. 导航
    await cdpPage.goto('https://www.baidu.com', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    // 2. 输入关键词 [Playwright — 选择器降级]
    try {
      await cdpPage.fill('#kw', '测试关键词', { timeout: 3000 });
    } catch {
      await cdpPage.fill('#chat-textarea', '测试关键词', { timeout: 3000 });
    }

    // 3. 触发搜索 [Playwright]
    await cdpPage.keyboard.press('Enter');

    // 4. 等待结果页 [Playwright — waitForURL + waitForSelector]
    await cdpPage.waitForURL(/\/s\?/, { timeout: 15000 });
    await cdpPage.waitForSelector('#content_left', { timeout: 10000 });

    // 5. 验证结果数量 [Playwright — locator.count()]
    const resultCount = await cdpPage.locator('.c-container').count();
    expect(resultCount).toBeGreaterThan(3);

    // 6. 提取标题 [Playwright — allTextContents + slice]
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
