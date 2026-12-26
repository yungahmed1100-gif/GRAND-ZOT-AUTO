import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../world/textures';

/**
 * What a policeman wears on top of the scanned shirt and trousers: belt, shoulder boards, name strip, sleeve patches and a badge.
 * The badge is made up, and the only word on it is «شرطة».
 */
export const DUTY = { shirt: '#93a9bb', trousers: '#141b2b', boots: '#0b0b0d', /** Height of the belt; the shirt below it is tucked in. */ waist: 1.005, /** Tops of the boots. */ ankle: 0.2 } as const;
const BELT = 0.05, STEPS = 44;
type Cell = readonly [x: number, y: number, w: number, h: number];
/** Where each picture lies on the sheet, in parts of its width and height. */
const CELL: Record<'plain' | 'name' | 'patch' | 'badge' | 'board' | 'back', Cell> = { plain: [0.01, 0.01, 0.02, 0.02], name: [0.25, 0, 0.5, 0.125], patch: [0, 0.5, 0.25, 0.5], badge: [0.25, 0.5, 0.25, 0.5], board: [0.5, 0.5, 0.25, 0.5], back: [0.25, 0.14, 0.75, 0.34] };

let sheet: THREE.MeshStandardMaterial | undefined;
/** An eight-pointed star, as on old Omani doors. */
function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string): void {
  g.fillStyle = colour; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, d = i % 2 ? r * 0.62 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.fill();
}
const material = (): THREE.MeshStandardMaterial => (sheet ??= new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.55, metalness: 0.1, alphaTest: 0.5, side: THREE.DoubleSide,
  map: canvasTexture(1024, 512, (g, w, h) => {
    const cell = (c: Cell) => [c[0] * w, c[1] * h, c[2] * w, c[3] * h] as const, word = (text: string, x: number, y: number, size: number, colour: string) => { g.fillStyle = colour; g.font = `700 ${size}px Cairo, Tahoma, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y); };
    g.clearRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 60, 60);
    const [nx, ny, nw, nh] = cell(CELL.name); g.fillStyle = '#10151f'; g.fillRect(nx, ny, nw, nh - 4); word('شرطة', nx + nw / 2, ny + nh / 2, 46, '#f1f1ee');
    const [bx, by, bw, bh] = cell(CELL.back); word('شرطة', bx + bw / 2, by + bh / 2, 170, '#1a2337');
    const [px, py, pw, ph] = cell(CELL.patch); g.fillStyle = '#141b2b'; g.beginPath(); g.moveTo(px + 20, py + 16); g.lineTo(px + pw - 20, py + 16); g.lineTo(px + pw - 20, py + ph * 0.6); g.quadraticCurveTo(px + pw - 24, py + ph * 0.86, px + pw / 2, py + ph - 10); g.quadraticCurveTo(px + 24, py + ph * 0.86, px + 20, py + ph * 0.6); g.closePath(); g.fill(); g.strokeStyle = '#c9b06a'; g.lineWidth = 7; g.stroke(); word('شرطة', px + pw / 2, py + 62, 58, '#f1f1ee'); star(g, px + pw / 2, py + 160, 48, '#c9b06a'); star(g, px + pw / 2, py + 160, 24, '#8c1c2f');
    const [sx, sy, sw, sh] = cell(CELL.badge); star(g, sx + sw / 2, sy + sh / 2, 120, '#d7dade'); star(g, sx + sw / 2, sy + sh / 2, 84, '#aab0b7'); g.fillStyle = '#16305e'; g.beginPath(); g.arc(sx + sw / 2, sy + sh / 2, 44, 0, 7); g.fill(); star(g, sx + sw / 2, sy + sh / 2, 26, '#e8d9a0');
    const [ox, oy, ow, oh] = cell(CELL.board); g.fillStyle = '#10151f'; g.fillRect(ox + 2, oy + 2, ow - 4, oh - 4); g.fillStyle = '#c9ccd2'; for (const k of [0.62, 0.74, 0.86]) g.fillRect(ox + 16, oy + oh * k, ow - 32, 12); star(g, ox + ow / 2, oy + oh * 0.3, 44, '#d7dade');
  }, false),
}));

const paint = (g: THREE.BufferGeometry, colour: string, cell: Cell): THREE.BufferGeometry => {
  const plain = g.index ? g.toNonIndexed() : g, uv = plain.getAttribute('uv'), n = plain.getAttribute('position').count, c = new THREE.Color(colour), colours = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { colours.set([c.r, c.g, c.b], i * 3); uv.setXY(i, cell[0] + uv.getX(i) * cell[2], 1 - cell[1] - cell[3] + uv.getY(i) * cell[3]); }
  return plain.setAttribute('color', new THREE.BufferAttribute(colours, 3));
};
const solid = (g: THREE.BufferGeometry, colour: string) => paint(g, colour, CELL.plain), picture = (w: number, h: number, cell: Cell) => paint(new THREE.PlaneGeometry(w, h), '#ffffff', cell);

type Bone = 'Pelvis' | 'Spine2' | 'L_Clavicle' | 'R_Clavicle' | 'L_UpperArm' | 'R_UpperArm';
type Gear = { bone: Bone; geometry: THREE.BufferGeometry };
/** Made once from the scan and shared by every policeman. */
const made = new Map<boolean, Gear[]>();

/** Measures the scanned clothes and lays everything on them. */
function sew(clothes: readonly THREE.BufferGeometry[], vest: boolean): Gear[] {
  const skin = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), meshes = clothes.map((g) => { const plain = new THREE.BufferGeometry().setAttribute('position', g.getAttribute('position')); plain.setIndex(g.index); return new THREE.Mesh(plain, skin); }), ray = new THREE.Raycaster();
  const hit = (from: THREE.Vector3, to: THREE.Vector3): { at: THREE.Vector3; out: THREE.Vector3 } | null => { const way = to.clone().sub(from).normalize(); ray.set(from, way); const h = ray.intersectObjects(meshes)[0]; if (!h?.face) return null; const out = h.face.normal.clone(); if (out.dot(way) > 0) out.negate(); return { at: h.point, out }; };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), parts: Record<Bone, THREE.BufferGeometry[]> = { Pelvis: [], Spine2: [], L_Clavicle: [], R_Clavicle: [], L_UpperArm: [], R_UpperArm: [] };
  /** Lays a flat thing on the cloth where the ray meets it. */
  const lay = (bone: Bone, g: THREE.BufferGeometry, from: THREE.Vector3, to: THREE.Vector3, up = V(0, 1, 0), lift = 0.004, straight = false) => { const h = hit(from, to); if (!h) return; if (straight) h.out.copy(from).sub(to).normalize(); const side = up.clone().cross(h.out).normalize(), top = h.out.clone().cross(side); parts[bone].push(g.applyMatrix4(new THREE.Matrix4().makeBasis(side, top, h.out).setPosition(h.at.addScaledVector(h.out, lift)))); };
  // The belt goes all the way round, just off the cloth.
  const ring = Array.from({ length: STEPS + 1 }, (_, i) => { const a = (i / STEPS) * Math.PI * 2, out = V(Math.sin(a), 0, Math.cos(a)), h = hit(V(0, DUTY.waist, 0.01).addScaledVector(out, 0.35), V(0, DUTY.waist, 0.01)); return (h?.at ?? V(0, DUTY.waist, 0.01).addScaledVector(out, 0.15)).addScaledVector(out, 0.007); });
  const pos: number[] = [], uv: number[] = [], strip = (a: THREE.Vector3, b: THREE.Vector3) => { const y = BELT / 2; for (const [p, s] of [[a, -y], [b, -y], [b, y], [a, -y], [b, y], [a, y]] as const) { pos.push(p.x, p.y + s, p.z); uv.push(0, 0); } };
  for (let i = 0; i < STEPS; i++) strip(ring[i], ring[i + 1]);
  const belt = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); belt.computeVertexNormals();
  const at = (turn: number) => ring[Math.round((turn / (Math.PI * 2)) * STEPS) % STEPS], beside = (g: THREE.BufferGeometry, turn: number, out: number) => g.rotateY(turn).translate(at(turn).x + Math.sin(turn) * out, 0, at(turn).z + Math.cos(turn) * out);
  parts.Pelvis.push(solid(belt, '#0d0d10'), solid(new THREE.BoxGeometry(0.062, 0.044, 0.008).translate(0, DUTY.waist, at(0).z + 0.003), '#c9ccd2'), solid(beside(new THREE.BoxGeometry(0.055, 0.12, 0.034).translate(0, DUTY.waist - 0.02, 0), 1.9, 0.018), '#15171b'), solid(beside(new THREE.CylinderGeometry(0.004, 0.005, 0.11, 6).translate(0.015, DUTY.waist + 0.09, 0), 1.9, 0.018), '#15171b'), solid(beside(new THREE.BoxGeometry(0.075, 0.062, 0.026).translate(0, DUTY.waist - 0.008, 0), 4.4, 0.014), '#101013'));
  const front = (x: number, y: number) => [V(x, y, 0.6), V(x, y, 0)] as const;
  lay('Spine2', picture(0.082, 0.02, CELL.name), ...front(-0.09, 1.345)); lay('Spine2', picture(0.055, 0.055, CELL.badge), ...front(0.09, 1.355));
  if (vest) lay('Spine2', picture(0.25, 0.115, CELL.back), V(0, 1.3, -0.6), V(0, 1.3, 0));
  for (const [s, k] of [[1, 'L'], [-1, 'R']] as const) {
    lay(`${k}_Clavicle`, picture(0.05, 0.105, CELL.board), V(s * 0.125, 1.9, 0), V(s * 0.125, 1.2, 0), V(-s, 0, 0), 0.007);
    lay(`${k}_UpperArm`, picture(0.07, 0.07, CELL.patch), V(s * 0.6, 1.62, 0.02), V(s * 0.2, 1.33, 0.0), undefined, 0.011, true);
  }
  return (Object.entries(parts) as [Bone, THREE.BufferGeometry[]][]).filter(([, list]) => list.length).map(([bone, list]) => ({ bone, geometry: mergeGeometries(list.map((g) => { const p = g.index ? g.toNonIndexed() : g; for (const name of Object.keys(p.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) p.deleteAttribute(name); return p; })) }));
}

/** Hangs the uniform on the skeleton of somebody who stands in his rest pose. */
export function wearUniform(figure: THREE.Object3D, clothes: readonly THREE.BufferGeometry[], vest: boolean): void {
  const gear = made.get(vest) ?? sew(clothes, vest); made.set(vest, gear);
  for (const { bone, geometry } of gear) { const to = figure.getObjectByName(`Bip01_${bone}`); if (!to) continue; const mesh = new THREE.Mesh(geometry, material()); mesh.receiveShadow = true; figure.add(mesh); to.attach(mesh); }
}
