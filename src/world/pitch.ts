import * as THREE from 'three';
import { dist, type Vec2 } from '../core/math';
import { bake } from './bake';
import type { CollisionWorld } from './collision';
import type { HeightField } from './heightField';
import { cylinder, standard } from './kit';
import { canvasTexture } from './textures';

/** The real pitch beside the shops, corner by corner, starting with its northern end. */
const CORNERS: readonly Vec2[] = [[-236, -409], [-163, -423], [-143, -321], [-216, -307]];
const mid = (a: Vec2, b: Vec2, t = 0.5): Vec2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const NORTH = mid(CORNERS[0], CORNERS[1]), SOUTH = mid(CORNERS[3], CORNERS[2]), LONG = dist(...NORTH, ...SOUTH);
export const GOAL_WIDTH = 6, GOAL_HEIGHT = 2.3;
const INSET = 7, LINE = 0.12;
/** From the northern goal towards the southern one. */
const DOWN = Math.atan2(SOUTH[0] - NORTH[0], SOUTH[1] - NORTH[1]);
/** A goal line's middle, and the heading of a player who shoots at it. */
export interface Goal { x: number; z: number; shoot: number }
export const GOALS: readonly Goal[] = [{ x: mid(NORTH, SOUTH, INSET / LONG)[0], z: mid(NORTH, SOUTH, INSET / LONG)[1], shoot: DOWN + Math.PI }, { x: mid(SOUTH, NORTH, INSET / LONG)[0], z: mid(SOUTH, NORTH, INSET / LONG)[1], shoot: DOWN }];

export function createPitch(field: HeightField, world: CollisionWorld) {
  const group = new THREE.Group(), pos: number[] = [], sin = Math.sin(DOWN), cos = Math.cos(DOWN), centre = mid(NORTH, SOUTH);
  /** Pitch coordinates: u across, v from the centre towards the south. */
  const at = (u: number, v: number): Vec2 => [centre[0] + u * cos + v * sin, centre[1] - u * sin + v * cos];
  const stripe = (a: Vec2, b: Vec2) => {
    const l = dist(...a, ...b), n = Math.max(1, Math.ceil(l / 2)), nx = ((b[1] - a[1]) / l) * LINE / 2, nz = (-(b[0] - a[0]) / l) * LINE / 2, v = (p: Vec2, s: number) => { const [x, z] = at(p[0] + nx * s, p[1] + nz * s); return [x, field.at(x, z) + 0.085, z]; };
    for (let i = 0; i < n; i++) { const p = mid(a, b, i / n), q = mid(a, b, (i + 1) / n); pos.push(...v(p, 1), ...v(q, -1), ...v(q, 1), ...v(p, 1), ...v(p, -1), ...v(q, -1)); }
  };
  const w = 33, h = LONG / 2 - INSET, frame = (hw: number, from: number, to: number) => { stripe([-hw, from], [-hw, to]); stripe([hw, from], [hw, to]); stripe([-hw, to], [hw, to]); };
  frame(w, -h, h); stripe([-w, -h], [w, -h]); stripe([-w, 0], [w, 0]);
  for (const s of [-1, 1]) { frame(11, s * h, s * (h - 12)); stripe([-0.15, s * (h - 9)], [0.15, s * (h - 9)]); }
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, b = ((i + 1) / 28) * Math.PI * 2; stripe([Math.cos(a) * 7, Math.sin(a) * 7], [Math.cos(b) * 7, Math.sin(b) * 7]); }
  const lines = new THREE.BufferGeometry(); lines.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lines.computeVertexNormals();
  const chalk = new THREE.Mesh(lines, new THREE.MeshStandardMaterial({ color: '#dedccf', roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); chalk.receiveShadow = true; group.add(chalk);

  const white = standard('#e9e7df', { roughness: 0.5 }), net = canvasTexture(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.strokeStyle = '#f2f0e8'; c.lineWidth = 3; c.strokeRect(0, 0, 64, 64); }); net.wrapS = net.wrapT = THREE.RepeatWrapping;
  const mesh = new THREE.MeshStandardMaterial({ map: net, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1 });
  for (const goal of GOALS) {
    const g = new THREE.Group(), deep = 1.6, bar = cylinder(0.055, 0.055, GOAL_WIDTH, white, 0, 0, 0, 8); bar.rotation.z = Math.PI / 2; bar.position.set(0, GOAL_HEIGHT, 0); g.add(bar);
    for (const s of [-1, 1]) { const post = cylinder(0.055, 0.055, GOAL_HEIGHT, white, 0, 0, 0, 8); post.position.set((s * GOAL_WIDTH) / 2, GOAL_HEIGHT / 2, 0); g.add(post); }
    g.position.set(goal.x, field.at(goal.x, goal.z), goal.z); g.rotation.y = goal.shoot; bake(g);
    const sheet = (width: number, tall: number) => { const p = new THREE.PlaneGeometry(width, tall), uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width * 5, uv.getY(i) * tall * 5); return p; };
    const back = new THREE.Mesh(sheet(GOAL_WIDTH, Math.hypot(GOAL_HEIGHT, deep)), mesh); back.position.set(0, GOAL_HEIGHT / 2, deep / 2); back.rotation.x = -Math.atan2(deep, GOAL_HEIGHT); g.add(back);
    group.add(g);
    for (const s of [-1, 1]) world.addCircle(goal.x + Math.cos(goal.shoot) * s * (GOAL_WIDTH / 2), goal.z - Math.sin(goal.shoot) * s * (GOAL_WIDTH / 2), 0.12);
  }
  return group;
}
