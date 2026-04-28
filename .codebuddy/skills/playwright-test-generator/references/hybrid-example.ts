import { cdpTest as test, expect } from '../../src/lib/fixture.js';

test.describe('电商搜索测试（混合降级）', () => {

  test('搜索商品并提取信息', async ({ cdpPage, agent }) => {
    // 1. 导航
    await cdpPage.goto('https://shop.example.com', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    // 2. 输入搜索词 [L2 — try/catch 降级]
    try {
      await cdpPage.fill('input[name="search"]', '手机壳', { timeout: 3000 });
      await cdpPage.click('button[type="submit"]', { timeout: 3000 });
    } catch {
      await agent.aiInput('手机壳', '搜索框');
      await agent.aiTap('搜索按钮');
    }

    // 3. 等待结果 [Playwright]
    await cdpPage.waitForSelector('.product-list', { timeout: 10000 });

    // 4. Playwright 断言
    const productCount = await cdpPage.locator('.product-card').count();
    expect(productCount).toBeGreaterThan(0);

    // 5. Midscene 语义提取 [L3 — DOM 结构不确定时]
    const products = await agent.aiQuery<Array<{ name: string; price: string }>>(
      '{name: string, price: string}[], 获取前3个商品的名称和价格',
    );
    console.log('商品列表:', products);
    expect(products?.length).toBeGreaterThan(0);
  });

});
