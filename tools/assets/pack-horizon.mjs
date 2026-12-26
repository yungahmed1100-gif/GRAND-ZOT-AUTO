// Turns a desert HDRI (Poly Haven, CC0) into public/assets/tex/horizon.webp: what lies around and below, as brightness against its own average.
// The sun and the sky are left out: the game has its own, which change with the hour. Values are stored as sqrt(v / 4).
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { FloatType } from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

const file = process.argv[2] ?? 'assets-src/polyhaven/hdri/goegap.hdr', bytes = readFileSync(file);
const { data, width, height } = new HDRLoader().setDataType(FloatType).parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const W = 512, H = 256, FROM = 0.42, MOST = 4, sum = [0, 0, 0], cells = new Float32Array(W * H * 3); let n = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
  let v = 0; const sx = width / W, sy = height / H;
  for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) v += Math.min(12, data[(Math.floor(y * sy + j) * width + Math.floor(x * sx + i)) * 4 + c]);
  v /= sx * sy; cells[(y * W + x) * 3 + c] = v; if (y > H * 0.52) { sum[c] += v; if (!c) n++; }
}
const mean = sum.map((s) => s / n), out = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) { const y = Math.floor(i / W) / H; out[i * 3 + c] = y < FROM ? 128 : Math.round(Math.sqrt(Math.min(MOST, cells[i * 3 + c] / mean[c]) / MOST) * 255); }
const done = await sharp(out, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 80, smartSubsample: true }).toFile('public/assets/tex/horizon.webp');
console.log('horizon.webp', Math.round(done.size / 1024), 'KB, mean', mean.map((m) => m.toFixed(2)).join(' '));
