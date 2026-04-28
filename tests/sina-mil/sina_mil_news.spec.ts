import { cdpTest as test } from '../../src/lib/fixture.js';
import fs from 'fs';
import path from 'path';

test.describe('新浪军事新闻提取', () => {
  test('提取标题并分析伊朗新闻', async ({ cdpPage, agent }) => {
    test.setTimeout(120000); // 增加超时时间
    
    // 1. 导航到首页
    await cdpPage.goto('https://mil.news.sina.com.cn/', {
      waitUntil: 'domcontentloaded',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    });

    // 等待页面加载基本完成并稍微滚动以触发懒加载
    await cdpPage.waitForTimeout(2000);
    await cdpPage.evaluate(() => window.scrollBy(0, 1000));
    await cdpPage.waitForTimeout(1000);

    // 2. 使用原生 Playwright 获取所有新闻标题和链接
    // 新浪军事首页的新闻链接一般都在 a 标签里，我们需要抓取主要的列表
    const newsList = await cdpPage.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a'));
      const results: { title: string; url: string; content?: string }[] = [];
      
      for (const link of links) {
        const title = link.textContent?.trim() || '';
        const url = link.href || '';
        
        // 简单的过滤，只要有有意义的标题和以 http 开头的链接，并且在 news.sina.com.cn 域名下
        if (title.length > 5 && url.startsWith('http') && url.includes('sina.com.cn')) {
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

    // 3. 查找关于“伊朗”的新闻，如果有则打开并抓取内容
    for (const news of uniqueNews) {
      if (news.title.includes('伊朗')) {
        console.log(`发现伊朗新闻: ${news.title}, URL: ${news.url}`);
        try {
          const newPage = await cdpPage.context().newPage();
          await newPage.goto(news.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
          await newPage.waitForTimeout(2000);
          
          // 尝试获取正文内容，新浪正文一般在 .article 或 #artibody
          const content = await newPage.evaluate(() => {
            const articleNode = document.querySelector('.article') || document.querySelector('#artibody');
            return articleNode ? articleNode.textContent?.trim() || '' : '';
          });
          
          if (content) {
            news.content = content.substring(0, 500) + '...'; // 只保存前 500 字防止过长，或全保存
            // 此处按需求保存全部正文
            news.content = content; 
            console.log(`成功抓取正文，长度: ${content.length}`);
          } else {
            console.log('未找到正文容器');
            // 兜底策略: 如果找不到，用 Midscene 解析
            // 注意: Midscene API 绑定在 agent 上，我们需要传递 page 或直接使用 evaluate 兜底
            const bodyText = await newPage.evaluate(() => document.body.innerText);
            news.content = bodyText;
          }
          await newPage.close();
        } catch (e) {
          console.error(`抓取伊朗新闻失败: ${news.url}`, e);
        }
      }
    }

    // 4. 输出为 JSON 文件
    const outputDir = path.join(process.cwd(), 'tests/sina-mil');
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    const outputPath = path.join(outputDir, 'sina_mil_news.json');
    fs.writeFileSync(outputPath, JSON.stringify(uniqueNews, null, 2), 'utf-8');
    
    console.log(`数据已保存至: ${outputPath}`);
  });
});
