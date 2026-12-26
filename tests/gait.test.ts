import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { choose, fade, lastStep, PoseKeeper, type MotionFrame } from '../src/entities/gait';
import { Footwork, bendKnee, loosePin, pin } from '../src/entities/limbs';

/** Feet that swing against each other, as in the captured clips. */
const clip = (name: MotionFrame['clip'], natural: number, reach: number): MotionFrame[] => Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, s = Math.sin(a) * reach, v = Math.cos(a) * reach * 6; return { clip: name, time: i / 24, natural, feet: [0.1, 0.1, s, -0.1, 0.1, -s], pace: [0, 0, v, 0, 0, -v] }; });
const LIBRARY = [...clip('idle', 0, 0.01), ...clip('walk', 1.4, 0.3), ...clip('run', 3.1, 0.5)];
const at = (i: number) => LIBRARY[i];

test('speed decides between standing, walking and running', () => { const q = { feet: at(0).feet, pace: at(0).pace }; expect(choose(LIBRARY, { ...q, speed: 0 }).clip).toBe('idle'); expect(choose(LIBRARY, { ...q, speed: 1.3 }).clip).toBe('walk'); expect(choose(LIBRARY, { ...q, speed: 6 }).clip).toBe('run'); });
test('he runs on from the frame whose feet are where his feet are', () => { for (const i of [26, 31, 38, 44]) { const f = choose(LIBRARY, { feet: at(i).feet, pace: at(i).pace, speed: 5, now: 'walk' }); expect(f.clip).toBe('run'); expect(Math.abs(((f.time - at(i).time + 1.5) % 1) - 0.5)).toBeLessThan(0.13); } });
test('near the border he keeps the gait he has', () => { const q = { feet: at(26).feet, pace: at(26).pace, speed: 2.6 }; expect(choose(LIBRARY, { ...q, now: 'walk' }).clip).toBe('walk'); expect(choose(LIBRARY, { ...q, now: 'run' }).clip).toBe('run'); });
test('a transition starts at the old pose and ends flat', () => { expect(fade(0)).toBe(1); expect(fade(1)).toBe(0); expect(fade(2)).toBe(0); expect(1 - fade(0.02)).toBeLessThan(0.01); });

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
test('the knee bends forward and both bones keep their length', () => {
  const hip = V(0, 0.9, 0), knee = bendKnee(hip, V(0, 0.5, 0.05), V(0, 0.25, 0.1), 0.42, 0.42, V(0, 0, 1)); expect(knee.distanceTo(hip)).toBeCloseTo(0.42, 3); expect(knee.distanceTo(V(0, 0.25, 0.1))).toBeCloseTo(0.42, 3); expect(knee.z).toBeGreaterThan(0.1);
  expect(Number.isFinite(bendKnee(hip, V(0, 0.48, 0), V(0, -2, 0), 0.42, 0.42, V(0, 0, 1)).y)).toBe(true);
});
/** A minimal pair of legs with the names of the captured skeleton. */
function legs() {
  const root = new THREE.Group(), figure = new THREE.Group(), bone = (name: string, parent: THREE.Object3D, x: number, y: number, z = 0) => { const b = new THREE.Bone(); b.name = `Bip01_${name}`; b.position.set(x, y, z); parent.add(b); return b; };
  root.add(figure); const pelvis = bone('Pelvis', figure, 0, 0.92); for (const [s, x] of [['L', 0.1], ['R', -0.1]] as const) { const thigh = bone(`${s}_Thigh`, pelvis, x, 0), calf = bone(`${s}_Calf`, thigh, 0, -0.42, 0.03); bone(`${s}_Foot`, calf, 0, -0.41, -0.03); }
  return { root, figure, foot: (s: string) => figure.getObjectByName(`Bip01_${s}_Foot`)!.getWorldPosition(V(0, 0, 0)) };
}
test('on a slope each foot finds its own ground', () => {
  const { root, figure, foot } = legs(), ground = (x: number) => x * 0.6, work = new Footwork(root, figure); root.updateMatrixWorld(true); const rest = foot('L').y, pose = figure.clone();
  for (let i = 0; i < 90; i++) { figure.traverse((o) => { const p = pose.getObjectByName(o.name); if (p && o.name) { o.position.copy(p.position); o.quaternion.copy(p.quaternion); } }); work.update(ground, 1 / 60); }
  root.updateMatrixWorld(true); expect(foot('L').y - rest).toBeCloseTo(0.06, 1); expect(foot('L').y - foot('R').y).toBeCloseTo(0.12, 1);
});
test('the ground under the old step is not added a second time when the clip changes', () => {
  const { figure } = legs(), keeper = new PoseKeeper(figure), pelvis = figure.getObjectByName('Bip01_Pelvis')!; let low = 1;
  for (let i = 0; i < 40; i++) { keeper.restore(); keeper.settle(1 / 60, i % 2 ? 0.3 : 0); keeper.keep('legs'); pelvis.position.y -= 0.1; keeper.keep('rest'); low = Math.min(low, pelvis.position.y); }
  expect(low).toBeCloseTo(0.82, 5);
});

