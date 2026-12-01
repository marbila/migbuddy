// Genera los PNG del icono (mismo dibujo que icons/icon.svg) sin dependencias.
// Uso: node tools/make-icons.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const BG = [0x16, 0x1c, 0x29];
const TEAL = [0x6f, 0xd3, 0xc1];
const LILAC = [0xa9, 0x9c, 0xf0];

// Devuelve el color del dibujo en coordenadas 0-512.
function shade(x, y, { rounded, scale }) {
  // Escalado respecto al centro (para la versión «maskable» con margen de seguridad).
  const sx = 256 + (x - 256) / scale;
  const sy = 256 + (y - 256) / scale;
  if (rounded && !insideRoundedRect(x, y, 512, 112)) return null;
  const d = (cx, cy) => Math.hypot(sx - cx, sy - cy);
  if (d(352, 336) <= 30) return LILAC;
  if (d(248, 262) <= 150 && d(306, 206) > 128) return TEAL;
  return BG;
}

function insideRoundedRect(x, y, size, r) {
  const cx = Math.min(Math.max(x, r), size - r);
  const cy = Math.min(Math.max(y, r), size - r);
  return Math.hypot(x - cx, y - cy) <= r;
}

function render(size, opts) {
  const SS = 4; // supermuestreo para bordes suaves
  const px = Buffer.alloc(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let v = 0; v < SS; v++) for (let u = 0; u < SS; u++) {
        const x = ((i + (u + 0.5) / SS) / size) * 512;
        const y = ((j + (v + 0.5) / SS) / size) * 512;
        const c = shade(x, y, opts);
        if (c) { r += c[0]; g += c[1]; b += c[2]; a += 255; }
      }
      const n = SS * SS, k = (j * size + i) * 4, cov = a / n;
      px[k] = cov ? Math.round((r / n) * 255 / cov) : 0;
      px[k + 1] = cov ? Math.round((g / n) * 255 / cov) : 0;
      px[k + 2] = cov ? Math.round((b / n) * 255 / cov) : 0;
      px[k + 3] = Math.round(cov);
    }
  }
  return encodePNG(size, size, px);
}

function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return c ^ 0xffffffff;
}

const out = path.join(__dirname, '..', 'icons');
const files = [
  ['apple-touch-icon.png', 180, { rounded: false, scale: 1 }], // iOS redondea solo
  ['icon-192.png', 192, { rounded: true, scale: 1 }],
  ['icon-512.png', 512, { rounded: true, scale: 1 }],
  ['icon-maskable-512.png', 512, { rounded: false, scale: 0.8 }],
];
for (const [name, size, opts] of files) {
  fs.writeFileSync(path.join(out, name), render(size, opts));
  console.log('ok', name);
}
