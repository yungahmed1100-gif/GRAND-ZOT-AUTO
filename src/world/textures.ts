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

/** A date palm frond seen flat: a pale midrib with two rows of narrow, stiff leaflets. The tip is at the top. */
export const frondTexture = () => canvasTexture(256, 1024, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.lineCap = 'round';
  const LEAFLETS = 74, tones = ['#616d4c', '#707c58', '#808a66', '#8f9674', '#596648'];
  for (let i = 0; i < LEAFLETS; i++) {
    const t = i / LEAFLETS, y = h * (0.985 - t * 0.93), reach = (w / 2 - 4) * Math.sin(Math.PI * (0.2 + t * 0.7)) ** 0.7, rise = 46 + 60 * t;
    for (const s of [-1, 1]) {
      const wobble = Math.sin(i * 7.3 + s) * 9, x1 = w / 2 + s * reach, y1 = y - rise + wobble;
      g.fillStyle = tones[(i * 3 + (s > 0 ? 1 : 0)) % tones.length];
      g.beginPath(); g.moveTo(w / 2, y + 6); g.quadraticCurveTo(w / 2 + s * reach * 0.5, y - rise * 0.42 + 4.5, x1, y1); g.quadraticCurveTo(w / 2 + s * reach * 0.5, y - rise * 0.42 - 3, w / 2, y - 5); g.fill();
    }
  }
  const rib = g.createLinearGradient(0, h, 0, 0); rib.addColorStop(0, '#b9a877'); rib.addColorStop(1, '#8c9862'); g.fillStyle = rib;
  g.beginPath(); g.moveTo(w / 2 - 8, h); g.lineTo(w / 2 + 8, h); g.lineTo(w / 2 + 1.5, 20); g.lineTo(w / 2 - 1.5, 20); g.fill();
}, false);

/** Trunk of a tended date palm: overlapping stubs of cut fronds in a spiral. Doubles as its own bump map. */
export const palmBarkTexture = () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#4c3d2e'; g.fillRect(0, 0, w, h);
  for (let row = 5; row >= -1; row--) for (let k = -1; k <= 4; k++) {
    const x = k * 64 + (row % 2 ? 32 : 0), y = row * 51.2, shade = g.createLinearGradient(0, y, 0, y + 58);
    shade.addColorStop(0, '#a99074'); shade.addColorStop(0.35, '#8a735a'); shade.addColorStop(1, '#54432f'); g.fillStyle = shade;
    g.beginPath(); g.moveTo(x - 25, y + 4); g.lineTo(x + 25, y + 4); g.lineTo(x + 34, y + 58); g.lineTo(x - 34, y + 58); g.fill();
    g.strokeStyle = 'rgba(40,28,18,.35)'; g.lineWidth = 1.5; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(x + i * 6, y + 6); g.lineTo(x + i * 8, y + 54); g.stroke(); }
  }
});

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
