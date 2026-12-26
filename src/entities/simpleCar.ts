import * as THREE from 'three';
import { bake } from '../world/bake';
import { standard } from '../world/kit';
import { canvasTexture } from '../world/textures';
import type { CarStyle, CarUpdate, Vehicle } from './carModel';

type Station = readonly [z: number, half: number, low: number, high: number, inset: number];
const WHEELS = [[-0.8, 1.36], [0.8, 1.36], [-0.8, -1.34], [0.8, -1.34]] as const, WHEEL_RADIUS = 0.33;

/** Skins a smooth shell over cross-sections running nose to tail. */
function loft(stations: readonly Station[]) {
  const rings = stations.map(([z, w, lo, hi, inset]) => {
    const top = w - inset, mid = lo + (hi - lo) * 0.52;
    return [[-w * 0.9, lo], [-w, lo + 0.09], [-w * 1.012, mid], [-(w + top) / 2, hi - 0.05], [-top * 0.94, hi], [0, hi + 0.022], [top * 0.94, hi], [(w + top) / 2, hi - 0.05], [w * 1.012, mid], [w, lo + 0.09], [w * 0.9, lo]].map(([x, y]) => [x, y, z]);
  });
  const n = rings[0].length, pos = rings.flat(2), index: number[] = [];
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n), c = a + n, d = b + n; index.push(a, b, c, b, d, c); }
  for (const [r, flip] of [[0, false], [rings.length - 1, true]] as const) for (let i = 1; i + 1 < n; i++) { const t = [r * n, r * n + i, r * n + i + 1]; index.push(...(flip ? t : t.reverse())); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

// A compact Korean-style saloon: +z is the nose.
const BODY = loft([[2.27, 0.6, 0.34, 0.6, 0.06], [2.2, 0.76, 0.25, 0.69, 0.07], [1.98, 0.86, 0.22, 0.75, 0.09], [1.36, 0.895, 0.22, 0.85, 0.12], [0.78, 0.9, 0.22, 0.93, 0.13], [0, 0.9, 0.22, 0.95, 0.12], [-0.9, 0.9, 0.22, 0.98, 0.13], [-1.55, 0.89, 0.22, 1.0, 0.15], [-2.0, 0.85, 0.3, 0.99, 0.14], [-2.2, 0.77, 0.36, 0.96, 0.1], [-2.26, 0.66, 0.42, 0.9, 0.06]]);
const GLASS = loft([[0.98, 0.72, 0.88, 0.93, 0.03], [0.55, 0.755, 0.88, 1.18, 0.12], [0.12, 0.765, 0.88, 1.395, 0.17], [-0.45, 0.765, 0.88, 1.43, 0.18], [-0.95, 0.76, 0.88, 1.375, 0.17], [-1.45, 0.74, 0.88, 1.16, 0.12], [-1.86, 0.7, 0.88, 0.985, 0.03]]);
const ROOF = loft([[0.17, 0.6, 1.375, 1.405, 0.02], [-0.1, 0.61, 1.4, 1.435, 0.02], [-0.5, 0.61, 1.405, 1.447, 0.02], [-0.98, 0.6, 1.34, 1.385, 0.02]]);
const TYRE = new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.22, 28).rotateZ(Math.PI / 2);
const RIM = new THREE.CylinderGeometry(0.225, 0.225, 0.226, 24).rotateZ(Math.PI / 2), SPOKE = new THREE.BoxGeometry(0.236, 0.42, 0.05), ARCH = new THREE.CylinderGeometry(0.4, 0.4, 0.08, 28).rotateZ(Math.PI / 2);

const PLATES = 40, plates = new Map<string, THREE.CanvasTexture>();
/** A number plate; without a text, one of a small shared set, so that new cars never add textures. */
export function plateTexture(text = `${(1000 + Math.floor(Math.random() * PLATES) * 223).toString().replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])} ب`): THREE.CanvasTexture {
  const known = plates.get(text) ?? paintPlate(text); plates.set(text, known); return known;
}
const paintPlate = (text: string) => canvasTexture(256, 64, (g, w, h) => {
  g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1b1b1b'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, h - 6);
  g.fillStyle = '#111'; g.font = 'bold 40px "IBM Plex Sans Arabic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 3);
}, false);

let contactMap: THREE.Texture | undefined;
export const contactShadow = () => (contactMap ??= canvasTexture(64, 128, (g) => { g.filter = 'blur(9px)'; g.fillStyle = 'rgba(12,8,10,.85)'; g.fillRect(15, 17, 34, 94); }, false));

/** Stand-in made of plain shapes, used only when the vehicle models could not be loaded. */
export class SimpleCar implements Vehicle {
  readonly root = new THREE.Group();
  private readonly shell = new THREE.Group();
  private readonly wheels: { steer: THREE.Group; spin: THREE.Group; front: boolean }[] = [];
  private readonly tail = new THREE.MeshStandardMaterial({ color: '#7a0d12', emissive: '#ff1a1a', emissiveIntensity: 0.4, roughness: 0.25 });
  private readonly head = new THREE.MeshStandardMaterial({ color: '#eef4f7', emissive: '#fff3d0', emissiveIntensity: 0.2, roughness: 0.1 });
  private readonly paint: THREE.MeshPhysicalMaterial;
  private readonly rim: THREE.MeshStandardMaterial;
  private readonly beacons: THREE.MeshStandardMaterial[] = [];
  private readonly beams: THREE.SpotLight[] = [];

