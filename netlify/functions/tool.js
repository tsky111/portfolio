// 代理 2：执行工具
// 前端解析出 Action 后，把「工具名 + 参数」发过来，这里真正去调外部 API
// 注意：这两个工具名是白名单，不在这两个里的直接拒绝
// 这一层就是安全边界——模型再怎么被注入，也只能调这两个只读工具

async function getWeather(city) {
  const url = `https://wttr.in/${encodeURIComponent(city)}?format=j1`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return `错误：天气服务返回 ${res.status}`;
    const data = await res.json();
    const cur = data.current_condition[0];
    return `${city}当前天气：${cur.weatherDesc[0].value}，气温${cur.temp_C}摄氏度`;
  } catch (e) {
    return `错误：查询天气失败 - ${e.message}`;
  }
}

async function getAttraction(city, weather) {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) return '错误：服务端未配置搜索密钥。';
  try {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        query: `'${city}' 在'${weather}'天气下最值得去的旅游景点推荐及理由`,
        search_depth: 'basic',
        include_answer: true,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return `错误：搜索服务返回 ${res.status}`;
    const data = await res.json();
    if (data.answer) return data.answer;
    const list = (data.results || []).map(r => `- ${r.title}: ${r.content}`).join('\n');
    return list || '抱歉，没有找到相关的旅游景点推荐。';
  } catch (e) {
    return `错误：执行搜索失败 - ${e.message}`;
  }
}

const tools = { get_weather: getWeather, get_attraction: getAttraction };
const headers = { 'Content-Type': 'application/json; charset=utf-8' };

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: '只接受 POST' }) };
  }

  let name, args;
  try {
    const body = JSON.parse(event.body || '{}');
    name = body.name;
    args = body.args || {};
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: '请求体不是合法 JSON' }) };
  }

  if (!tools[name]) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: `未定义的工具 '${name}'` }) };
  }

  try {
    const observation = await tools[name](...Object.values(args));
    return { statusCode: 200, headers, body: JSON.stringify({ observation: String(observation) }) };
  } catch (e) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: `工具执行异常: ${e.message}` }) };
  }
};
