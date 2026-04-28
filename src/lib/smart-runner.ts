/**
 * 智能测试运行器
 *
 * 核心逻辑：
 * 1. 运行 Playwright 测试
 * 2. 收集失败的用例和错误信息
 * 3. 调用 LLM 修复失败代码（替换选择器为 Midscene AI 操作）
 * 4. 重新运行修复后的测试
 * 5. 输出最终报告
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { execSync } from 'node:child_process';
import { fixFailedTest } from './test-generator.js';
import type { PageAnalysis } from './vlm-analyzer.js';
import 'dotenv/config';

// ─── 类型定义 ───

export interface TestCaseResult {
  name: string;
  file: string;
  status: 'pass' | 'fail' | 'degraded';
  originalError?: string;
  duration: number;
}

export interface SmartRunResult {
  totalTests: number;
  passed: number;
  failed: number;
  degraded: number;
  results: TestCaseResult[];
  fixedFiles: string[];
}

export interface SmartRunOptions {
  /** 项目名称 */
  projectName: string;
  /** 最大降级重试轮次 */
  maxDegradeRounds?: number;
  /** 页面分析报告（用于辅助修复） */
  pageAnalysis?: PageAnalysis;
}

// ─── 运行 Playwright 测试 ───

interface PlaywrightRunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  passed: string[];
  failed: Array<{ name: string; error: string }>;
}

function runPlaywrightTest(projectName: string): PlaywrightRunResult {
  const testDir = path.resolve(process.cwd(), 'tests', projectName);
  const specFiles = fs
    .readdirSync(testDir)
    .filter((f) => f.endsWith('.spec.ts'));

  if (specFiles.length === 0) {
    throw new Error(`未找到测试文件: ${testDir}/*.spec.ts`);
  }

  console.log(`🏃 运行测试: tests/${projectName}/`);

  // 使用文件保存 JSON 报告，避免 stdout 被其他输出干扰
  const jsonReportPath = path.resolve(process.cwd(), 'analysis', projectName, 'playwright-report.json');
  fs.mkdirSync(path.dirname(jsonReportPath), { recursive: true });

  let stdout = '';
  let stderr = '';
  let exitCode = 0;

  try {
    stdout = execSync(
      `npx playwright test "tests/${projectName}/" --reporter=json`,
      {
        cwd: process.cwd(),
        encoding: 'utf-8',
        timeout: parseInt(process.env.TEST_TIMEOUT || '120000', 10) * 2,
        env: {
          ...process.env,
          FORCE_COLOR: '0',
          PLAYWRIGHT_JSON_OUTPUT_NAME: jsonReportPath,
        },
      },
    );
  } catch (err: any) {
    exitCode = err.status || 1;
    stdout = err.stdout || '';
    stderr = err.stderr || '';
  }

  // 解析 JSON 报告
  const passed: string[] = [];
  const failed: Array<{ name: string; error: string }> = [];

  // 优先从文件读取 JSON 报告
  let jsonStr = '';
  if (fs.existsSync(jsonReportPath)) {
    jsonStr = fs.readFileSync(jsonReportPath, 'utf-8');
  } else {
    // 备用：从 stdout 提取 JSON
    jsonStr = stdout;
  }

  try {
    // 找到第一个 { 开始的位置（跳过 npm warn 等噪音）
    const jsonStart = jsonStr.indexOf('{');
    if (jsonStart === -1) throw new Error('无法找到 JSON 起始位置');
    const cleanJson = jsonStr.substring(jsonStart);

    const jsonReport = JSON.parse(cleanJson);
    const processSuites = (suites: any[]) => {
      for (const suite of suites || []) {
        // 递归处理嵌套 suites（describe 块）
        if (suite.suites?.length) {
          processSuites(suite.suites);
        }
        for (const spec of suite.specs || []) {
          for (const test of spec.tests || []) {
            const testName = spec.title;
            if (test.status === 'expected') {
              passed.push(testName);
            } else {
              const errorMsg =
                test.results?.[0]?.error?.message ||
                test.results?.[0]?.error?.snippet ||
                `状态: ${test.status}`;
              failed.push({ name: testName, error: errorMsg });
            }
          }
        }
      }
    };
    processSuites(jsonReport.suites || []);
  } catch {
    // JSON 解析失败，从输出中提取失败信息
    if (exitCode !== 0) {
      const combinedOutput = stdout + '\n' + stderr;
      // 尝试从 list reporter 格式中提取
      const failMatch = combinedOutput.match(/(\d+) failed/);
      const passMatch = combinedOutput.match(/(\d+) passed/);
      if (failMatch) {
        failed.push({
          name: '(从输出提取)',
          error: combinedOutput.substring(0, 3000),
        });
      }
    }
  }

  return { exitCode, stdout, stderr, passed, failed };
}

