/**
 * CLI: 智能测试（全流程）
 *
 * 支持两种模式：
 * 1. 全流程：分析 → 生成 → 运行 → 降级
 * 2. 仅运行：运行已有测试 → 降级
 *
 * 使用方式：
 *   # 全流程
 *   npx tsx scripts/smart-test.ts <项目名> <URL> --req "测试需求"
 *
 *   # 仅运行+降级
 *   npx tsx scripts/smart-test.ts <项目名> --run-only
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { analyzePage } from '../src/lib/vlm-analyzer.js';
import { generateTest } from '../src/lib/test-generator.js';
import { smartRun } from '../src/lib/smart-runner.js';
import type { PageAnalysis } from '../src/lib/vlm-analyzer.js';

function parseArgs() {
  const args = process.argv.slice(2);

  if (args.length < 1 || args[0] === '--help' || args[0] === '-h') {
    console.log(`
用法:
  # 全流程（分析 → 生成 → 运行 → 降级）
  npx tsx scripts/smart-test.ts <项目名> <URL> --req "测试需求"

  # 仅运行已有测试（运行 → 降级）
  npx tsx scripts/smart-test.ts <项目名> --run-only

参数:
  项目名    测试项目名称
  URL       目标页面地址（全流程模式必须）

选项:
  --req "..."              测试需求描述
  --req-file <path>        从文件读取测试需求
  --run-only               仅运行已有测试并降级
  --scroll                 分析时启用滚动截图
  --mode <mode>            代码模式: playwright-first | midscene-only
  --max-rounds <n>         最大降级轮次（默认 2）

示例:
  npx tsx scripts/smart-test.ts baidu https://www.baidu.com --req "搜索并验证结果"
  npx tsx scripts/smart-test.ts baidu --run-only
    `);
    process.exit(0);
  }

  const projectName = args[0];
  const runOnly = args.includes('--run-only');

  let url = '';
  if (!runOnly && args[1] && !args[1].startsWith('--')) {
    url = args[1];
  }

  let testRequirements = '';
  const reqIdx = args.indexOf('--req');
  if (reqIdx !== -1 && args[reqIdx + 1]) {
    testRequirements = args[reqIdx + 1];
  }
  const reqFileIdx = args.indexOf('--req-file');
  if (reqFileIdx !== -1 && args[reqFileIdx + 1]) {
    testRequirements = fs.readFileSync(path.resolve(args[reqFileIdx + 1]), 'utf-8');
  }

  if (!runOnly && (!url || !testRequirements)) {
    console.error('❌ 全流程模式需要提供 URL 和 --req');
    process.exit(1);
  }

  const scroll = args.includes('--scroll');

  let mode: 'playwright-first' | 'midscene-only' = 'playwright-first';
  const modeIdx = args.indexOf('--mode');
  if (modeIdx !== -1 && args[modeIdx + 1]) {
    mode = args[modeIdx + 1] as typeof mode;
  }

  let maxRounds = 2;
  const roundsIdx = args.indexOf('--max-rounds');
  if (roundsIdx !== -1 && args[roundsIdx + 1]) {
    maxRounds = parseInt(args[roundsIdx + 1], 10);
  }

  return { projectName, url, testRequirements, runOnly, scroll, mode, maxRounds };
}

async function main() {
  const config = parseArgs();

  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║' + '  🧪 Smart Test — 智能自动化测试                        '.substring(0, 58) + '║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log(`  项目: ${config.projectName}`);
  console.log(`  模式: ${config.runOnly ? '仅运行+降级' : '全流程'}`);
  console.log('');

  let pageAnalysis: PageAnalysis | undefined;

  if (!config.runOnly) {
    // ─── Phase 1: 分析页面 ───
    console.log('\n' + '▶'.repeat(3) + ' Phase 1: VLM 分析页面');
    console.log('─'.repeat(60));

    pageAnalysis = await analyzePage(config.projectName, config.url, {
      scroll: config.scroll,
      testContext: config.testRequirements,
    });

    // ─── Phase 2: 生成测试 ───
    console.log('\n' + '▶'.repeat(3) + ' Phase 2: 生成测试代码');
    console.log('─'.repeat(60));

    await generateTest({
      projectName: config.projectName,
      pageAnalysis,
      testRequirements: config.testRequirements,
      mode: config.mode,
      outputFormat: 'spec',
    });
  } else {
    // 尝试加载已有分析报告
    const analysisPath = path.resolve(
      process.cwd(),
      'analysis',
      config.projectName,
      'page-analysis.json',
    );
    if (fs.existsSync(analysisPath)) {
      pageAnalysis = JSON.parse(fs.readFileSync(analysisPath, 'utf-8'));
    }
  }

  // ─── Phase 3: 智能运行 ───
  console.log('\n' + '▶'.repeat(3) + ' Phase 3: 智能运行 & 降级');
  console.log('─'.repeat(60));

  const result = await smartRun({
    projectName: config.projectName,
    maxDegradeRounds: config.maxRounds,
    pageAnalysis,
  });

  // 最终状态
  if (result.failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('❌ Smart Test 执行异常:', err);
  process.exitCode = 1;
});
