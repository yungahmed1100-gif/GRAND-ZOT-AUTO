import * as THREE from 'three';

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
