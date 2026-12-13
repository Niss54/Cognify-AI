import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../devpost/site/index.html', import.meta.url));
const port = Number(process.env.MOTION_PORT || 4318);
const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (!['GET', 'HEAD'].includes(req.method) || !['/', '/index.html'].includes(path)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': page.length,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  });
  res.end(req.method === 'HEAD' ? undefined : page);
});
server.listen(port,'127.0.0.1', () => {
  console.log('Cognify Motion Lab http://127.0.0.1:' + server.address().port + '/');
});
