/**
 * LLM/VLM 统一客户端
 * - VLM（视觉分析）：qwen3-vl via vllm235，OpenAI 兼容协议
 * - LLM（代码生成）：qwen3.5-plus via bigmodels-donghua
 */
import OpenAI from 'openai';
import 'dotenv/config';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
}

/**
 * 获取 VLM 客户端（页面截图分析用）
 * 复用 Midscene 的 OPENAI_BASE_URL / OPENAI_API_KEY 配置
 */
function getVLMClient(): OpenAI {
  const baseURL = process.env.OPENAI_BASE_URL;
  const apiKey = process.env.OPENAI_API_KEY || '123';
  if (!baseURL) {
    throw new Error('OPENAI_BASE_URL 未配置，请在 .env 中设置 VLM 模型地址');
  }
  return new OpenAI({ baseURL, apiKey });
}

/**
 * 获取 LLM 客户端（代码生成用）
 */
function getLLMClient(): OpenAI {
  const baseURL = process.env.LLM_BASE_URL;
  const apiKey = process.env.LLM_API_KEY;
  if (!baseURL || !apiKey) {
    throw new Error('LLM_BASE_URL 或 LLM_API_KEY 未配置，请在 .env 中设置');
  }
  return new OpenAI({ baseURL, apiKey });
}

/**
 * 调用 VLM 分析截图
 * @param prompt 文本提示
 * @param imageBase64 Base64 编码的截图（不含 data:image/ 前缀）
 * @param format 图片格式，默认 png
 * @returns 模型返回的文本
 */
export async function callVLM(
  prompt: string,
  imageBase64: string,
  format: 'png' | 'jpeg' = 'png',
): Promise<string> {
  const client = getVLMClient();
  const modelName = process.env.MIDSCENE_MODEL_NAME || 'qwen3-vl';

  console.log(`🔮 调用 VLM 模型: ${modelName}`);

  const response = await client.chat.completions.create({
    model: modelName,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          {
            type: 'image_url',
            image_url: {
              url: `data:image/${format};base64,${imageBase64}`,
            },
          },
        ],
      },
    ],
    max_tokens: 8192,
    temperature: 0.1,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('VLM 返回为空');
  }
  return content;
}

/**
 * 调用 LLM 纯文本对话（代码生成）
 * @param messages 对话消息列表
 * @returns 模型返回的文本
 */
export async function callLLM(messages: ChatMessage[]): Promise<string> {
  const client = getLLMClient();
  const modelName = process.env.LLM_MODEL_NAME || 'qwen3.5-plus';

  console.log(`🧠 调用 LLM 模型: ${modelName}`);

  const response = await client.chat.completions.create({
    model: modelName,
    messages: messages as any,
    max_tokens: 16384,
    temperature: 0.1,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('LLM 返回为空');
  }
  return content;
}

/**
 * 从 LLM/VLM 返回中提取 JSON
 * 模型可能在 JSON 前后包含 markdown 代码块标记或文字说明
 */
export function extractJSON<T = any>(text: string): T {
  // 尝试匹配 ```json ... ``` 代码块
  const jsonBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
  const jsonStr = jsonBlockMatch ? jsonBlockMatch[1] : text;

  // 尝试找到第一个 { 或 [ 开始的 JSON
  const startIdx = jsonStr.search(/[{\[]/);
  if (startIdx === -1) {
    throw new Error('无法从返回中提取 JSON:\n' + text.substring(0, 500));
  }

  const candidate = jsonStr.substring(startIdx);
  try {
    return JSON.parse(candidate);
  } catch {
    // 尝试修复常见的 JSON 问题（尾部逗号等）
    const cleaned = candidate
      .replace(/,\s*([}\]])/g, '$1')  // 移除尾部逗号
      .replace(/'/g, '"');            // 单引号转双引号
    return JSON.parse(cleaned);
  }
}

/**
 * 从 LLM 返回中提取代码
 * 去除 markdown 代码块标记
 */
export function extractCode(text: string): string {
  // 匹配 ```typescript ... ``` 或 ```ts ... ```
  const codeBlockMatch = text.match(/```(?:typescript|ts)?\s*\n([\s\S]*?)\n\s*```/);
  if (codeBlockMatch) {
    return codeBlockMatch[1].trim();
  }
  // 如果没有代码块标记，返回原文（去除前后空白）
  return text.trim();
}
