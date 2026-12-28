import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { editor } from './model.mjs';
import { echoMark, symbols } from './symbols.mjs';
import { publicPictures } from './images.mjs';

const app = editor();
let images, sprite;
const token = randomBytes(32).toString('hex');
const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/responsive.css', ['responsive.css', 'text/css']],
  ['/review.css', ['review.css', 'text/css']],
  ['/review.js', ['review.js', 'text/javascript']],
  ['/panel.js', ['panel.js', 'text/javascript']],
  ['/form.js', ['form.js', 'text/javascript']],
  ['/career-layout.mjs', ['../../src/lib/career-layout.mjs', 'text/javascript']],
  ['/journey.js', ['journey.js', 'text/javascript']],
  ['/controls.js', ['controls.js', 'text/javascript']],
]);
const host = '127.0.0.1';
const server = createServer(async (req, res) => {
  const address = host + ':' + server.address().port;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const send = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
  };
  if (
    req.headers.host !== address ||
    (req.headers.origin && req.headers.origin !== 'http://' + address) ||
    ['cross-site', 'same-site'].includes(req.headers['sec-fetch-site'])
  )
    return send(403, { error: '请从终端显示的本机地址访问。' });
  try {
    if (req.url === '/echo.svg' || (req.url === '/icons.svg' && sprite)) {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
      return res.end(req.url === '/echo.svg' ? echoMark : sprite);
    }
    if (req.url === '/favicon.ico') {
      res.writeHead(204);
      return res.end();
    }
    if (req.method === 'GET' && assets.has(req.url)) {
      const [file, mime] = assets.get(req.url);
      res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' });
      return res.end(readFileSync(new URL(file, import.meta.url), 'utf8').replace('__SESSION__', token));
    }
    if (req.method === 'GET' && req.url.startsWith('/thumb/' + token + '/')) {
      const url = decodeURIComponent(req.url.split('/').at(-1));
      const buffer = await images.preview(url);
      res.writeHead(200, { 'Content-Type': 'image/webp' });
      return res.end(buffer);
    }
    if (req.url !== '/settings' && req.url !== '/images') return send(404, {});
    if (req.headers['x-echo-session'] !== token) return send(403, { error: '配置服务已经重启，请刷新。' });
    if (req.url === '/images') {
      if (req.method !== 'GET') return send(405, {});
      images = publicPictures(process.cwd());
      return send(200, { images: images.paths });
    }
    if (req.method === 'GET') {
      images = publicPictures(process.cwd());
      const data = app.read();
      sprite = symbols(data.icons);
      return send(200, { ...data, images: images.paths });
    }
    if (
      req.method !== 'POST' ||
      req.headers.origin !== 'http://' + address ||
      req.headers['content-type'] !== 'application/json'
    )
      return send(403, { error: '无效的保存请求。' });
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 128 * 1024) return send(413, { error: '一次修改过多，请分批保存。' });
      chunks.push(chunk);
    }
    send(200, { ...app.update(JSON.parse(Buffer.concat(chunks).toString())), images: images?.paths ?? [] });
  } catch (error) {
    send(400, { error: error.message, issues: error.issues });
  }
});
const port = Number(process.env.ECHO_CONFIG_PORT ?? 4399);
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') console.error('端口已占用，可设置 ECHO_CONFIG_PORT 更换端口。');
  else console.error(error.message);
  process.exitCode = 1;
});
server.listen(port, host, () =>
  console.log('Echo 配置面板  http://' + host + ':' + server.address().port + '/\n仅限本机访问，Ctrl+C 退出。'),
);
