/**
 * CLI: 分析页面
 *
 * 使用方式：
 *   npx tsx scripts/analyze.ts <项目名> <URL> [--scroll] [--no-dom] [--context "测试需求"]
 *
 * 示例：
 *   npx tsx scripts/analyze.ts my-app https://example.com/login
 *   npx tsx scripts/analyze.ts my-app https://example.com --scroll --context "测试搜索功能"
 */
import { analyzePage } from '../src/lib/vlm-analyzer.js';

function parseArgs() {
  const args = process.argv.slice(2);

  if (args.length < 2 || args[0] === '--help' || args[0] === '-h') {
    console.log(`
用法: npx tsx scripts/analyze.ts <项目名> <URL> [选项]

参数:
  项目名    分析结果保存的目录名
  URL       目标页面地址

选项:
  --scroll           启用多屏滚动截图（默认只截首屏）
  --no-dom           不提取 DOM 快照
  --context "..."    提供测试需求上下文，帮助 VLM 聚焦分析

示例:
  npx tsx scripts/analyze.ts baidu https://www.baidu.com
  npx tsx scripts/analyze.ts login-page https://example.com/login --scroll --context "测试登录功能"
    `);
    process.exit(0);
  }

  const projectName = args[0];
  const url = args[1];
  const scroll = args.includes('--scroll');
  const extractDOM = !args.includes('--no-dom');

  let testContext: string | undefined;
  const contextIdx = args.indexOf('--context');
  if (contextIdx !== -1 && args[contextIdx + 1]) {
    testContext = args[contextIdx + 1];
  }

  return { projectName, url, scroll, extractDOM, testContext };
}

async function main() {
  const { projectName, url, scroll, extractDOM, testContext } = parseArgs();

  console.log('━'.repeat(60));
  console.log('🔍 VLM 页面分析');
  console.log('━'.repeat(60));
  console.log(`   项目: ${projectName}`);
  console.log(`   URL:  ${url}`);
  console.log(`   滚动: ${scroll ? '是' : '否'}`);
  console.log(`   DOM:  ${extractDOM ? '是' : '否'}`);
  if (testContext) console.log(`   上下文: ${testContext}`);
  console.log('');

  try {
    const analysis = await analyzePage(projectName, url, {
      scroll,
      extractDOM,
      testContext,
    });

    console.log('\n📊 分析摘要:');
    console.log(`   页面标题: ${analysis.title}`);
    console.log(`   页面描述: ${analysis.description}`);
    console.log(`   区域数量: ${analysis.regions.length}`);
    console.log(`   元素数量: ${analysis.elements.length}`);
    console.log(`   建议场景: ${analysis.suggestedTestScenarios.length}`);

    if (analysis.elements.length > 0) {
      console.log('\n🎯 识别到的交互元素:');
      analysis.elements.forEach((el, i) => {
        const selectorInfo = el.selectors.css || el.selectors.xpath || el.selectors.text || '(无)';
        console.log(`   ${i + 1}. [${el.type}] ${el.name} (${(el.confidence * 100).toFixed(0)}%) → ${selectorInfo}`);
      });
    }

    if (analysis.suggestedTestScenarios.length > 0) {
      console.log('\n💡 建议的测试场景:');
      analysis.suggestedTestScenarios.forEach((s, i) => {
        console.log(`   ${i + 1}. ${s}`);
      });
    }

    console.log(`\n✅ 分析结果已保存到: analysis/${projectName}/page-analysis.json`);
    console.log(`\n下一步: npx tsx scripts/generate.ts ${projectName} --req "你的测试需求"`);
  } catch (err) {
    console.error('❌ 分析失败:', err);
    process.exitCode = 1;
  }
}

main();
