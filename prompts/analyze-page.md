# 页面分析 Prompt

你是一个专业的 Web UI 测试工程师。请根据提供的**页面截图**和**DOM 快照**，对页面进行结构化分析。

## 输出要求

请严格按以下 JSON 格式输出，不要输出任何其它内容：

```json
{
  "title": "页面标题",
  "description": "页面功能的简要描述（1-2句话）",
  "regions": [
    {
      "name": "区域名称（如：顶部导航栏、搜索区域、内容列表等）",
      "description": "该区域的功能描述"
    }
  ],
  "elements": [
    {
      "name": "元素语义名称（如：搜索输入框、登录按钮）",
      "type": "input | button | link | select | checkbox | radio | textarea | other",
      "description": "元素的功能描述",
      "region": "所属区域名称",
      "selectors": {
        "css": "CSS选择器（如果能从DOM中推断）",
        "xpath": "XPath选择器（如果能从DOM中推断）",
        "text": "元素的可见文本（如有）",
        "placeholder": "placeholder文本（如有）",
        "ariaLabel": "aria-label（如有）",
        "testId": "data-testid（如有）"
      },
      "confidence": 0.9,
      "interactionHint": "描述如何与该元素交互（如：点击、输入文本、选择选项）"
    }
  ],
  "suggestedTestScenarios": [
    "建议的测试场景描述（如：测试搜索功能、测试登录流程）"
  ]
}
```

## 分析规则

1. **识别所有可交互元素**：输入框、按钮、链接、下拉框、复选框、单选按钮等
2. **选择器优先级**：data-testid > aria-label > id > 语义化CSS > XPath
3. **置信度评估**：
   - 1.0：有 data-testid 或唯一 id
   - 0.9：有 aria-label 或唯一 placeholder
   - 0.7：有语义化 class 名或唯一文本
   - 0.5：只能通过位置或层级定位
   - 0.3：动态内容，选择器可能不稳定
4. **如果同时提供了 DOM 快照**，优先从 DOM 中提取精确选择器
5. **如果只有截图**，基于视觉分析推断可能的选择器，confidence 相应降低

## DOM 快照

{{DOM_SNAPSHOT}}

## 测试需求上下文（如果有）

{{TEST_CONTEXT}}
