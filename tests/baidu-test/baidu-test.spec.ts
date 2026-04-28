import { cdpTest as test, expect } from '../../src/lib/fixture.js';

test.describe('百度搜索功能测试', () => {

  test('搜索关键词并验证结果', async ({ cdpPage, agent }) => {
    // 1. 导航到百度首页
    // 使用 domcontentloaded 避免等待网络空闲，防止复杂站点超时
    await cdpPage.goto('https://www.baidu.com', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    // 2. 输入搜索关键词
    // 优先使用页面分析报告中的高置信度选择器 #chat-textarea
    const searchInput = cdpPage.locator('#chat-textarea');
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill('Playwright 自动化测试');

    // 3. 触发搜索
    // 根据测试需求，使用回车键触发搜索
    await cdpPage.keyboard.press('Enter');

    // 4. 等待搜索结果页加载
    // 等待 URL 变化到搜索结果页模式
    await cdpPage.waitForURL(/\/s\?/, { timeout: 10000 });
    // 等待搜索结果容器出现，确保页面内容已渲染
    await cdpPage.waitForSelector('#content_left', { timeout: 10000 });

    // 5. 验证搜索结果数量
    // 使用 Playwright 原生 count() 方法获取结果数量
    const resultLocator = cdpPage.locator('.c-container');
    const resultCount = await resultLocator.count();
    expect(resultCount).toBeGreaterThan(3);

    // 6. 提取前 3 条搜索结果标题
    // 使用 allTextContents() 获取所有标题文本，然后 slice 截取前 3 条
    // 禁止使用 .first(N)，此处使用原生数组操作
    const titleLocators = cdpPage.locator('h3 a');
    const allTitles = await titleLocators.allTextContents();
    const top3Titles = allTitles.slice(0, 3);
    expect(top3Titles.length).toBe(3);
    console.log('前 3 条搜索结果标题:', top3Titles);

    // 7. 验证分页组件存在
    // 使用 Playwright expect 验证分页元素可见性
    const paginationLocator = cdpPage.locator('#page');
    await expect(paginationLocator).toBeVisible({ timeout: 5000 });

    // 8. 语义断言
    // 仅在需要理解页面语义时使用 Midscene，验证搜索结果相关性
    await agent.aiAssert('搜索结果与关键词 Playwright 自动化测试 相关，页面显示了正常的搜索结果列表');
  });

});