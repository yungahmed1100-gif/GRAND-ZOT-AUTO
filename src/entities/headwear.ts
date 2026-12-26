import * as THREE from 'three';
import { canvasTexture } from '../world/textures';

// Measured on the scanned heads in their rest pose: middle of the skull, and its half width and half depth.
const CENTRE = new THREE.Vector3(0, 0, 0.018), HALF_WIDTH = 0.0985, HALF_DEPTH = 0.115, BRIM = 1.705;
const textures = new Map<string, THREE.Texture>();
const cached = (key: string, make: () => THREE.Texture) => { let t = textures.get(key); if (!t) textures.set(key, (t = make())); return t; };

/** Rows of stitched diamonds, eyelets and zigzags, as on a hand-embroidered Omani kumma. */
const embroidery = (accent: string) => cached(`k${accent}`, () => canvasTexture(1024, 192, (g, w, h) => {
  g.fillStyle = '#f3efe4'; g.fillRect(0, 0, w, h);
  const second = '#c79a3c', stitch = (x0: number, y0: number, x1: number, y1: number, c: string, width = 3) => { g.strokeStyle = c; g.lineWidth = width; g.setLineDash([5, 1.6]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  for (let x = 0; x < w; x += 64) {
    const m = x + 32;
    for (const [r, c] of [[52, accent], [40, second], [28, accent]] as const) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) stitch(m, 96 + b * r, m + a * r * 0.6, 96, c, 4);
    g.setLineDash([]); g.fillStyle = accent; g.beginPath(); g.arc(m, 96, 8, 0, 7); g.fill(); g.fillStyle = '#8d8674';
    for (const [a, b] of [[-26, 58], [26, 58], [-26, 134], [26, 134]]) { g.beginPath(); g.arc(m + a, b, 3, 0, 7); g.fill(); }
    for (let i = 0; i < 4; i++) { stitch(x + i * 16, 22, x + i * 16 + 8, 34, accent); stitch(x + i * 16 + 8, 34, x + i * 16 + 16, 22, accent); stitch(x + i * 16, 170, x + i * 16 + 8, 158, second); stitch(x + i * 16 + 8, 158, x + i * 16 + 16, 170, second); }
  }
  g.setLineDash([]); g.fillStyle = 'rgba(60,50,35,.05)'; for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
}));

/** Woven paisley cloth for the massar. */
const paisley = (accent: string) => cached(`m${accent}`, () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#ece3d0'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = accent; g.lineCap = 'round';
  // Small curling sprigs in offset rows, thin enough to read as woven cloth and not as big shapes.
  for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? 16 : 0; x <= w; x += 32) {
    g.globalAlpha = 0.75; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 7, y + 24); g.quadraticCurveTo(x - 9, y + 9, x + 2, y + 7); g.quadraticCurveTo(x + 9, y + 9, x + 4, y + 15); g.stroke();
    g.globalAlpha = 0.5; for (const [a, c] of [[-10, 15], [-3, 27], [9, 21]]) { g.beginPath(); g.moveTo(x + a, y + c); g.lineTo(x + a + 4, y + c - 4); g.stroke(); }
  }
  g.globalAlpha = 0.65; for (const y of [0, 128]) { g.fillRect(0, y, w, 3); g.fillRect(0, y + 6, w, 1.5); }
}));

