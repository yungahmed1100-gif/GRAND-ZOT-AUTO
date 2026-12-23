import * as THREE from 'three';
import { damp } from '../core/math';
import { bake } from '../world/bake';
import { canvasTexture } from '../world/textures';

export interface Look { headgear: 'kumma' | 'massar' | 'hijab' | 'cap'; robe: string; accent: string; skin: string; width?: number; height?: number; beard?: 'none' | 'short' | 'full' | 'grey'; glasses?: boolean }
export const HAIDOZO: Look = { headgear: 'kumma', robe: '#f7f6f2', accent: '#8c1c2f', skin: '#b98260', beard: 'short' };

const embroidered = (accent: string) => canvasTexture(256, 64, (g, w, h) => {
  g.fillStyle = '#f8f5ec'; g.fillRect(0, 0, w, h);
  g.strokeStyle = g.fillStyle = accent; g.lineWidth = 2.5;
  for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 10); g.lineTo(x + 32, 32); g.lineTo(x + 16, 54); g.closePath(); g.stroke(); g.beginPath(); g.arc(x + 16, 32, 5, 0, 7); g.fill(); g.fillRect(x, 2, 14, 3); g.fillRect(x, 59, 14, 3); }
});
const checked = (accent: string) => canvasTexture(128, 128, (g, w, h) => {
  g.fillStyle = '#f3ead8'; g.fillRect(0, 0, w, h); g.fillStyle = accent; g.globalAlpha = 0.75;
  for (let y = 0; y < h; y += 32) { g.fillRect(0, y, w, 9); for (let x = (y / 32) % 2 ? 16 : 0; x < w; x += 32) { g.beginPath(); g.arc(x, y + 20, 6, 0, 7); g.fill(); } }
});

/** Procedural Omani figure: dishdasha or abaya, headgear, face and a simple walk cycle. */
export class Character {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly arms: THREE.Group[] = [];
  private readonly legs: THREE.Group[] = [];
  private phase = Math.random() * 6;
  private stride = 0;

