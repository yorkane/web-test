# Midscene Agent API 参考

## 操作类

| API | 用途 | 签名 | 示例 |
|-----|------|------|------|
| `aiAct` | 多步操作 | `(prompt: string) => Promise<void>` | `agent.aiAct('关闭弹窗并搜索')` |
| `aiTap` | 点击元素 | `(target: string) => Promise<void>` | `agent.aiTap('登录按钮')` |
| `aiInput` | 输入文本 | `(text: string, target: string) => Promise<void>` | `agent.aiInput('hello', '搜索框')` |
| `aiHover` | 悬停元素 | `(target: string) => Promise<void>` | `agent.aiHover('用户头像')` |
| `aiScroll` | 页面滚动 | `(opts: ScrollOpts, target?: string) => Promise<void>` | `agent.aiScroll({scrollType:'down', distance:500})` |
| `aiKeyboardPress` | 按键操作 | `(key: string) => Promise<void>` | `agent.aiKeyboardPress('Enter')` |

## 断言与等待

| API | 用途 | 签名 | 示例 |
|-----|------|------|------|
| `aiAssert` | 语义断言 | `(condition: string) => Promise<void>` | `agent.aiAssert('登录成功')` |
| `aiWaitFor` | 等待条件 | `(condition: string) => Promise<void>` | `agent.aiWaitFor('页面加载完成')` |

## 数据提取

| API | 用途 | 签名 | 示例 |
|-----|------|------|------|
| `aiQuery<T>` | 结构化提取 | `(prompt: string) => Promise<T>` | `agent.aiQuery<{t:string}[]>('{t:string}[], 获取标题')` |
| `aiBoolean` | 布尔判断 | `(prompt: string) => Promise<boolean>` | `agent.aiBoolean('是否已登录')` |
| `aiNumber` | 提取数值 | `(prompt: string) => Promise<number>` | `agent.aiNumber('商品总数')` |
| `aiString` | 提取字符串 | `(prompt: string) => Promise<string>` | `agent.aiString('页面标题')` |

## ScrollOpts 类型

```typescript
interface ScrollOpts {
  scrollType: 'up' | 'down' | 'left' | 'right' | 'untilTop' | 'untilBottom';
  distance?: number; // 像素
}
```

## 使用场景指导

### 应该用 Midscene 的场景

- 验证页面语义含义（"搜索结果与关键词相关"）
- 等待无法用选择器判断的状态（"验证码弹窗消失"）
- 提取结构不确定的数据（商品列表、搜索结果）
- 多步复杂操作合并执行

### 不应该用 Midscene 的场景

- 有明确选择器时的点击/输入 → 用 `cdpPage.click/fill`
- 等待特定元素出现 → 用 `cdpPage.waitForSelector`
- 等待 URL 变化 → 用 `cdpPage.waitForURL`
- 验证元素可见性 → 用 `expect(locator).toBeVisible()`
