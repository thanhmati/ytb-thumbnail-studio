import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public/icons');
fs.mkdirSync(outDir, { recursive: true });

// CRC32 table for valid PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function blendPixel(buf, idx, r, g, b, a) {
  const srcA = a / 255;
  const dstA = buf[idx + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return;
  buf[idx] = Math.round((r * srcA + buf[idx] * dstA * (1 - srcA)) / outA);
  buf[idx + 1] = Math.round((g * srcA + buf[idx + 1] * dstA * (1 - srcA)) / outA);
  buf[idx + 2] = Math.round((b * srcA + buf[idx + 2] * dstA * (1 - srcA)) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

// Signed distance to rounded box centered at (cx, cy) with half-size (hx, hy) and radius r
function sdRoundedBox(px, py, cx, cy, hx, hy, r) {
  const qx = Math.abs(px - cx) - hx + r;
  const qy = Math.abs(py - cy) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

// Point in triangle
function sign(ax, ay, bx, by, cx, cy) {
  return (ax - cx) * (by - cy) - (bx - cx) * (ay - cy);
}

function inTriangle(px, py, x1, y1, x2, y2, x3, y3) {
  const d1 = sign(px, py, x1, y1, x2, y2);
  const d2 = sign(px, py, x2, y2, x3, y3);
  const d3 = sign(px, py, x3, y3, x1, y1);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const margin = size * 0.06;
  const half = size / 2 - margin;
  const radius = size * 0.24;
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const idx = (y * size + x) * 4;

      // Outer rounded square with rich YouTube crimson -> dark coral gradient
      const dBg = sdRoundedBox(px, py, cx, cy, half, half, radius);
      const bgAlpha = clamp(0.5 - dBg, 0, 1);
      if (bgAlpha > 0) {
        const t = clamp((px + py) / (2 * size), 0, 1);
        const r = Math.round(255 * (1 - t) + 196 * t);
        const g = Math.round(38 * (1 - t) + 12 * t);
        const b = Math.round(52 * (1 - t) + 42 * t);
        blendPixel(rgba, idx, r, g, b, Math.round(bgAlpha * 255));
      }

      // Inner 16:9 dark thumbnail frame
      const fw = size * 0.34;
      const fh = size * 0.23;
      const fr = size * 0.06;
      const dFrame = sdRoundedBox(px, py, cx, cy - size * 0.02, fw, fh, fr);
      if (dFrame < 0.5 && dFrame > -size * 0.055) {
        const strokeAlpha = clamp(0.5 - Math.abs(dFrame + size * 0.025) + size * 0.025, 0, 1);
        blendPixel(rgba, idx, 255, 255, 255, Math.round(strokeAlpha * 240));
      } else if (dFrame <= -size * 0.055) {
        blendPixel(rgba, idx, 18, 18, 22, 165);
      }

      // Play / edit triangle inside frame
      const tx1 = cx - size * 0.09;
      const ty1 = cy - size * 0.13;
      const tx2 = cx - size * 0.09;
      const ty2 = cy + size * 0.09;
      const tx3 = cx + size * 0.13;
      const ty3 = cy - size * 0.02;
      if (inTriangle(px, py, tx1, ty1, tx2, ty2, tx3, ty3)) {
        blendPixel(rgba, idx, 255, 255, 255, 250);
      }

      // Bottom-right accent badge (symbolizing episode badge / edit overlay)
      const bx = cx + size * 0.21;
      const by = cy + size * 0.22;
      const dBadge = sdRoundedBox(px, py, bx, by, size * 0.14, size * 0.095, size * 0.045);
      const badgeAlpha = clamp(0.5 - dBadge, 0, 1);
      if (badgeAlpha > 0) {
        blendPixel(rgba, idx, 250, 204, 21, Math.round(badgeAlpha * 255));
      }
    }
  }

  return encodePNG(size, size, rgba);
}

for (const size of [16, 48, 128]) {
  const png = renderIcon(size);
  const filePath = path.join(outDir, `icon-${size}.png`);
  fs.writeFileSync(filePath, png);
  console.log(`Generated ${filePath} (${size}x${size}, ${png.length} bytes)`);
}
