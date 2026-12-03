import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZES = [16, 32, 48, 96, 128];
const OUT_DIR = path.resolve('public/icon');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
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

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const r = size * 0.24;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;
      const nx = (x + 0.5) / size;
      const ny = (y + 0.5) / size;

      // Signed distance to rounded square
      const cx = Math.abs(x + 0.5 - size / 2) - (size / 2 - r);
      const cy = Math.abs(y + 0.5 - size / 2) - (size / 2 - r);
      const dist =
        Math.hypot(Math.max(cx, 0), Math.max(cy, 0)) + Math.min(Math.max(cx, cy), 0) - r;

      if (dist > 0.7) {
        rgba[idx + 3] = 0;
        continue;
      }

      const alpha = dist < -0.5 ? 255 : Math.round(Math.max(0, Math.min(1, 0.7 - dist)) * 255);

      // Smooth blue -> cyan gradient (#2563EB -> #06B6D4)
      const t = (nx + ny) * 0.5;
      let R = Math.round(37 + (6 - 37) * t);
      let G = Math.round(99 + (182 - 99) * t);
      let B = Math.round(235 + (212 - 235) * t);

      // Draw crisp white inner frame + translation bars
      const inFrameOuter = nx >= 0.2 && nx <= 0.8 && ny >= 0.22 && ny <= 0.78;
      const inFrameInner = nx >= 0.28 && nx <= 0.72 && ny >= 0.3 && ny <= 0.7;
      const isCornerFrame =
        inFrameOuter &&
        !inFrameInner &&
        (nx < 0.36 || nx > 0.64 || ny < 0.36 || ny > 0.64);

      const isTopBar = nx >= 0.34 && nx <= 0.66 && ny >= 0.39 && ny <= 0.46;
      const isMidBar = nx >= 0.34 && nx <= 0.58 && ny >= 0.52 && ny <= 0.59;

      if (isCornerFrame || isTopBar || isMidBar) {
        R = 255;
        G = 255;
        B = 255;
      }

      rgba[idx] = R;
      rgba[idx + 1] = G;
      rgba[idx + 2] = B;
      rgba[idx + 3] = alpha;
    }
  }

  return encodePng(size, size, rgba);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const size of SIZES) {
  const png = renderIcon(size);
  fs.writeFileSync(path.join(OUT_DIR, `${size}.png`), png);
}
console.log(`Generated ${SIZES.length} extension icons in ${OUT_DIR}`);
