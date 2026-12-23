import * as THREE from 'three';
import { createRng } from '../core/math';

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export function canvasTexture(w: number, h: number, draw: Draw, repeat = true) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D canvas is unavailable');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function speckle(g: CanvasRenderingContext2D, w: number, h: number, count: number, dark: string, light: string, size = 2, seed = 5) {
  const rnd = createRng(seed);
  for (let i = 0; i < count; i++) {
    g.fillStyle = rnd() < 0.5 ? dark : light;
    const s = 0.5 + rnd() * size;
    g.fillRect(rnd() * w, rnd() * h, s, s);
  }
}

export const groundTexture = () => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#d9d2c8'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 9000, 'rgba(70,60,50,.28)', 'rgba(255,250,240,.4)', 3);
  speckle(g, w, h, 500, 'rgba(60,52,45,.4)', 'rgba(255,255,255,.45)', 7, 9);
});

export const roadTexture = (style: 'main' | 'plain' | 'gravel' | 'paved') => canvasTexture(256, 512, (g, w, h) => {
  g.fillStyle = { main: '#85817c', plain: '#8f8a83', gravel: '#a3947f', paved: '#b9a995' }[style];
  g.fillRect(0, 0, w, h);
  speckle(g, w, h, 5000, 'rgba(25,24,24,.25)', 'rgba(210,205,195,.2)', 2.4);
  if (style === 'main') {
    g.fillStyle = '#d9a63c'; g.fillRect(9, 0, 6, h); g.fillRect(w - 15, 0, 6, h);
    g.fillStyle = '#e9e6df'; g.fillRect(w / 2 - 3, h * 0.2, 6, h * 0.35);
  }
  if (style === 'paved') { g.strokeStyle = 'rgba(80,60,45,.35)'; for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < w; x += 64) g.strokeRect(x, y, 64, 32); }
});

/** 2x2 bays of a facade; `lit` draws only the glowing windows for the emissive map. */
export function facadeTexture(style: 'villa' | 'campus' | 'warehouse' | 'mud', lit: boolean) {
  return canvasTexture(512, 512, (g, w, h) => {
    const rnd = createRng(31);
    g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, w, h);
    if (!lit) speckle(g, w, h, style === 'mud' ? 9000 : 2500, style === 'mud' ? 'rgba(80,50,25,.3)' : 'rgba(110,95,75,.12)', 'rgba(255,255,255,.3)', style === 'mud' ? 6 : 3);
    if (style === 'warehouse') {
      if (!lit) for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(80,80,85,.18)'; g.fillRect(x, 0, 6, h); }
      return;
    }
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
      const x = c * 256, y = r * 256, glow = rnd() < 0.45;
      if (style === 'mud') { if (lit) continue; g.fillStyle = '#2b1c10'; const s = 26 + rnd() * 22; g.fillRect(x + 90 + rnd() * 60, y + 60 + rnd() * 60, s, s * 1.4); continue; }
      const ww = style === 'villa' ? 84 : 120, wh = style === 'villa' ? 120 : 92, wx = x + 128 - ww / 2, wy = y + 76;
      const shape = (pad: number) => {
        g.beginPath();
        if (style === 'villa') { g.moveTo(wx - pad, wy + wh + pad); g.lineTo(wx - pad, wy + 30); g.arc(x + 128, wy + 30, ww / 2 + pad, Math.PI, 0); g.lineTo(wx + ww + pad, wy + wh + pad); }
        else g.rect(wx - pad, wy - pad, ww + pad * 2, wh + pad * 2);
        g.closePath(); g.fill();
      };
      if (lit) { if (glow) { g.fillStyle = '#ffc870'; shape(-4); } continue; }
      g.fillStyle = 'rgba(120,95,65,.35)'; shape(14); g.fillStyle = '#fffaf0'; shape(9); g.fillStyle = '#34424b'; shape(-1);
      g.fillStyle = 'rgba(190,215,228,.35)'; g.fillRect(wx + 6, wy + 34, ww * 0.35, wh - 44);
      g.fillStyle = '#efe6d6'; g.fillRect(x + 126, wy + 4, 4, wh);
      g.fillStyle = 'rgba(120,95,65,.3)'; g.fillRect(x, y + 244, 256, 8);
    }
  });
}

export const blockWallTexture = () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#8f8b85'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 4000, 'rgba(40,40,40,.25)', 'rgba(230,230,225,.25)', 3);
  g.strokeStyle = 'rgba(55,52,50,.6)'; g.lineWidth = 3;
  for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 ? -64 : 0; x < w; x += 128) g.strokeRect(x, y, 128, 64);
});

export const frondTexture = () => canvasTexture(128, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const y = h - (i / 46) * h, reach = (w / 2) * Math.sin(Math.PI * Math.min(1, 0.16 + (i / 46) * 0.86));
    g.strokeStyle = i % 3 ? '#6f8a45' : '#8ba259'; g.lineWidth = 3.6;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + s * reach, y - 26); g.stroke(); }
  }
  g.fillStyle = '#a99a5c'; g.fillRect(w / 2 - 3, 0, 6, h);
}, false);

export function signTexture(text: string, bg: string, fg: string, w = 512, h = 128, font = 'Lalezar') {
  return canvasTexture(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.globalAlpha = 0.5; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16); g.globalAlpha = 1;
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    let size = h * 0.62;
    do { g.font = `${size}px ${font}, "IBM Plex Sans Arabic", sans-serif`; size -= 3; } while (g.measureText(text).width > w * 0.88 && size > 12);
    g.fillText(text, w / 2, h / 2 + 4);
  }, false);
}
