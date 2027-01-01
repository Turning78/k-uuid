import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const types = { html:'text/html', css:'text/css', js:'text/javascript', json:'application/json' };
const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  const file = path === '/' ? '/demo/index.html' : path;
  if (!/^\/(index\.js|demo\/(app\.js|style\.css)|javascript\/src\/[a-z]+\.js|spec\/[a-z-]+\.json|demo\/index\.html)$/.test(file)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(new URL('..' + file, import.meta.url));
    res.writeHead(200, {
      'Content-Type': types[file.split('.').pop()] + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'",
    });
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port + '/');
});
