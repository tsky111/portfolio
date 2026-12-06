// 本地调试服务器：让整个网站在你电脑上跑起来，不需要登录 Netlify
// 用法：node dev-server.js  然后打开 http://localhost:8888

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SELF = dirname(fileURLToPath(import.meta.url));
const ROOT = join(SELF, 'public');
const PORT = 8888;

// ---- 1. 读取上一级目录的 .env（复用你已经填好的那份，不再复制一份密钥）----
const envPath = join(SELF, '..', '.env');
try {
  const raw = await readFile(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i < 0) continue;
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim().replace(/^["']|["']$/g, '');
    if (k && !process.env[k]) process.env[k] = v;
  }
  console.log(`[env] 已从 ${envPath} 载入配置`);
} catch {
  console.log(`[env] 没找到 ${envPath}，将只使用系统环境变量`);
}

// ---- 2. 按文件名动态载入后端函数 ----
const handlers = {
  llm: (await import('./netlify/functions/llm.js')).handler,
  tool: (await import('./netlify/functions/tool.js')).handler,
};

// ---- 3. 静态文件的类型表 ----
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  // ---- 路由：/api/xxx 交给对应的后端函数 ----
  const apiMatch = url.pathname.match(/^\/api\/(\w+)$/);
  if (apiMatch) {
    const fn = handlers[apiMatch[1]];
    if (!fn) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: '没有这个接口' }));
      return;
    }

    let body = '';
    for await (const chunk of req) body += chunk;

    const started = Date.now();
    const result = await fn({ httpMethod: req.method, body });
    console.log(`[api] ${req.method} ${url.pathname} → ${result.statusCode}  ${Date.now() - started}ms`);

    res.writeHead(result.statusCode, result.headers);
    res.end(result.body);
    return;
  }

  // ---- 其余：当作静态文件 ----
  let pathname = url.pathname === '/' ? '/index.html' : url.pathname;
  if (!extname(pathname)) pathname += '.html';

  const filePath = join(ROOT, pathname);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  try {
    await stat(filePath);
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 找不到这个页面');
  }
}).listen(PORT, () => {
  console.log('');
  console.log('  本地站点已启动  →  http://localhost:8888');
  console.log('  作品集首页      →  http://localhost:8888/');
  console.log('');
  console.log('  按 Ctrl+C 停止');
});
