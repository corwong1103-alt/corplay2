import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { toolDefinitions, productCapabilities } from '../gateway/product.mjs';
import { createWorkerPool } from '../gateway/worker-pool.mjs';
import { errorEnvelope } from '../gateway/product-errors.mjs';

const BODY_LIMIT = 65_536;
const EVIDENCE_LIMIT = 4 * 1024 * 1024;
const POST_ROUTES = new Set(['/api/tool','/api/capabilities','/api/evidence/export','/api/evidence/verify']);
const HEADERS = {
  'cache-control': 'no-store',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};
const ASSETS = new Map([
  ['/app.js', ['text/javascript', './app.js']],
  ['/style.css', ['text/css', './style.css']],
]);

function reply(response, code, type, body) {
  response.writeHead(code, {...HEADERS, 'content-type':type+'; charset=utf-8'});
  response.end(body);
}

function json(response, code, data) {
  reply(response, code, 'application/json', JSON.stringify(data));
}

export async function startWeb(port = 0, {timeoutMs=5000,maxWorkers=4,workerUrl} = {}) {
  if (!Number.isInteger(port) || port < 0 || port > 65_535) throw new Error('端口须为 0 至 65535 的整数。');
  const token = randomBytes(32).toString('hex');
  const index = readFileSync(new URL('./index.html', import.meta.url), 'utf8').replace('SESSION_TOKEN', token);
  const assets = new Map([...ASSETS].map(([route,[type,path]]) =>
    [route,[type,readFileSync(new URL(path, import.meta.url))]]));
  const definitions = toolDefinitions();
  const capabilities = productCapabilities(definitions);
  const allowed = new Set(definitions.map(({name}) => name));
  let active = 0;
  const pool = createWorkerPool({timeoutMs,maxWorkers,workerUrl});
  const server = createServer({requestTimeout:10_000, headersTimeout:5_000}, async (request, response) => {
    const host = '127.0.0.1:' + server.address().port;
    if (request.headers.host !== host) return json(response, 403, {error:'主机校验失败'});
    if (request.method === 'GET' && request.url === '/') return reply(response, 200, 'text/html', index);
    if (request.method === 'GET' && assets.has(request.url)) {
      const [type, data] = assets.get(request.url);
      return reply(response, 200, type, data);
    }
    if (request.method !== 'POST' || !POST_ROUTES.has(request.url)) {
      return json(response, 404, {error:'路径不存在'});
    }
    if (request.headers.origin !== 'http://' + host || request.headers['x-corplay-session'] !== token) {
      return json(response, 403, {error:'会话或来源校验失败'});
    }
    if (request.headers['content-type'] !== 'application/json') return json(response, 415, {error:'需要 JSON 请求'});
    const limit = request.url === '/api/evidence/verify' ? EVIDENCE_LIMIT : BODY_LIMIT;
    if (Number(request.headers['content-length']) > limit) {
      response.setHeader('connection','close');
      return json(response, 413, {error:'请求过大'});
    }
    if (active >= maxWorkers) return json(response, 429, {error:'请求过多'});
    active++;
    try {
      const chunks = [];
      let size = 0;
      for await (const part of request.iterator({destroyOnReturn:false})) {
        size += part.length;
        if (size > limit) {
          response.setHeader('connection','close');
          return json(response, 413, {error:'请求过大'});
        }
        chunks.push(part);
      }
      let input;
      try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
      catch { return json(response, 400, {error:'JSON 格式无效'}); }
      if (request.url === '/api/capabilities') return json(response, 200, capabilities);
      try {
        let result;
        if (request.url === '/api/evidence/verify') result = await pool.run(null,input,'verify');
        else if (request.url === '/api/evidence/export') result = await pool.run(null,input,'export');
        else {
          if (!allowed.has(input?.tool)) return json(response,400,{error:'工具不可用'});
          result = await pool.run(input.tool,input.args,'product');
        }
        return result.ok ? json(response,200,result.value) : json(response,400,result.error);
      } catch (error) {
        const status = {E_TIMEOUT:408,E_BUSY:429,E_INTERNAL:500}[error.code]??400;
        return json(response,status,errorEnvelope(error));
      }
    } catch {
      if (!response.headersSent && !response.destroyed) json(response, 400, {error:'请求读取失败'});
    } finally {
      active--;
    }
  });
  server.once('close',()=>{void pool.close();});
  server.setTimeout(10_000, socket => socket.destroy());
  await new Promise((resolve,reject) => {
    server.once('error',reject);
    server.listen(port,'127.0.0.1',resolve);
  });
  return {server,url:'http://127.0.0.1:'+server.address().port};
}
