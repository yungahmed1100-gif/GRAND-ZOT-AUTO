import * as THREE from 'three';
import { parkedCar } from '../../entities/carModel';
import { VIEW } from '../reach';
import type { ParkedKind } from './yards';

export interface Standing { kind: ParkedKind; m: THREE.Matrix4; color: THREE.Color }
/** Metres within which a parked car shows its door handles and wheel nuts, and how far he walks before it is decided again. */
const CLOSE = 34, STRIDE = 4, /** At most so many detailed cars at once, or a full car park costs more than the rest of the street. */ MOST = 10, /** Beyond this a parked car throws no shadow: it would be a few pixels. */ SHADED = 70;

/** Every parked car of the town in two draw calls, one for paint and one for the rest. Each car shows the model that suits its distance. */
export function parkedCars(cars: readonly Standing[], range: number) {
  const group = new THREE.Group(), kinds = [...new Set(cars.map((c) => c.kind))], models = new Map(kinds.map((k) => [k, { full: parkedCar(k), lite: parkedCar(k, true) }] as const)), gone = new Set<number>(), at = { x: Infinity, z: Infinity };
  for (const [kind, m] of models) if (!m.full || !m.lite) { models.delete(kind); cars.forEach((c, i) => { if (c.kind === kind) gone.add(i); }); } // a missing model hides its own kind only
  if (!models.size) return { group, hide(i: number) { gone.add(i); }, update() {} };
  const materials = { paint: new THREE.MeshPhysicalMaterial({ metalness: 0.25, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 }), rest: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.2 }) };
  const batches = (['paint', 'rest'] as const).map((part) => {
    const shapes = [...models].flatMap(([kind, m]) => (['full', 'lite'] as const).map((size) => ({ key: `${kind}-${size}`, g: m[size]![part] }))), sum = (get: (g: THREE.BufferGeometry) => number) => shapes.reduce((n, s) => n + get(s.g), 0);
    const mesh = new THREE.BatchedMesh(cars.length, sum((g) => g.getAttribute('position').count), sum((g) => g.index?.count ?? 0), materials[part]), ids = new Map(shapes.map((s) => [s.key, mesh.addGeometry(s.g)] as const)); for (const s of shapes) s.g.dispose();
    cars.forEach((c, i) => { mesh.addInstance(ids.get(`${c.kind}-lite`) ?? 0); mesh.setMatrixAt(i, c.m); if (part === 'paint') mesh.setColorAt(i, c.color); mesh.setVisibleAt(i, false); });
    mesh.castShadow = mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false; group.add(mesh);
    const batch = { mesh, ids, close: [] as number[], far: [] as number[] }, wear = (size: 'full' | 'lite') => { for (const i of batch.close) mesh.setGeometryIdAt(i, ids.get(`${cars[i].kind}-${size}`)!); };
    // Nobody can count wheel nuts in a shadow, so close cars throw the shadow of their simple model.
    const { onBeforeShadow, onBeforeRender } = mesh; mesh.onBeforeShadow = (...a) => { wear('lite'); for (const i of batch.far) mesh.setVisibleAt(i, false); onBeforeShadow.apply(mesh, a); for (const i of batch.far) mesh.setVisibleAt(i, true); }; mesh.onBeforeRender = (...a) => { wear('full'); onBeforeRender.apply(mesh, a); };
    return batch;
  });
  return {
    group,
    hide(i: number) { gone.add(i); for (const b of batches) { b.mesh.setVisibleAt(i, false); b.close = b.close.filter((n) => n !== i); b.far = b.far.filter((n) => n !== i); } },
    update(x: number, z: number) {
      if (Math.hypot(x - at.x, z - at.z) < STRIDE) return; at.x = x; at.z = z; for (const b of batches) { b.close = []; b.far = []; }
      const away = cars.map((c) => Math.hypot(c.m.elements[12] - x, c.m.elements[14] - z)), limit = away.filter((d, i) => d < CLOSE && !gone.has(i)).sort((a, b) => a - b)[MOST - 1] ?? CLOSE;
      cars.forEach((c, i) => {
        const d = away[i], shown = !gone.has(i) && d < range * VIEW.reach, close = shown && d <= limit && VIEW.fineShadows;
        for (const b of batches) { b.mesh.setVisibleAt(i, shown); if (shown) b.mesh.setGeometryIdAt(i, b.ids.get(`${c.kind}-lite`)!); if (close) b.close.push(i); if (shown && d > SHADED) b.far.push(i); }
      });
    },
  };
}
