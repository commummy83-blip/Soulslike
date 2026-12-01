import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZE = 512;

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

export function generateAshenveilIcon(outputPath) {
  const raw = Buffer.alloc(SIZE * (1 + SIZE * 4));
  const half = SIZE / 2;

  for (let y = 0; y < SIZE; y++) {
    const rowStart = y * (1 + SIZE * 4);
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < SIZE; x++) {
      const px = rowStart + 1 + x * 4;
      const nx = (x - half) / half;
      const ny = (y - half) / half;
      const dist = Math.hypot(nx, ny);
      const diamond = Math.abs(nx) + Math.abs(ny);

      // Rounded obsidian squircle backdrop (#0d0b0a)
      let r = 13;
      let g = 11;
      let b = 10;
      let a = 255;

      // Subtle ember vignette glow behind crest
      const radialGlow = Math.max(0, 1 - dist * 1.15);
      r += Math.round(radialGlow * 36);
      g += Math.round(radialGlow * 18);
      b += Math.round(radialGlow * 8);

      // Forged bronze outer diamond frame
      if (diamond > 0.72 && diamond < 0.8) {
        r = 184;
        g = 140;
        b = 76;
      } else if (diamond >= 0.8 && diamond < 0.83) {
        r = 108;
        g = 79;
        b = 42;
      }

      // Vertical sword blade & crossguard silhouette
      const inBlade = Math.abs(nx) < 0.045 * (1 - Math.max(0, ny) * 0.25) && ny > -0.58 && ny < 0.56;
      const inGuard = Math.abs(nx) < 0.24 && ny > -0.19 && ny < -0.12;
      const inPommel = Math.hypot(nx, ny + 0.58) < 0.065;

      if (inBlade) {
        r = nx < 0 ? 236 : 185;
        g = nx < 0 ? 214 : 158;
        b = nx < 0 ? 174 : 114;
      }
      if (inGuard || inPommel) {
        r = 196;
        g = 148;
        b = 78;
      }

      // Glowing cinder core at crossguard
      const emberDist = Math.hypot(nx, ny + 0.155);
      if (emberDist < 0.095) {
        const core = 1 - emberDist / 0.095;
        r = Math.min(255, Math.round(224 + core * 31));
        g = Math.min(255, Math.round(109 + core * 110));
        b = Math.min(255, Math.round(43 + core * 55));
      }

      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SIZE, 0);
  ihdr.writeUInt32BE(SIZE, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw, { level: 6 });
  const png = Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, png);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = path.resolve(process.cwd(), 'build/icon.png');
  generateAshenveilIcon(out);
  console.log(`Generated ${out}`);
}