  constructor(style: CarStyle, withBeams = false) {
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = this.shell) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
    const block = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0) => { const m = add(new THREE.BoxGeometry(w, h, d), mat, x, y, z); m.rotation.y = ry; return m; };
    this.paint = new THREE.MeshPhysicalMaterial({ color: style.color, metalness: 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.8 });
    this.rim = new THREE.MeshStandardMaterial({ color: style.rims ?? '#c9ccd0', metalness: 0.85, roughness: 0.28 });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#10161b', metalness: 0.2, roughness: 0.05, clearcoat: 1, envMapIntensity: 2.2 }), black = standard('#111214', { roughness: 0.45 }), chrome = standard('#d5d8db', { metalness: 1, roughness: 0.15 }), rubber = standard('#17181a', { roughness: 0.95 });
    add(BODY, this.paint); add(GLASS, glass); add(ROOF, this.paint);
    // Face: slim grille pinched in the middle, swept headlights, lower intake.
    block(0.95, 0.12, 0.06, black, 0, 0.6, 2.255); block(0.98, 0.018, 0.07, chrome, 0, 0.665, 2.25); block(0.98, 0.018, 0.07, chrome, 0, 0.535, 2.262); block(0.12, 0.05, 0.075, chrome, 0, 0.6, 2.262);
    block(1.25, 0.13, 0.08, black, 0, 0.37, 2.215);
    for (const s of [-1, 1]) {
      block(0.36, 0.105, 0.14, this.head, s * 0.65, 0.625, 2.165, s * 0.42); block(0.14, 0.09, 0.06, black, s * 0.68, 0.4, 2.2, s * 0.35);
      block(0.34, 0.1, 0.1, this.tail, s * 0.57, 0.83, -2.2, -s * 0.34); block(0.2, 0.12, 0.13, this.paint, s * 0.99, 0.98, 0.72);
      block(0.02, 0.025, 2.5, chrome, s * 0.855, 0.945, -0.3); block(0.03, 0.03, 0.2, chrome, s * 0.915, 0.79, 0.1); block(0.03, 0.03, 0.2, chrome, s * 0.915, 0.8, -0.85);
      block(0.012, 0.62, 0.012, black, s * 0.912, 0.6, 0.62); block(0.012, 0.62, 0.012, black, s * 0.914, 0.6, -0.32); block(0.03, 0.44, 0.06, black, s * 0.71, 1.14, -0.4).rotation.z = s * 0.35;
      block(0.12, 0.05, 0.1, chrome, s * 0.5, 0.33, -2.2);
    }
    block(0.86, 0.035, 0.05, this.tail, 0, 0.84, -2.262); block(1.2, 0.16, 0.08, black, 0, 0.38, -2.2);
    const plate = new THREE.MeshStandardMaterial({ map: plateTexture(style.plate), roughness: 0.5 });
    block(0.5, 0.12, 0.02, plate, 0, 0.47, 2.27); block(0.5, 0.12, 0.02, plate, 0, 0.62, -2.265).rotation.y = Math.PI;
    for (const [x, z] of WHEELS) {
      const steer = new THREE.Group(), spin = new THREE.Group(), side = Math.sign(x);
      steer.position.set(x, WHEEL_RADIUS, z);
      add(ARCH, black, side * 0.872, WHEEL_RADIUS + 0.04, z);
      add(TYRE, rubber, 0, 0, 0, spin); add(RIM, black, 0, 0, 0, spin);
      for (let i = 0; i < 5; i++) add(SPOKE, this.rim, 0, 0, 0, spin).rotation.x = (i / 5) * Math.PI;
      steer.position.x = side * 0.83; bake(spin); steer.add(spin); this.root.add(steer); this.wheels.push({ steer, spin, front: z > 0 });
    }
    if (style.police) {
      const stripe = standard('#1b4fa0', { roughness: 0.3 });
      for (const s of [-1, 1]) block(0.02, 0.15, 3.3, stripe, s * 0.915, 0.62, 0);
      for (const [s, c] of [[-1, '#ff2020'], [1, '#2a62ff']] as const) { const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0 }); this.beacons.push(m); block(0.5, 0.13, 0.26, m, s * 0.27, 1.52, -0.35); }
    }
    if (withBeams) for (const s of [-1, 1]) {
      const beam = new THREE.SpotLight('#fff0cf', 0, 75, 0.5, 0.6, 1.2);
      beam.position.set(s * 0.6, 0.7, 2.3); beam.target.position.set(s * 1.2, -0.4, 16);
      this.shell.add(beam, beam.target); this.beams.push(beam);
    }
    bake(this.shell); this.root.add(this.shell);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 5.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: contactShadow(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -30 }));
    shade.position.y = 0.03; this.root.add(shade);
  }

  setRims(color: string) { this.rim.color.set(color); }
  /** The stand-in has no see-through cabin. */
  seat() { return this.shell; }
  setPaint(color: string) { this.paint.color.set(color); }

  update(o: CarUpdate) {
    for (const w of this.wheels) { w.spin.rotation.x += (o.speed * o.dt) / WHEEL_RADIUS; if (w.front) w.steer.rotation.y = o.steer; }
    this.shell.rotation.z = o.roll ?? 0; this.shell.rotation.x = o.pitch ?? 0; this.shell.position.y = o.heave ?? 0;
    this.tail.emissiveIntensity = o.braking ? 4 : 0.35 + o.night * 1.4;
    const lit = o.lightsOn === false ? 0 : o.night;
    this.head.emissiveIntensity = 0.2 + lit * 5;
    for (const b of this.beams) b.intensity = lit * 70; // never toggle visibility: a changed light count recompiles every shader
    this.beacons.forEach((b, i) => { b.emissiveIntensity = o.siren && Math.sin((o.time ?? 0) * 14) > 0 === (i === 0) ? 9 : 0.1; });
  }
}