  constructor(look: Look) {
    const wide = look.width ?? 1, skin = new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.75 }), cloth = new THREE.MeshStandardMaterial({ color: look.robe, roughness: 0.82, side: THREE.DoubleSide }), dark = new THREE.MeshStandardMaterial({ color: '#1d1512', roughness: 0.9 }), leather = new THREE.MeshStandardMaterial({ color: '#4c3020', roughness: 0.7 });
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };

    const outline = [[0.27, 0.1], [0.25, 0.35], [0.225, 0.7], [0.215, 0.95], [0.225, 1.15], [0.235, 1.3], [0.2, 1.42], [0.09, 1.49], [0.07, 1.53]].map(([r, y]) => new THREE.Vector2(r, y));
    add(this.body, new THREE.LatheGeometry(outline, 24).scale(wide * 1.02, 1, 0.68 * (0.7 + wide * 0.3)), cloth);
    if (wide > 1.2) add(this.body, new THREE.SphereGeometry(0.25, 18, 14).scale(wide * 0.85, 1, 0.95), cloth, 0, 0.98, 0.09);
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 0.235 * wide, 1.38, 0);
      add(arm, new THREE.SphereGeometry(0.075, 12, 8), cloth);
      add(arm, new THREE.CylinderGeometry(0.068, 0.082, 0.54, 12), cloth, s * 0.02, -0.28, 0);
      add(arm, new THREE.SphereGeometry(0.05, 10, 8).scale(0.8, 1.35, 0.6), skin, s * 0.02, -0.61, 0);
      arm.rotation.z = s * 0.09; this.arms.push(arm); this.body.add(arm);
      const leg = new THREE.Group();
      leg.position.set(s * 0.1, 0.55, 0);
      add(leg, new THREE.CylinderGeometry(0.05, 0.045, 0.5, 8), skin, 0, -0.25, 0);
      add(leg, new THREE.BoxGeometry(0.1, 0.05, 0.27), leather, 0, -0.52, 0.05);
      this.legs.push(leg); this.root.add(leg);
    }
    const head = new THREE.Group();
    head.position.y = 1.64;
    add(this.body, new THREE.CylinderGeometry(0.052, 0.06, 0.12, 12), skin, 0, 1.54, 0);
    add(head, new THREE.SphereGeometry(0.118, 24, 18).scale(0.88, 1.16, 0.98), skin);
    add(head, new THREE.ConeGeometry(0.02, 0.06, 8).rotateX(-0.35), skin, 0, -0.005, 0.12);
    const white = new THREE.MeshStandardMaterial({ color: '#f6f2ea', roughness: 0.3 });
    for (const s of [-1, 1]) {
      add(head, new THREE.SphereGeometry(0.0165, 10, 8).scale(1.25, 0.8, 0.6), white, s * 0.039, 0.022, 0.104);
      add(head, new THREE.SphereGeometry(0.0085, 8, 6), dark, s * 0.039, 0.022, 0.114);
      add(head, new THREE.BoxGeometry(0.04, 0.009, 0.012), dark, s * 0.039, 0.05, 0.108).rotation.z = -s * 0.1;
      if (look.headgear !== 'hijab') add(head, new THREE.SphereGeometry(0.024, 8, 8).scale(0.5, 1.1, 0.8), skin, s * 0.104, 0, 0);
      if (look.glasses) { const ring = add(head, new THREE.TorusGeometry(0.028, 0.004, 6, 16), dark, s * 0.039, 0.02, 0.121); ring.castShadow = false; }
    }
    add(head, new THREE.BoxGeometry(0.045, 0.008, 0.01), new THREE.MeshStandardMaterial({ color: '#8a4a3c' }), 0, -0.057, 0.106);
    if (look.beard && look.beard !== 'none') {
      const hair = look.beard === 'grey' ? new THREE.MeshStandardMaterial({ color: '#c9c5be', roughness: 1 }) : dark;
      const full = look.beard !== 'short';
      add(head, new THREE.SphereGeometry(0.112, 20, 12, 0, Math.PI, Math.PI * 0.6, Math.PI * 0.4).scale(0.93, full ? 1.42 : 1.22, 1.03), hair, 0, 0.012, 0.002);
      add(head, new THREE.BoxGeometry(0.06, 0.012, 0.012), hair, 0, -0.04, 0.112);
    }
    if (look.headgear === 'kumma') {
      add(head, new THREE.CylinderGeometry(0.108, 0.115, 0.095, 24, 1, true).scale(0.94, 1, 1.02), new THREE.MeshStandardMaterial({ map: embroidered(look.accent), roughness: 0.9 }), 0, 0.105, -0.004);
      add(head, new THREE.CylinderGeometry(0.1, 0.108, 0.014, 24).scale(0.94, 1, 1.02), new THREE.MeshStandardMaterial({ color: '#f8f5ec' }), 0, 0.157, -0.004);
      add(this.body, new THREE.CylinderGeometry(0.007, 0.016, 0.16, 8), new THREE.MeshStandardMaterial({ color: '#f1ead9' }), 0.03, 1.4, 0.15);
    } else if (look.headgear === 'massar') {
      const wrap = new THREE.MeshStandardMaterial({ map: checked(look.accent), roughness: 0.95 });
      add(head, new THREE.TorusGeometry(0.098, 0.034, 10, 24).rotateX(Math.PI / 2 - 0.14), wrap, 0, 0.075, 0); add(head, new THREE.TorusGeometry(0.09, 0.034, 10, 24).rotateX(Math.PI / 2 + 0.16), wrap, 0, 0.11, 0);
      add(head, new THREE.SphereGeometry(0.1, 20, 10, 0, 7, 0, Math.PI / 2), wrap, 0, 0.1, 0);
    } else if (look.headgear === 'hijab') {
      const scarf = new THREE.MeshStandardMaterial({ color: look.accent, roughness: 0.75, side: THREE.DoubleSide });
      add(head, new THREE.SphereGeometry(0.135, 24, 18, Math.PI * 0.82, Math.PI * 1.36).scale(0.94, 1.14, 1), scarf, 0, 0.006, -0.012);
      add(head, new THREE.TorusGeometry(0.1, 0.024, 10, 28).scale(0.86, 1.2, 1), scarf, 0, 0, 0.066);
      add(this.body, new THREE.SphereGeometry(0.17, 20, 12, 0, 7, 0, Math.PI * 0.55).scale(1.18, 0.95, 0.85), scarf, 0, 1.36, 0);
    } else {
      const cap = new THREE.MeshStandardMaterial({ color: look.accent, roughness: 0.6 });
      add(head, new THREE.CylinderGeometry(0.135, 0.112, 0.07, 24), cap, 0, 0.115, 0); add(head, new THREE.CylinderGeometry(0.1, 0.11, 0.012, 20).scale(1, 1, 0.8), dark, 0, 0.077, 0.07);
    }
    this.body.add(head); this.root.add(this.body);
    [...this.arms, ...this.legs].forEach((limb) => bake(limb)); bake(this.body, this.arms);
    this.root.scale.setScalar(look.height ?? 1);
  }

  animate(speed: number, dt: number, airborne = false) {
    this.stride += (Math.min(1, speed / 5) - this.stride) * damp(10, dt);
    this.phase += dt * (3 + speed * 1.75);
    const swing = Math.sin(this.phase) * this.stride, idle = Math.sin(this.phase * 0.5) * 0.02;
    this.legs[0].rotation.x = airborne ? 0.5 : swing * 0.75; this.legs[1].rotation.x = airborne ? -0.3 : -swing * 0.75;
    this.arms[0].rotation.x = -swing * 0.8 + idle; this.arms[1].rotation.x = swing * 0.8 - idle;
    this.body.rotation.y = swing * 0.1;
    this.body.position.y = Math.abs(Math.cos(this.phase)) * 0.045 * this.stride;
    this.body.rotation.x = this.stride * 0.09;
  }
}
