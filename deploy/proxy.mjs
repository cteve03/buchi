/**
 * 实验五 / 实验六 共用一条 SakuraFrp 隧道的本地反向代理。
 *
 *   樱花隧道（HTTPS，外部端口 37974） -> 127.0.0.1:3002
 *     /api/*、/web/* 及其它路径 -> 127.0.0.1:3000（实验五 · 校园跑腿后端，保持原样）
 *     /buchi/*（去掉 /buchi 前缀） -> 127.0.0.1:3001（实验六 · 不迟交）
 *
 * 这样实验五原来的地址 https://.../api/health、https://.../web/ 不受影响，
 * 实验六在同一域名下获得 https://.../buchi/。
 */
import http from 'node:http';

const HOST = '127.0.0.1';
const PROXY_PORT = Number(process.env.PROXY_PORT || 3002);
const EXP5_PORT = Number(process.env.EXP5_PORT || 3000);
const EXP6_PORT = Number(process.env.EXP6_PORT || 3001);
const UPSTREAM_TIMEOUT_MS = Number(process.env.UPSTREAM_TIMEOUT_MS || 30000);

const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

function stripHopByHop(raw) {
  const out = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!HOP_BY_HOP.has(key.toLowerCase())) out[key] = value;
  }
  return out;
}

function resolveTarget(url) {
  const qIndex = url.indexOf('?');
  const pathname = qIndex >= 0 ? url.slice(0, qIndex) : url;
  const search = qIndex >= 0 ? url.slice(qIndex) : '';

  if (pathname === '/buchi') {
    return { redirect: `/buchi/${search}` };
  }
  if (pathname === '/buchi/' || pathname.startsWith('/buchi/')) {
    return {
      port: EXP6_PORT,
      path: (pathname.slice('/buchi'.length) || '/') + search,
      prefix: '/buchi',
    };
  }
  return { port: EXP5_PORT, path: url, prefix: '' };
}

function badGateway(res, detail) {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.writeHead(502, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(
    JSON.stringify({
      code: 502,
      message: '上游服务暂不可用，请稍后重试',
      data: null,
      detail,
    })
  );
}

const server = http.createServer((req, res) => {
  const target = resolveTarget(req.url || '/');

  if (target.redirect) {
    res.writeHead(302, { Location: target.redirect, 'Cache-Control': 'no-store' });
    res.end();
    return;
  }

  const headers = stripHopByHop(req.headers);
  const clientIp = req.socket.remoteAddress || '';
  const priorXff = req.headers['x-forwarded-for'];
  headers['x-forwarded-for'] = priorXff ? `${priorXff}, ${clientIp}` : clientIp;
  headers['x-forwarded-host'] = req.headers.host || '';
  headers['x-forwarded-proto'] = req.headers['x-forwarded-proto'] || 'http';
  if (target.prefix) headers['x-forwarded-prefix'] = target.prefix;

  const upstream = http.request(
    {
      host: HOST,
      port: target.port,
      method: req.method,
      path: target.path,
      headers,
      timeout: UPSTREAM_TIMEOUT_MS,
    },
    (upstreamRes) => {
      const responseHeaders = stripHopByHop(upstreamRes.headers);
      const status = upstreamRes.statusCode || 502;
      if (upstreamRes.statusMessage) {
        res.writeHead(status, upstreamRes.statusMessage, responseHeaders);
      } else {
        res.writeHead(status, responseHeaders);
      }
      upstreamRes.pipe(res);
    }
  );

  upstream.on('timeout', () => upstream.destroy(new Error('upstream timeout')));
  upstream.on('error', (err) => {
    console.error(
      `[proxy] ${req.method} ${req.url} -> ${target.port} 失败：${err.message}`
    );
    badGateway(res, err.code || err.message);
  });

  req.on('aborted', () => upstream.destroy());
  req.pipe(upstream);
});

server.keepAliveTimeout = 65000;
server.headersTimeout = 70000;
server.on('clientError', (_err, socket) => {
  if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});

server.listen(PROXY_PORT, HOST, () => {
  console.log(
    `[proxy] 已启动：http://${HOST}:${PROXY_PORT}  ` +
      `（/buchi/* -> ${EXP6_PORT}；其它路径 -> ${EXP5_PORT}）`
  );
});

function shutdown(signal) {
  console.log(`[proxy] 收到 ${signal}，正在关闭……`);
  server.close(() => process.exit(0));
  const timer = setTimeout(() => process.exit(1), 3000);
  timer.unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
