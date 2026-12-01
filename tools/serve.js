// Servidor local de pruebas, sin dependencias.
// Uso: node tools/serve.js           -> http://localhost:8080 (solo este PC)
//      node tools/serve.js --red      -> también accesible desde el iPhone en la misma wifi
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.join(__dirname, '..');
const portArg = process.argv.find((a) => a.startsWith('--port='));
const PORT = Number(portArg?.split('=')[1]) || Number(process.env.PORT) || 8080;
const LAN = process.argv.includes('--red');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
};

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT) || file.includes(`${path.sep}.git`) || file.includes(`${path.sep}tools${path.sep}`)) {
    res.writeHead(403); return res.end('Prohibido');
  }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('No encontrado'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}).listen(PORT, LAN ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`MigBuddy en http://localhost:${PORT}`);
  if (LAN) {
    for (const nets of Object.values(os.networkInterfaces())) {
      for (const n of nets) if (n.family === 'IPv4' && !n.internal) console.log(`Desde el iPhone: http://${n.address}:${PORT}`);
    }
  }
});
