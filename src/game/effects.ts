import * as THREE from 'three';
import { canvasTexture } from '../world/textures';
import { windAt } from '../world/wind';
import { damp } from '../core/math';

const PUFFS = 140, CARRIED = 0.8;
/** Tyre smoke. */
export class Effects {
  readonly group = new THREE.Group();
  private readonly puffs: { sprite: THREE.Sprite; life: number; vx: number; vz: number }[] = [];
  private next = 0;
  constructor() {
    const smoke = canvasTexture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, false);
    for (let i = 0; i < PUFFS; i++) { const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke, transparent: true, opacity: 0, depthWrite: false, color: '#d9cdbd' })); sprite.visible = false; this.group.add(sprite); this.puffs.push({ sprite, life: 0, vx: 0, vz: 0 }); }
  }
  smoke(x: number, y: number, z: number, colour = '#d9cdbd') {
    const p = this.puffs[this.next++ % PUFFS];
    Object.assign(p, { life: 1, vx: Math.random() - 0.5, vz: Math.random() - 0.5 }); p.sprite.material.color.set(colour); p.sprite.position.set(x, y + 0.2, z); p.sprite.visible = true;
  }
  update(dt: number) {
    for (const p of this.puffs) {
      if (p.life <= 0) continue;
      p.life -= dt * 0.95; const s = 0.8 + (1 - p.life) * 2.6;
      const [wx, wz] = windAt(p.sprite.position.x, p.sprite.position.z), k = damp(1.6, dt); p.vx += (wx * CARRIED - p.vx) * k; p.vz += (wz * CARRIED - p.vz) * k;
      p.sprite.position.x += p.vx * dt; p.sprite.position.z += p.vz * dt; p.sprite.position.y += dt * 0.7; p.sprite.scale.setScalar(s); p.sprite.material.opacity = Math.max(0, p.life) * 0.38; p.sprite.visible = p.life > 0;
    }
  }
}
