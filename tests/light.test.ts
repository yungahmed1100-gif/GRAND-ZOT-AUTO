import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FEATURES, readSettings } from '../src/core/settings';
import { blurOf } from '../src/game/blur';
import { Effects } from '../src/game/effects';
import { beamsOf, conesOf, gradeOf } from '../src/game/grading';
import { installSoftShadow } from '../src/world/softShadow';

describe('streaks at speed', () => {
  const at = (kmh: number, o = {}) => blurOf({ kmh, driving: true, allowed: true, calm: false, ...o });
  it('begin above 60 km/h and grow', () => { expect(at(55)).toBe(0); expect(at(90)).toBeGreaterThan(0); expect(at(120)).toBeGreaterThan(at(90)); expect(at(400)).toBe(1); });
  it('stay away on foot, when switched off and for people who ask for less motion', () => { for (const o of [{ driving: false }, { allowed: false }, { calm: true }]) expect(at(140, o)).toBe(0); });
  it('can be switched off in the settings, and nonsense counts as the default', () => { expect(readSettings('{"blur":false}').blur).toBe(false); expect(readSettings('{"blur":7}').blur).toBe(true); });
});

describe('light in the air', () => {
  const clear = { dust: 0, cloud: 0, rain: 0 };
  it('is strongest with a low sun and in dust', () => { expect(beamsOf({ sunHeight: 0.15, ...clear })).toBeGreaterThan(beamsOf({ sunHeight: 0.95, ...clear })); expect(beamsOf({ sunHeight: 0.9, ...clear, dust: 1 })).toBeGreaterThan(beamsOf({ sunHeight: 0.9, ...clear })); });
  it('is gone at night, in rain and nearly gone under clouds', () => { expect(beamsOf({ sunHeight: -0.2, ...clear })).toBe(0); expect(beamsOf({ sunHeight: 0.5, ...clear, rain: 1 })).toBe(0); expect(beamsOf({ sunHeight: 0.5, ...clear, cloud: 1 })).toBeLessThan(0.05); });
  it('shows lamp cones only after dark', () => { expect(conesOf(0, 1, 1)).toBe(0); expect(conesOf(1, 0.5, 0)).toBeGreaterThan(conesOf(1, 0, 0)); });
  it('tints every hour only a little', () => { for (const h of [-0.5, 0, 0.1, 0.5, 1]) for (const n of [0, 1]) for (const part of gradeOf(h, n, 0.5)) for (const v of part) { expect(v).toBeGreaterThan(0.9); expect(v).toBeLessThan(1.1); } });
});

describe('dust, spray and sparks', () => {
  it('are drawn in one call, never more than allowed, and end', () => {
    const e = new Effects(); e.setLimit(50); for (let i = 0; i < 200; i++) e.smoke(i, 0, 0); expect(e.count).toBe(50); expect(e.mesh.visible).toBe(false);
    e.update(0.1); expect(e.mesh.visible).toBe(true); expect((e.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount).toBe(50);
    for (let i = 0; i < 200; i++) e.update(0.1); expect(e.count).toBe(0); expect(e.mesh.visible).toBe(false);
  });
  it('never fall through the ground for good', () => { const e = new Effects(); e.emit('leaf', 0, 2, 0, '#fff', [0, 0, 0], 0); for (let i = 0; i < 50; i++) e.update(0.1); const a = e.mesh.geometry.getAttribute('place'); expect(a.getY(0)).toBeGreaterThanOrEqual(0); });
  it('are fewer on weaker devices', () => { expect(FEATURES.low.motes).toBeLessThan(FEATURES.medium.motes); expect(FEATURES.medium.motes).toBeLessThan(FEATURES.high.motes); });
});

it('three.js still has the shadow shader that the soft shadows change', () => { installSoftShadow(); expect(THREE.ShaderChunk.shadowmap_pars_fragment).toContain('sWide'); });
