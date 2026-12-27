// Local, read-only viewer for the captured game frames and recordings.
// Byte ranges let the player jump to a chapter without fetching the movie again.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const base = await realpath(fileURLToPath(new URL('../artifacts/landscape-review/', import.meta.url)));
const port = Number(process.argv[2] || 4287);
const media = {
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.json': 'application/json; charset=utf-8',
};
createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end();
    return;
  }
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.pathname === '/favicon.ico') {
      res.writeHead(204).end();
      return;
    }
    const file = await realpath(
      path.resolve(base, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname))),
    );
    const mime = media[path.extname(file)];
    if (!file.startsWith(base + path.sep) || !mime) throw Error('Unknown file');
    const entry = await stat(file);
    if (!entry.isFile()) throw Error('Not a file');
    const size = entry.size;
    let start = 0,
      end = size - 1;
    const range = req.headers.range;
    if (range) {
      const group = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (group && group[1]) {
        start = Number(group[1]);
        if (group[2]) end = Math.min(size - 1, Number(group[2]));
      } else if (group && group[2]) start = Math.max(0, size - Number(group[2]));
      else start = size;
      if (start > end) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end();
        return;
      }
      res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
    }
    res.writeHead(range ? 206 : 200, {
      'Content-Type': mime,
      'Content-Length': end - start + 1,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = createReadStream(file, { start, end });
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  } catch {
    res.writeHead(404).end('Not Found');
  }
}).listen(port, '127.0.0.1', () => console.log('Local review at http://127.0.0.1:' + port + '/'));