// ─── 智能运行 ───

/**
 * 智能运行测试
 * 先运行纯 Playwright，失败的用例自动降级到 Midscene 重试
 */
export async function smartRun(options: SmartRunOptions): Promise<SmartRunResult> {
  const { projectName, maxDegradeRounds = 2, pageAnalysis } = options;

  const testDir = path.resolve(process.cwd(), 'tests', projectName);
  const fixedFiles: string[] = [];
  let totalRounds = 0;

  console.log('━'.repeat(60));
  console.log(`🧪 智能测试: ${projectName}`);
  console.log('━'.repeat(60));

  // ─── 第一轮：运行原始测试 ───
  console.log('\n📋 第 1 轮：运行原始测试');
  let runResult = runPlaywrightTest(projectName);

  if (runResult.exitCode === 0 && runResult.failed.length === 0) {
    console.log('\n🎉 所有测试通过！');
    return {
      totalTests: runResult.passed.length,
      passed: runResult.passed.length,
      failed: 0,
      degraded: 0,
      results: runResult.passed.map((name) => ({
        name,
        file: '',
        status: 'pass' as const,
        duration: 0,
      })),
      fixedFiles: [],
    };
  }

  console.log(`\n⚠️ ${runResult.failed.length} 个测试失败，${runResult.passed.length} 个通过`);
  runResult.failed.forEach((f) => {
    console.log(`   ❌ ${f.name}: ${f.error.substring(0, 100)}...`);
  });

  // ─── 降级轮次 ───
  while (runResult.failed.length > 0 && totalRounds < maxDegradeRounds) {
    totalRounds++;
    console.log(`\n📋 第 ${totalRounds + 1} 轮：修复并重试`);

    // 读取所有 spec 文件并修复
    const specFiles = fs.readdirSync(testDir).filter((f) => f.endsWith('.spec.ts'));

    for (const specFile of specFiles) {
      const specPath = path.join(testDir, specFile);
      const originalCode = fs.readFileSync(specPath, 'utf-8');

      // 收集该文件相关的错误
      const errorMessages = runResult.failed.map((f) => f.error).join('\n---\n');

      // 调用 LLM 修复
      const fixedCode = await fixFailedTest(originalCode, errorMessages, pageAnalysis);

      if (fixedCode !== originalCode) {
        // 备份原文件
        const backupPath = specPath.replace('.spec.ts', `.spec.v${totalRounds}.bak.ts`);
        fs.writeFileSync(backupPath, originalCode, 'utf-8');

        // 写入修复后的代码
        fs.writeFileSync(specPath, fixedCode, 'utf-8');
        fixedFiles.push(specPath);
        console.log(`   🔧 已修复: ${specFile} (原文件备份为 ${path.basename(backupPath)})`);
      }
    }

    // 重新运行
    runResult = runPlaywrightTest(projectName);

    if (runResult.exitCode === 0 && runResult.failed.length === 0) {
      console.log('\n🎉 降级修复后所有测试通过！');
      break;
    }
  }

  // ─── 汇总结果 ───
  const results: TestCaseResult[] = [
    ...runResult.passed.map((name) => ({
      name,
      file: '',
      status: 'pass' as const,
      duration: 0,
    })),
    ...runResult.failed.map((f) => ({
      name: f.name,
      file: '',
      status: 'fail' as const,
      originalError: f.error,
      duration: 0,
    })),
  ];

  const degradedCount = fixedFiles.length > 0 ? runResult.passed.length : 0;

  const summary: SmartRunResult = {
    totalTests: runResult.passed.length + runResult.failed.length,
    passed: runResult.passed.length,
    failed: runResult.failed.length,
    degraded: degradedCount,
    results,
    fixedFiles,
  };

  // 保存运行报告
  const reportPath = path.resolve(
    process.cwd(),
    'analysis',
    projectName,
    'smart-run-report.json',
  );
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(summary, null, 2), 'utf-8');

  console.log('\n' + '━'.repeat(60));
  console.log('📊 测试结果汇总:');
  console.log(`   总计: ${summary.totalTests}`);
  console.log(`   通过: ${summary.passed} ✅`);
  console.log(`   失败: ${summary.failed} ❌`);
  console.log(`   降级: ${summary.degraded} ⚠️`);
  console.log(`   报告: ${reportPath}`);
  console.log('━'.repeat(60));

  return summary;
}