describe('starts, stops and standing shoes', () => {
  const f = (clip: MotionFrame['clip'], natural: number, z = 0): MotionFrame => ({ clip, time: 0, natural, feet: [0.1, 0.1, z, -0.1, 0.1, -z], pace: [0, 0, 0, 0, 0, 0] });
  const at0 = f('idle', 0), frames = [f('idle', 0), f('walk', 1.4), f('run', 3.1), f('start', 0.5), f('stop', 0.9), f('runStart', 1.4), f('runStop', 2.2)], at = (speed: number, gain: number, now: MotionFrame['clip'], over?: 'stop' | 'start') => choose(frames, { speed, gain, now, over, feet: [0.1, 0.1, 0, -0.1, 0.1, 0], pace: [0, 0, 0, 0, 0, 0] }).clip;
  test('he sets off with a first step and brakes with a last one', () => { expect(at(0.5, 8, 'idle')).toBe('start'); expect(at(2.2, -20, 'run')).toBe('runStop'); expect(at(0.9, -8, 'walk')).toBe('stop'); });
  test('once he stands, the last step goes on from where his shoes are', () => { const tail = [0.4, 0.2, 0.05].map((z) => f('stop', 0.3, z)); expect(lastStep(tail, [0.1, 0.1, 0.19, -0.1, 0.1, -0.19])).toBe(tail[1]); expect(lastStep(LIBRARY, at0.feet)).toBeNull(); });
  test('at an even pace he just walks, and nobody starts out of a walk', () => { expect(at(1.4, 0, 'walk')).toBe('walk'); expect(at(1.2, 6, 'walk')).toBe('walk'); expect(at(1.2, 0, 'start', 'start')).toBe('walk'); });
  test('a standing shoe moves less than 2 cm while the body goes on, and catches up without a jump', () => {
    let p = loosePin(), x = 0, before = 0, jump = 0; const spots: number[] = [];
    for (let i = 0; i < 60; i++) { x += 0.004; const down = i < 30; p = pin(p, x, 0, down, 1 / 60); const shoe = x + p.dx; if (down) spots.push(shoe); if (i) jump = Math.max(jump, Math.abs(shoe - before)); before = shoe; }
    expect(Math.max(...spots) - Math.min(...spots)).toBeLessThan(0.02); expect(jump).toBeLessThan(0.05); expect(Math.abs(p.dx)).toBeLessThan(0.01);
  });
  test('a shoe left too far behind lets go until the next step', () => { let p = loosePin(), x = 0; for (let i = 0; i < 40; i++) { x += 0.05; p = pin(p, x, 0, true, 1 / 60); expect(Math.hypot(p.dx, p.dz)).toBeLessThan(0.2); } expect(p.held).toBe(false); });
});
