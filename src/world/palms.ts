import * as THREE from 'three';
import { createRng, type Vec2 } from '../core/math';
import type { CollisionWorld } from './collision';
import type { HeightField } from './heightField';
import { VIEW } from './reach';
import { THROUGH, leafGlow } from './through';
import { sway, swayShadow } from './wind';
import { frondTexture, palmBarkTexture } from './textures';

const CHUNK = 80, HIGH_DETAIL = 62, MID_DETAIL = 165, MAX_DISTANCE = 950;

const CROWN_HEIGHT = 6.5, GOLDEN_ANGLE = 2.39996;

/**
 * A full date palm crown. Young fronds stand up in the middle, older ones arch over, and the oldest hang against the trunk.
 * Each frond is a shallow V of two strips, coloured from fresh grey-green to straw.
 */
function crown(fronds: number, segments: number, hanging: number, seed: number, breadth = 1) {
  const rnd = createRng(seed), pos: number[] = [], uv: number[] = [], normal: number[] = [], tint: number[] = [];
  const fresh = new THREE.Color('#dfe6cf'), old = new THREE.Color('#e9d59b'), dead = new THREE.Color('#b08a58');
  for (let f = 0; f < fronds + hanging; f++) {
    const isDead = f >= fronds, age = isDead ? 1 : f / fronds, yaw = f * GOLDEN_ANGLE + rnd() * 0.3, c = Math.cos(yaw), s = Math.sin(yaw);
    const lift = isDead ? -1.05 - rnd() * 0.3 : 1.35 - age * 1.45 + (rnd() - 0.5) * 0.16, length = isDead ? 2.1 + rnd() * 0.6 : 3.5 + rnd() * 0.8 - (1 - age) * 0.5, bend = isDead ? 0.25 : 1.15 + age * 0.5 + rnd() * 0.25;
    const colour = isDead ? dead : fresh.clone().lerp(old, Math.max(0, age - 0.55) * 1.1), dim = 0.75 + rnd() * 0.3;
    let r = 0.1, y = CROWN_HEIGHT - age * 0.35;
    const spine = [[r, y, lift]];
    for (let i = 1; i <= segments; i++) { const angle = lift - bend * (i / segments) ** 1.4; r += (Math.cos(angle) * length) / segments; y += (Math.sin(angle) * length) / segments; spine.push([r, y, angle]); }
    for (let i = 0; i < segments; i++) for (const side of [-1, 1]) {
      const point = (k: number, edge: number) => {
        const [pr, py, angle] = spine[k], half = edge * 0.52 * breadth, fold = edge * 0.2, out = pr - Math.sin(angle) * fold;
        pos.push(c * out - s * half * side, py + Math.cos(angle) * fold, s * out + c * half * side); uv.push(0.5 + side * edge * 0.5, k / segments);
        const n = new THREE.Vector3(c * (0.35 - Math.sin(angle) * 0.5), 0.9, s * (0.35 - Math.sin(angle) * 0.5)).normalize(); normal.push(n.x, n.y, n.z);
        const depth = dim * (0.55 + 0.45 * Math.min(1, pr / 1.4)); tint.push(colour.r * depth, colour.g * depth, colour.b * depth);
      };
      point(i, 0); point(i, 1); point(i + 1, 1); point(i, 0); point(i + 1, 1); point(i + 1, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', pos, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', tint, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  return g;
}

/** Trunk with a swollen foot and a thicker head where the frond stubs are still fresh. */
function trunkShape(around: number, up: number) {
  const g = new THREE.LatheGeometry(Array.from({ length: up + 1 }, (_, i) => { const t = i / up; return new THREE.Vector2(0.2 + 0.13 * Math.exp(-t * 9) + 0.07 * Math.max(0, t - 0.86) * 7, t * CROWN_HEIGHT - 0.1); }), around), uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 9);
  return g;
}

export function createPalms(spots: readonly Vec2[], field: HeightField, world: CollisionWorld) {
  const group = new THREE.Group(), rnd = createRng(8), byChunk = new Map<string, Vec2[]>();
  for (const p of spots) { const k = `${Math.floor(p[0] / CHUNK)},${Math.floor(p[1] / CHUNK)}`; const l = byChunk.get(k); if (l) l.push(p); else byChunk.set(k, [p]); world.addCircle(p[0], p[1], 0.32); }
  const bark = palmBarkTexture(), leaf = new THREE.MeshStandardMaterial({ map: frondTexture(), vertexColors: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.7 }), wood = new THREE.MeshStandardMaterial({ map: bark, bumpMap: bark, bumpScale: 5, roughness: 1 });
  // Both faces of a leaf take the light from above, so the shaded side of the crown does not turn black.
  leaf.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );').replace('#include <common>', '#include <common>\nuniform float uThrough;').replace('#include <lights_fragment_maps>', `${leafGlow}\n#include <lights_fragment_maps>`); Object.assign(shader.uniforms, THROUGH); };
  // Crowns across town stand still: nobody could see them move. Shadows bend with whatever casts them.
  const farLeaf = leaf.clone(), farWood = wood.clone(); farLeaf.onBeforeCompile = leaf.onBeforeCompile; sway(leaf, 'frond'); sway(wood, 'trunk');
  const shade = new Map<THREE.Material, THREE.Material>([[leaf, swayShadow(leaf, 'frond')], [wood, swayShadow(wood, 'trunk')]]), high = crown(46, 5, 9, 3), mid = crown(28, 3, 4, 3, 1.3), low = crown(13, 2, 0, 4, 2), trunk = trunkShape(8, 11), post = trunkShape(6, 6), stub = trunkShape(4, 1);
  const chunks = [...byChunk].map(([, list]) => {
    const near = new THREE.Group(), middle = new THREE.Group(), far = new THREE.Group(), matrices = list.map(([x, z]) => {
      const s = 0.72 + rnd() * 0.6;
      return new THREE.Matrix4().compose(new THREE.Vector3(x, field.at(x, z) - 0.1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.12, rnd() * 6.3, (rnd() - 0.5) * 0.12)), new THREE.Vector3(s, s * (0.8 + rnd() * 0.5), s));
    });
    const add = (to: THREE.Group, g: THREE.BufferGeometry, m: THREE.Material, shadow: boolean) => { const mesh = new THREE.InstancedMesh(g, m, matrices.length); matrices.forEach((x, i) => mesh.setMatrixAt(i, x)); mesh.castShadow = shadow; mesh.customDepthMaterial = shade.get(m); mesh.computeBoundingSphere(); to.add(mesh); };
    add(near, high, leaf, true); add(near, trunk, wood, true); add(middle, mid, leaf, true); add(middle, post, wood, false); add(far, low, farLeaf, false); add(far, stub, farWood, false);
    group.add(near, middle, far);
    return { near, middle, far, x: list.reduce((a, p) => a + p[0], 0) / list.length, z: list.reduce((a, p) => a + p[1], 0) / list.length };
  });
  return {
    group,
    update(x: number, z: number) {
      const high = VIEW.fineShadows ? HIGH_DETAIL * VIEW.reach : 0, mid = MID_DETAIL * VIEW.reach * (VIEW.fineShadows ? 1 : 0.55);
      for (const c of chunks) { const d = Math.hypot(c.x - x, c.z - z); c.near.visible = d < high; c.middle.visible = d >= high && d < mid; c.far.visible = d >= mid && d < MAX_DISTANCE * VIEW.reach; }
    },
  };
}
