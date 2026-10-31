#!/usr/bin/env node
/*
 * One-off generator for the minimal PWA PNG icons (192/512, any + maskable)
 * referenced by the web-app manifest. Writes dependency-free solid-emblem
 * PNGs so no binary blobs need to be hand-maintained in the repository.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const outDir = join(dirname(dirname(fileURLToPath(import.meta.url))), 'public', 'icons');
mkdirSync(outDir, { recursive: true });

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function png(width, height, pixelAt) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  let offset = 0;
  for (let y = 0; y < height; y += 1) {
    raw[offset] = 0;
    offset += 1;
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = pixelAt(x, y);
      raw[offset] = r;
      raw[offset + 1] = g;
      raw[offset + 2] = b;
      offset += 3;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const BG = [16, 24, 32];
const SURFACE = [26, 36, 48];
const WHITE = [245, 247, 250];
const ACCENT = [53, 196, 141];

/** Background tile + centered white keyboard stripes + green accent dot. */
function emblem(x, y, size, padding) {
  const inner = size - 2 * padding;
  const cx = size / 2;
  const cy = size / 2;
  const half = inner / 2;
  const rx = x - (cx - half);
  const ry = y - (cy - half);
  if (rx < 0 || ry < 0 || rx > inner || ry > inner) return BG;
  const unit = inner / 5;
  const stripe = Math.floor(rx / unit);
  const keyTop = Math.floor(unit * 0.6);
  const keyBottom = Math.floor(unit * 4.6);
  if (ry >= keyTop && ry <= keyBottom && stripe >= 1 && stripe <= 4) {
    const blackGapTop = Math.floor(unit * 0.6);
    const blackGapBottom = Math.floor(unit * 2.6);
    const gap = Math.floor(unit * 0.18);
    const blackEdge = stripe === 2 || stripe === 4;
    if (
      blackEdge &&
      ry >= blackGapTop &&
      ry <= blackGapBottom &&
      (rx % unit < gap || rx % unit > unit - gap)
    ) {
      return SURFACE;
    }
    return WHITE;
  }
  const dotCx = cx + half * 0.62;
  const dotCy = cy - half * 0.62;
  const dotRadius = unit * 0.42;
  if (Math.hypot(x - dotCx, y - dotCy) <= dotRadius) return ACCENT;
  return SURFACE;
}

const icons = [
  { file: 'icon-192.png', size: 192, padding: 12 },
  { file: 'icon-512.png', size: 512, padding: 32 },
  { file: 'icon-maskable-192.png', size: 192, padding: 38 },
  { file: 'icon-maskable-512.png', size: 512, padding: 102 },
];

for (const icon of icons) {
  writeFileSync(
    join(outDir, icon.file),
    png(icon.size, icon.size, (x, y) => emblem(x, y, icon.size, icon.padding)),
  );
  console.log(`generate-icons: ${icon.file} written`);
}
