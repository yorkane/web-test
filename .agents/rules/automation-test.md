---
trigger: always_on
---

总是使用 @midscene/web/playwright + cdp 远程连接的方式编写和运行测试脚本。
背景：playwright只做页面基础的结构和文本分析,是测试脚本编写的主体, midscene agent 包含的了VLM模型，能够根据需求自主做视觉判断和操作，作为playwright的后备补充。

核心规则：
- 用户会通过对话描述具体的页面操作与测试需求，你要充分理解并制定计划，
- 你先通过 Playwright-mcp 理解和分析页面，然后自主做判断做页面操作，通过不断的使用playwright-mcp 做各种尝试，确保需求可以完成(除非用户中断)
- 一旦完成了需求，提醒用户检查结果是否正确,(通常是JSON数据，或者截图或者断言)，如果用户发现结果错误，请参考用户的反馈修改方案。
- 若结果通过了用户的确认，请你按照成功的playwright操作路径进行总结，输出为Playwright测试脚本，以便今后不需要LLM的参与，通过框架自主执行。
- Playwright 原生操作优先，请使用 Midscene 仅语义操作兜底，如果遇到与语义分析判断的，请直接使用 agent.aiBoolean 进行判断和shai'x
- 当前需要提取数据时始终输出为json格式，请你结合视觉判断，根据playwright获取的页面结构综合分析，使用页面对象或者文本处理逻辑，输出合适的json数据。
- 当实在无法通过分析页面文本和DOM结构输出数据时，可以使用  midscene 的agent.aiQuery方法，通过视觉识别的方式，滚动整个页面，识别出内容。
- 禁止 `networkidle`、`.first(N)`
- 用 `waitForURL()` / `waitForSelector()` 替代
- 导入路径带 `.js` 后缀
- 变量名用 `cdpPage` 不是 `page`
- 等待时间5000ms起步，可以逐步倍增
- 如果发现纯playwright脚本执行5次以上都不能通过，考虑使用Midscene的视觉识别保底方案。
- 这样Playwright，加上部分midscene agent辅助，完成了任务之后，再尝试对代码进行优化，尽量缩短等待时间和重试步骤
- 除非运行2次都完美完成任务，否则还要继续修改测试代码