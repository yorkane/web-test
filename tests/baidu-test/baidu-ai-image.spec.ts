import { cdpTest as test, expect } from '../../src/lib/fixture.js';
import fs from 'fs';

test.describe('百度AI生图测试', () => {
  test('生成并下载赛博朋克风格的功夫熊猫图片', async ({ cdpPage, agent }) => {
    test.setTimeout(240000); 

    console.log('1. 导航到百度聊天');
    await cdpPage.goto('https://chat.baidu.com/?enter_type=chat_url', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    console.log('2. 等待并点击 AI生图');
    await cdpPage.waitForTimeout(5000);
    const aiImageBtn = cdpPage.locator('text=AI生图');
    await aiImageBtn.click();

    console.log('3. 风格选择赛博朋克');
    await cdpPage.waitForTimeout(3000);
    const cyberpunkBtn = cdpPage.locator('.draw-style-content-item-text').filter({ hasText: '赛博朋克' });
    if (await cyberpunkBtn.isVisible()) {
        await cyberpunkBtn.click();
    } else {
        await agent.aiAction('点击"赛博朋克"风格选项');
    }

    console.log('4. 输入关键词并发送');
    const editor = cdpPage.locator('#ci-editor');
    if (await editor.isVisible()) {
        await editor.fill('');
        await cdpPage.waitForTimeout(500);
        await editor.fill('画一只抱着烤鸭的功夫熊猫');
        await cdpPage.waitForTimeout(1000);
        await cdpPage.keyboard.press('Enter');
    } else {
        const fallbackEditor = cdpPage.locator('#chat-textarea');
        await fallbackEditor.fill('画一只抱着烤鸭的功夫熊猫');
        await cdpPage.keyboard.press('Enter');
    }

    console.log('5. 等待4张图输出完成');
    await agent.aiWaitFor('页面上生成了4张包含熊猫的图片', { timeout: 120000 });

    console.log('6. 选择第二张修图');
    // 使用原生的 data-index="1" 定位第二张图片，last() 确保是最新的生成结果
    const secondImage = cdpPage.locator('#image-generate [data-index="1"]').last();
    await secondImage.waitFor({ state: 'visible', timeout: 30000 });
    await secondImage.click();
    
    console.log('7. 在右侧的大图区域 点击变清晰');
    await cdpPage.waitForTimeout(3000);
    const clearBtn = cdpPage.getByText('变清晰');
    if (await clearBtn.isVisible()) {
        await clearBtn.click();
    } else {
        await agent.aiAction('点击右侧大图区域的"变清晰"按钮');
    }
    
    console.log('8. 等待变清晰处理完成');
    await cdpPage.waitForTimeout(10000); 
    await agent.aiWaitFor('变清晰处理完成', { timeout: 90000 });

    console.log('9. 点击图片下载');
    const downloadBtn = cdpPage.getByText('下载');
    if (await downloadBtn.isVisible()) {
        await downloadBtn.click();
    } else {
        await agent.aiAction('点击右侧面板的下载图标或按钮');
    }
    await cdpPage.waitForTimeout(5000);
    
    console.log('测试结束');
  });
});
