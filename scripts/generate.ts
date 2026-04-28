/**
 * CLI: 生成测试代码
 *
 * 使用方式：
 *   npx tsx scripts/generate.ts <项目名> --req "测试需求描述"
 *   npx tsx scripts/generate.ts <项目名> --req-file requirements.md
 *
 * 示例：
 *   npx tsx scripts/generate.ts my-app --req "测试登录功能，包括正确密码和错误密码"
 *   npx tsx scripts/generate.ts my-app --req-file tests/my-app/requirements.md --mode midscene-only
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { generateTest } from '../src/lib/test-generator.js';
import type { PageAnalysis } from '../src/lib/vlm-analyzer.js';

function parseArgs() {
  const args = process.argv.slice(2);

  if (args.length < 1 || args[0] === '--help' || args[0] === '-h') {
    console.log(`
用法: npx tsx scripts/generate.ts <项目名> [选项]

参数:
  项目名    与 analyze 步骤使用的项目名一致

选项:
  --req "..."              测试需求描述（自然语言）
  --req-file <path>        从文件读取测试需求
  --mode <mode>            代码模式: playwright-first (默认) | midscene-only
  --format <format>        输出格式: spec (默认) | standalone | both

示例:
  npx tsx scripts/generate.ts baidu --req "搜索关键词并验证结果"
  npx tsx scripts/generate.ts login --req-file requirements.md --format both
    `);
    process.exit(0);
  }

  const projectName = args[0];

  let testRequirements = '';
  const reqIdx = args.indexOf('--req');
  if (reqIdx !== -1 && args[reqIdx + 1]) {
    testRequirements = args[reqIdx + 1];
  }
  const reqFileIdx = args.indexOf('--req-file');
  if (reqFileIdx !== -1 && args[reqFileIdx + 1]) {
    const reqFilePath = path.resolve(args[reqFileIdx + 1]);
    if (!fs.existsSync(reqFilePath)) {
      console.error(`❌ 需求文件不存在: ${reqFilePath}`);
      process.exit(1);
    }
    testRequirements = fs.readFileSync(reqFilePath, 'utf-8');
  }

  if (!testRequirements) {
    console.error('❌ 请使用 --req 或 --req-file 提供测试需求');
    process.exit(1);
  }

  let mode: 'playwright-first' | 'midscene-only' = 'playwright-first';
  const modeIdx = args.indexOf('--mode');
  if (modeIdx !== -1 && args[modeIdx + 1]) {
    mode = args[modeIdx + 1] as typeof mode;
  }

  let outputFormat: 'spec' | 'standalone' | 'both' = 'spec';
  const formatIdx = args.indexOf('--format');
  if (formatIdx !== -1 && args[formatIdx + 1]) {
    outputFormat = args[formatIdx + 1] as typeof outputFormat;
  }

  return { projectName, testRequirements, mode, outputFormat };
}

async function main() {
  const { projectName, testRequirements, mode, outputFormat } = parseArgs();

  // 加载页面分析报告
  const analysisPath = path.resolve(process.cwd(), 'analysis', projectName, 'page-analysis.json');
  if (!fs.existsSync(analysisPath)) {
    console.error(`❌ 页面分析报告不存在: ${analysisPath}`);
    console.error(`   请先运行: npx tsx scripts/analyze.ts ${projectName} <URL>`);
    process.exit(1);
  }

  const pageAnalysis: PageAnalysis = JSON.parse(fs.readFileSync(analysisPath, 'utf-8'));

  console.log('━'.repeat(60));
  console.log('📝 测试代码生成');
  console.log('━'.repeat(60));
  console.log(`   项目: ${projectName}`);
  console.log(`   模式: ${mode}`);
  console.log(`   格式: ${outputFormat}`);
  console.log(`   需求: ${testRequirements.substring(0, 100)}${testRequirements.length > 100 ? '...' : ''}`);
  console.log(`   元素: ${pageAnalysis.elements.length} 个`);
  console.log('');

  try {
    const results = await generateTest({
      projectName,
      pageAnalysis,
      testRequirements,
      mode,
      outputFormat,
    });

    console.log('\n📂 生成的文件:');
    results.forEach((r) => {
      console.log(`   ${r.fileName} (策略: ${r.strategy})`);
      console.log(`   → ${r.filePath}`);
    });

    console.log(`\n下一步: npx tsx scripts/smart-test.ts ${projectName} --run-only`);
    console.log(`  或者: npx playwright test tests/${projectName}/`);
  } catch (err) {
    console.error('❌ 生成失败:', err);
    process.exitCode = 1;
  }
}

main();
