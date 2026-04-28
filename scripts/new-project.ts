/**
 * 新测试项目脚手架
 *
 * 使用方式：
 *   npx tsx scripts/new-project.ts <项目名称>
 *
 * 示例：
 *   npx tsx scripts/new-project.ts my-webapp
 *   → 创建 tests/my-webapp/ 目录和模板文件
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

const projectName = process.argv[2];

if (!projectName) {
  console.error('❌ 请指定项目名称');
  console.log('用法: npx tsx scripts/new-project.ts <项目名称>');
  console.log('示例: npx tsx scripts/new-project.ts my-webapp');
  process.exit(1);
}

// 验证项目名
if (!/^[a-zA-Z0-9_-]+$/.test(projectName)) {
  console.error('❌ 项目名称只能包含字母、数字、下划线和连字符');
  process.exit(1);
}

const projectDir = path.resolve('tests', projectName);

if (fs.existsSync(projectDir)) {
  console.error(`❌ 项目目录已存在: ${projectDir}`);
  process.exit(1);
}

// 创建目录
fs.mkdirSync(projectDir, { recursive: true });

// 生成 spec 模板
const specContent = `/**
 * ${projectName} - 自动化测试
 *
 * 运行方式：npx playwright test tests/${projectName}/
 */
import { cdpTest as test, expect } from '../../src/lib/fixture.js';

test.describe('${projectName} 测试套件', () => {

  test('示例测试用例', async ({ page, agent }) => {
    // 1. 导航到目标页面
    await page.goto('https://example.com', {
      waitUntil: 'domcontentloaded',
    });

    // 2. 执行 AI 操作
    // await agent.aiAct('描述你要执行的操作');

    // 3. 等待状态
    // await agent.aiWaitFor('描述你等待的页面状态');

    // 4. 提取数据
    // const data = await agent.aiQuery<{ title: string }>('{title: string}, 获取页面标题');

    // 5. 断言验证
    // await agent.aiAssert('描述你期望的页面状态');

    console.log('✅ 测试通过');
  });

});
`;

// 生成独立脚本模板
const standaloneContent = `/**
 * ${projectName} - 独立脚本
 *
 * 运行方式：npx tsx tests/${projectName}/main.standalone.ts
 */
import { connectBrowser, disconnectBrowser } from '../../src/lib/connection.js';
import { createAgent } from '../../src/lib/agent-factory.js';

async function main() {
  const { browser, page } = await connectBrowser();

  try {
    // 1. 导航
    await page.goto('https://example.com', { waitUntil: 'domcontentloaded' });

    // 2. 创建 Agent
    const agent = createAgent(page);

    // 3. 执行操作
    // await agent.aiAct('描述你要执行的操作');

    // 4. 提取数据
    // const data = await agent.aiQuery('描述你要提取的数据');

    // 5. 验证
    // await agent.aiAssert('描述你期望的结果');

    console.log('✅ 脚本执行完成');
    await agent.destroy();
  } catch (err) {
    console.error('❌ 执行失败:', err);
    process.exitCode = 1;
  } finally {
    await disconnectBrowser(browser);
  }
}

main();
`;

fs.writeFileSync(path.join(projectDir, `${projectName}.spec.ts`), specContent);
fs.writeFileSync(path.join(projectDir, 'main.standalone.ts'), standaloneContent);

console.log(`✅ 项目创建成功: ${projectDir}`);
console.log('');
console.log('📁 生成的文件:');
console.log(`   tests/${projectName}/${projectName}.spec.ts    - Playwright Test 格式`);
console.log(`   tests/${projectName}/main.standalone.ts       - 独立脚本格式`);
console.log('');
console.log('🚀 运行测试:');
console.log(`   npx playwright test tests/${projectName}/`);
console.log(`   npx tsx tests/${projectName}/main.standalone.ts`);
