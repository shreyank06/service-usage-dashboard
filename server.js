const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT) || 3000;
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const { cleanUsage } = require('./data');

function loadUsage() {
  const source = JSON.parse(fs.readFileSync(path.join(ROOT, 'service-usage.json'), 'utf8'));
  return cleanUsage(source);
}

const usage = loadUsage();
const dates = usage.map((row) => row.date);
const minDate = dates.reduce((a, b) => a < b ? a : b);
const maxDate = dates.reduce((a, b) => a > b ? a : b);

function sendJson(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

function serveFile(res, filename) {
  const file = path.join(PUBLIC, filename);
  fs.readFile(file, (error, content) => {
    if (error) return sendJson(res, 404, { error: 'Not found' });
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (req.method === 'GET' && url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('ok');
  }
  if (url.pathname === '/api/usage') {
    const service = url.searchParams.get('service');
    const from = url.searchParams.get('from');
    const to = url.searchParams.get('to');
    const filtered = usage.filter((row) => (!service || row.service === service) && (!from || row.date >= from) && (!to || row.date <= to));
    return sendJson(res, 200, { records: filtered, services: [...new Set(usage.map((row) => row.service))].sort(), range: { from: minDate, to: maxDate } });
  }
  if (url.pathname === '/' || url.pathname === '/index.html') return serveFile(res, 'index.html');
  if (['/styles.css', '/app.js'].includes(url.pathname)) return serveFile(res, url.pathname.slice(1));
  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '0.0.0.0', () => console.log(`Service usage dashboard running at http://localhost:${PORT}`));
