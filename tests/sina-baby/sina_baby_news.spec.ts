import { cdpTest as test } from '../../src/lib/fixture.js';
import fs from 'fs';
import path from 'path';

test.describe('新浪育儿新闻提取', () => {
  test('分析所有的新闻标题，分析和育儿补贴相关的内容', async ({ cdpPage, agent }) => {
    test.setTimeout(120000); // 增加超时时间
    
    // 1. 导航到首页
    await cdpPage.goto('https://baby.sina.com.cn/', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    // 等待页面加载基本完成并稍微滚动以触发懒加载
    await cdpPage.waitForTimeout(2000);
    for (let i = 0; i < 5; i++) {
        await cdpPage.evaluate(() => window.scrollBy(0, 1500));
        await cdpPage.waitForTimeout(1000);
    }

    // 2. 使用原生 Playwright 获取所有新闻标题和链接
    const newsList = await cdpPage.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a'));
      const results: { title: string; url: string }[] = [];
      
      for (const link of links) {
        const title = link.textContent?.trim() || '';
        const url = link.href || '';
        
        // 简单的过滤，只要有有意义的标题和以 http 开头的链接
        if (title.length > 5 && url.startsWith('http')) {
          results.push({ title, url });
        }
      }
      return results;
    });

    // 去重
    const uniqueNews = [];
    const seen = new Set();
    for (const item of newsList) {
      if (!seen.has(item.url)) {
        seen.add(item.url);
        uniqueNews.push(item);
      }
    }

    console.log(`共获取到 ${uniqueNews.length} 条新闻`);

    // 3. 查找关于“育儿补贴”或相关的新闻
    const targetNews = [];
    const moneyKeywords = ['补贴', '补助', '真金白银', '津贴', '发钱', '奖励'];
    const babyKeywords = ['育儿', '生育', '二孩', '三孩', '多孩', '孕', '育', '婴', '托育'];

    for (const news of uniqueNews) {
      const hasMoney = moneyKeywords.some(k => news.title.includes(k));
      const hasBaby = babyKeywords.some(k => news.title.includes(k));
      
      if ((hasMoney && hasBaby) || news.title.includes('育儿补贴')) {
         targetNews.push(news);
      }
    }
    
    // 打印出来以便调试
    console.log(`找到 ${targetNews.length} 条相关新闻:`);
    targetNews.forEach(news => console.log(news.title));

    // 如果原生查找失败，可以使用 agent 兜底分析
    if (targetNews.length === 0) {
        console.log('未通过简单文本匹配找到目标新闻，使用 Agent 分析页面内容...');
        try {
            const aiResults = await agent.aiQuery(
                '提取页面上所有和“育儿补贴”或者“生育补贴”相关的新闻标题和链接，返回一个对象数组，每个对象包含 title 和 url。'
            );
            if (aiResults && Array.isArray(aiResults)) {
                targetNews.push(...aiResults);
            }
        } catch (e) {
            console.error('Agent 分析失败', e);
        }
    }

    // 4. 输出为 JSON 文件
    const outputDir = path.join(process.cwd(), 'tests/sina-baby');
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    const outputPath = path.join(outputDir, 'sina_baby_news.json');
    fs.writeFileSync(outputPath, JSON.stringify(targetNews, null, 2), 'utf-8');
    
    console.log(`数据已保存至: ${outputPath}`);
  });
});
