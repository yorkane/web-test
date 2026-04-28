import { cdpTest as test, expect } from '../../src/lib/fixture.js';

test.describe('登录功能测试', () => {

  test('正确密码登录成功', async ({ cdpPage, agent }) => {
    // 1. 导航
    await cdpPage.goto('https://www.saucedemo.com/', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    // 2. 填写表单 [Playwright]
    await cdpPage.fill('#user-name', 'standard_user');
    await cdpPage.fill('#password', 'secret_sauce');
    await cdpPage.click('#login-button');

    // 3. 等待跳转 [Playwright]
    await cdpPage.waitForURL(/inventory/, { timeout: 10000 });

    // 4. 验证 [Playwright]
    await expect(cdpPage.locator('.inventory_list')).toBeVisible();
    const itemCount = await cdpPage.locator('.inventory_item').count();
    expect(itemCount).toBeGreaterThan(0);

    // 5. 语义验证 [Midscene]
    await agent.aiAssert('登录成功，页面显示了商品列表');
  });

  test('错误密码登录失败', async ({ cdpPage, agent }) => {
    await cdpPage.goto('https://www.saucedemo.com/', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    await cdpPage.fill('#user-name', 'standard_user');
    await cdpPage.fill('#password', 'wrong_password');
    await cdpPage.click('#login-button');

    // Playwright 断言
    await expect(cdpPage.locator('.error-message-container')).toBeVisible({ timeout: 5000 });
    const errorText = await cdpPage.locator('.error-message-container').textContent();
    expect(errorText).toContain('Username and password do not match');
  });

});