/** A surface swept around the skull; `shape(turn, rise)` returns [radius factor, height]. */
function swept(around: number, up: number, shape: (turn: number, rise: number) => readonly [number, number], uv: readonly [number, number]) {
  const pos: number[] = [], uvs: number[] = [], index: number[] = [];
  for (let j = 0; j <= up; j++) for (let i = 0; i <= around; i++) {
    const turn = (i / around) * Math.PI * 2, [r, y] = shape(turn, j / up);
    pos.push(CENTRE.x + Math.sin(turn) * HALF_WIDTH * r, y, CENTRE.z + Math.cos(turn) * HALF_DEPTH * r); uvs.push((i / around) * uv[0], (j / up) * uv[1]);
    if (i && j) { const k = j * (around + 1) + i; index.push(k - around - 2, k - around - 1, k - 1, k - around - 1, k, k - 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
const tilt = (turn: number) => Math.cos(turn) * 0.012;
const KUMMA_SIDE = swept(40, 5, (t, v) => [1.015 - v * v * 0.05, BRIM + tilt(t) + v * 0.092], [2, 1]);
const KUMMA_TOP = swept(40, 5, (t, v) => [0.965 * (1 - v), BRIM + tilt(t) + 0.092 + Math.sin(v * Math.PI * 0.5) * 0.013], [2, 0.35]);
// Cloth wound around the head: slanted folds that cross at the front, bulging in the middle, closed by a soft crown.
const MASSAR = swept(72, 30, (t, v) => {
  const wind = v * 5.2 + Math.cos(t) * 1.1 + Math.sin(t * 2) * 0.18, fold = Math.abs(((wind % 1) + 1) % 1 - 0.5) * 2, crown = Math.max(0, (v - 0.72) / 0.28);
  const bulge = 1.05 + Math.sin(Math.min(1, v / 0.75) * Math.PI) * 0.13 + (1 - fold * fold) * 0.05 * (1 - crown);
  return [bulge * Math.sqrt(Math.max(0, 1 - crown * crown)), BRIM - 0.012 + tilt(t) * 1.6 + Math.min(v, 0.72) * 0.15 + Math.sin(crown * Math.PI * 0.5) * 0.022];
}, [5, 2]);
const CAP = swept(32, 8, (_t, v) => [1.02 * Math.cos(v * Math.PI * 0.5) ** 0.45, BRIM + 0.004 + Math.sin(v * Math.PI * 0.5) * 0.1], [1, 1]);
// A beret: a stiff band, and soft cloth pulled down over the right ear.
const BERET_BAND = swept(36, 2, (t, v) => [1.02, BRIM - 0.006 + tilt(t) + v * 0.022], [1, 1]);
const BERET = swept(44, 12, (t, v) => {
  const right = Math.max(0, -Math.sin(t)), left = Math.max(0, Math.sin(t)), puff = Math.sin(Math.min(1, v / 0.4) * Math.PI * 0.5) * (0.1 + right * 0.2 - left * 0.03), shut = Math.max(0, (v - 0.34) / 0.66);
  return [(1.02 + puff) * Math.sqrt(Math.max(0, 1 - shut * shut)), BRIM + 0.014 + tilt(t) + Math.sin(v * Math.PI * 0.5) * 0.062 + (left * 0.03 - right * 0.026) * Math.sin(Math.min(1, v / 0.4) * Math.PI * 0.5) * (1 - shut)];
}, [1, 1]);
const BERET_PIN = new THREE.CylinderGeometry(0.017, 0.017, 0.004, 8).rotateX(Math.PI / 2).rotateY(0.42).translate(0.043, BRIM + 0.034, 0.128);
// A peaked cap: band, a wide flat crown that stands up in front, and a shining peak.
const PEAKED_BAND = swept(40, 2, (t, v) => [1.035, BRIM - 0.004 + tilt(t) + v * 0.042], [1, 1]);
const PEAKED_CROWN = swept(48, 10, (t, v) => { const front = 0.5 + 0.5 * Math.cos(t), side = Math.min(1, v / 0.45), shut = Math.max(0, (v - 0.45) / 0.55); return [(1.035 + side * 0.24) * (1 - shut), BRIM + 0.038 + tilt(t) + side * (0.03 + front * 0.034) + shut * (0.006 - front * 0.012)]; }, [1, 1]);
const PEAKED_PEAK = new THREE.CylinderGeometry(0.108, 0.13, 0.03, 28, 1, true, -1.02, 2.04).scale(0.92, 1, 1).translate(0, BRIM - 0.004, 0.068), PEAKED_BRIM = new THREE.CylinderGeometry(0.106, 0.128, 0.03, 28, 1, false, -1.02, 2.04).scale(0.92, 0.98, 1).translate(0, BRIM - 0.003, 0.068);
const PEAKED_PIN = new THREE.CylinderGeometry(0.019, 0.019, 0.005, 8).rotateX(Math.PI / 2).translate(0, BRIM + 0.046, 0.141);
const PEAK = new THREE.CylinderGeometry(0.105, 0.112, 0.006, 24, 1, false, -1.05, 2.1).scale(0.9, 1, 1).translate(0, BRIM + 0.012, 0.09);
const PEAK_BACK = PEAK.clone().translate(0, -0.012, -CENTRE.z).rotateY(Math.PI).translate(0, 0, CENTRE.z);
const RING = new THREE.TorusGeometry(0.021, 0.0016, 6, 24).scale(1.12, 0.9, 1), BRIDGE = new THREE.BoxGeometry(0.02, 0.0022, 0.0022), TEMPLE = new THREE.BoxGeometry(0.002, 0.003, 0.105);

// An open-faced motorcycle helmet, roomy enough for whatever is underneath.
const DOME = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI * 0.47).scale(0.134, 0.14, 0.15).translate(0, 1.705, 0.012);
const NAPE = new THREE.SphereGeometry(1, 28, 10, Math.PI * 0.82, Math.PI * 1.36, Math.PI * 0.44, Math.PI * 0.3).scale(0.134, 0.14, 0.15).translate(0, 1.705, 0.012);
const VISOR = new THREE.SphereGeometry(1, 20, 8, Math.PI * 0.22, Math.PI * 0.56, Math.PI * 0.4, Math.PI * 0.2).scale(0.14, 0.146, 0.157).translate(0, 1.705, 0.014);

const PIN = new THREE.MeshStandardMaterial({ color: '#d7dade', roughness: 0.3, metalness: 0.7 });
/** Hats and glasses in the avatars' rest-pose space, ready to be attached to the head bone. */
export function headwear(kind: 'kumma' | 'massar' | 'cap' | 'capback' | 'helmet' | 'beret' | 'peaked', accent: string, glasses: boolean) {
  const group = new THREE.Group(), add = (g: THREE.BufferGeometry, m: THREE.Material) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; group.add(mesh); return mesh; };
  const cloth = (map: THREE.Texture | null, color = '#ffffff') => new THREE.MeshStandardMaterial({ map, color, roughness: 0.95, side: THREE.DoubleSide, bumpMap: map, bumpScale: 0.6 });
  if (kind === 'kumma') { const m = cloth(embroidery(accent)); add(KUMMA_SIDE, m); add(KUMMA_TOP, m); }
  else if (kind === 'massar') add(MASSAR, cloth(paisley(accent)));
  else if (kind === 'helmet') { const shell = new THREE.MeshPhysicalMaterial({ color: accent, roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide }); add(DOME, shell); add(NAPE, shell); add(VISOR, new THREE.MeshPhysicalMaterial({ color: '#11161a', roughness: 0.05, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); }
  else if (kind === 'beret') { const m = cloth(null, accent); add(BERET, m); add(BERET_BAND, cloth(null, '#0c0d10')); add(BERET_PIN, PIN); }
  else if (kind === 'peaked') { add(PEAKED_CROWN, cloth(null, accent)); add(PEAKED_BAND, cloth(null, '#7a1622')); for (const g of [PEAKED_PEAK, PEAKED_BRIM]) add(g, new THREE.MeshPhysicalMaterial({ color: '#0a0a0c', roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide })); add(PEAKED_PIN, PIN); }
  else { const m = cloth(null, accent); add(CAP, m); add(kind === 'capback' ? PEAK_BACK : PEAK, m); }
  if (glasses) {
    const frame = new THREE.MeshStandardMaterial({ color: '#1b1a1a', roughness: 0.35, metalness: 0.5 });
    for (const s of [-1, 1]) { add(RING, frame).position.set(s * 0.033, 1.684, 0.121); add(TEMPLE, frame).position.set(s * 0.073, 1.69, 0.07); }
    add(BRIDGE, frame).position.set(0, 1.688, 0.123);
  }
  return group;
}
