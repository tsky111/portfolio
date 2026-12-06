// 代理 1：调用大模型
// 前端把对话历史发过来，这里拼上系统提示词再转发给 DeepSeek
// 密钥只存在于服务端环境变量里

const SYSTEM_PROMPT = `你是一个智能旅行助手。你的任务是分析用户的请求，并使用可用工具一步步地解决问题。

# 可用工具:
- get_weather(city: str): 查询指定城市的实时天气。city 请使用英文城市名或拼音，例如 beijing。
- get_attraction(city: str, weather: str): 根据城市和天气搜索推荐的旅游景点。

# 输出格式要求:
你的每次回复必须严格遵循以下格式，包含一对Thought和Action：

Thought: [你的思考过程和下一步计划]
Action: [你要执行的具体行动]

Action的格式必须是以下之一：
1. 调用工具：function_name(arg_name="arg_value")
2. 结束任务：Finish[最终答案]

# 重要提示:
- 每次只输出一对Thought-Action
- Action必须在同一行，不要换行
- 当收集到足够信息可以回答用户问题时，必须使用 Action: Finish[最终答案] 格式结束

请开始吧！`;

const headers = { 'Content-Type': 'application/json; charset=utf-8' };

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: '只接受 POST' }) };
  }

  let prompt = '';
  try {
    prompt = String(JSON.parse(event.body || '{}').prompt || '');
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: '请求体不是合法 JSON' }) };
  }
  if (!prompt) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'prompt 不能为空' }) };
  }

  const baseUrl = (process.env.LLM_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, '');

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.LLM_MODEL_ID || 'deepseek-flash',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        stream: false,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const detail = await res.text();
      return { statusCode: 502, headers, body: JSON.stringify({ error: `模型返回 ${res.status}: ${detail.slice(0, 200)}` }) };
    }

    const data = await res.json();
    return { statusCode: 200, headers, body: JSON.stringify({ content: data.choices[0].message.content }) };
  } catch (e) {
    return { statusCode: 504, headers, body: JSON.stringify({ error: `调用模型超时或失败: ${e.message}` }) };
  }
};
