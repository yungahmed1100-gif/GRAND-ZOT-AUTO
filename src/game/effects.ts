import * as THREE from 'three';
import { canvasTexture } from '../world/textures';

const PUFFS = 140;
/** Tyre smoke, plus the glowing beacon that marks objectives. */
export class Effects {
  readonly group = new THREE.Group();
  private readonly puffs: { sprite: THREE.Sprite; life: number; vx: number; vz: number }[] = [];
  private readonly beacons: THREE.Mesh[] = [];
  private next = 0;
  constructor() {
    const smoke = canvasTexture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, false);
    for (let i = 0; i < PUFFS; i++) { const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke, transparent: true, opacity: 0, depthWrite: false, color: '#d9cdbd' })); sprite.visible = false; this.group.add(sprite); this.puffs.push({ sprite, life: 0, vx: 0, vz: 0 }); }
    const fade = canvasTexture(4, 128, (g) => { const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = r; g.fillRect(0, 0, 4, 128); }, false);
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.55, 48, 1, true).translate(0, 0.42, 0), new THREE.MeshBasicMaterial({ map: fade, color: '#ff4f8b', transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.visible = false; this.beacons.push(m); this.group.add(m); }
  }
  smoke(x: number, y: number, z: number, colour = '#d9cdbd') {
    const p = this.puffs[this.next++ % PUFFS];
    Object.assign(p, { life: 1, vx: Math.random() - 0.5, vz: Math.random() - 0.5 }); p.sprite.material.color.set(colour); p.sprite.position.set(x, y + 0.2, z); p.sprite.visible = true;
  }
  update(dt: number, time: number, targets: readonly { x: number; y: number; z: number; color: string }[]) {
    for (const p of this.puffs) {
      if (p.life <= 0) continue;
      p.life -= dt * 0.95; const s = 0.8 + (1 - p.life) * 2.6;
      p.sprite.position.x += p.vx * dt; p.sprite.position.z += p.vz * dt; p.sprite.position.y += dt * 0.7; p.sprite.scale.setScalar(s); p.sprite.material.opacity = Math.max(0, p.life) * 0.38; p.sprite.visible = p.life > 0;
    }
    this.beacons.forEach((b, i) => { const t = targets[i]; b.visible = Boolean(t); if (!t) return; b.position.set(t.x, t.y - 0.2, t.z); (b.material as THREE.MeshBasicMaterial).color.set(t.color); const s = 1 + Math.sin(time * 3) * 0.06; b.scale.set(s, 1, s); });
  }
}
