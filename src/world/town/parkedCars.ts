import * as THREE from 'three';
import { parkedCar } from '../../entities/carModel';
import { VIEW } from '../reach';
import type { ParkedKind } from './yards';

export interface Standing { kind: ParkedKind; m: THREE.Matrix4; color: THREE.Color }
/** Metres within which a parked car shows its door handles and wheel nuts, and how far he walks before it is decided again. */
const CLOSE = 34, STRIDE = 4, /** At most so many detailed cars at once, or a full car park costs more than the rest of the street. */ MOST = 10, /** Beyond this a parked car throws no shadow: it would be a few pixels. */ SHADED = 70;

type Size = 'full' | 'lite';
type Models = Map<ParkedKind, Record<Size, NonNullable<ReturnType<typeof parkedCar>>>>;
interface Batch { mesh: THREE.BatchedMesh; /** The shape of one kind in one size. */ shape: (kind: ParkedKind, size: Size) => number; /** Cars shown in detail, and those too far for a shadow. */ close: number[]; far: number[] }

/** The models of these kinds. A missing one hides its own kind only. */
function modelsOf(cars: readonly Standing[]): Models {
  const models: Models = new Map();
  for (const kind of new Set(cars.map((c) => c.kind))) { const full = parkedCar(kind), lite = parkedCar(kind, true); if (full && lite) models.set(kind, { full, lite }); }
  return models;
}

/** One draw call with the paint, or the rest, of every car. */
function batchOf(cars: readonly Standing[], models: Models, part: 'paint' | 'rest', material: THREE.Material): Batch {
  const shapes = [...models].flatMap(([kind, m]) => (['full', 'lite'] as const).map((size) => ({ key: `${kind}-${size}`, g: m[size][part] }))), sum = (get: (g: THREE.BufferGeometry) => number) => shapes.reduce((n, s) => n + get(s.g), 0);
  const mesh = new THREE.BatchedMesh(cars.length, sum((g) => g.getAttribute('position').count), sum((g) => g.index?.count ?? 0), material), ids = new Map(shapes.map((s) => [s.key, mesh.addGeometry(s.g)] as const));
  for (const s of shapes) s.g.dispose();
  const batch: Batch = { mesh, shape: (kind, size) => ids.get(`${kind}-${size}`) ?? 0, close: [], far: [] };
  cars.forEach((c, i) => { mesh.addInstance(batch.shape(c.kind, 'lite')); mesh.setMatrixAt(i, c.m); if (part === 'paint') mesh.setColorAt(i, c.color); mesh.setVisibleAt(i, false); });
  mesh.castShadow = mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
  simplifyShadows(batch, cars);
  return batch;
}

/** Nobody can count wheel nuts in a shadow, so close cars throw the shadow of their simple model and far ones none. */
function simplifyShadows(batch: Batch, cars: readonly Standing[]): void {
  const { mesh } = batch, { onBeforeShadow, onBeforeRender } = mesh;
  const wear = (size: Size) => { for (const i of batch.close) mesh.setGeometryIdAt(i, batch.shape(cars[i].kind, size)); }, showFar = (on: boolean) => { for (const i of batch.far) mesh.setVisibleAt(i, on); };
  mesh.onBeforeShadow = (...a) => { wear('lite'); showFar(false); onBeforeShadow.apply(mesh, a); showFar(true); };
  mesh.onBeforeRender = (...a) => { wear('full'); onBeforeRender.apply(mesh, a); };
}

/** Every parked car of the town in two draw calls, one for paint and one for the rest. Each car shows the model that suits its distance. */
export function parkedCars(cars: readonly Standing[], range: number) {
  const group = new THREE.Group(), models = modelsOf(cars), gone = new Set(cars.flatMap((c, i) => (models.has(c.kind) ? [] : [i]))), at = { x: Infinity, z: Infinity };
  if (!models.size) return { group, hide(i: number) { gone.add(i); }, update() {} };
  const batches = [
    batchOf(cars, models, 'paint', new THREE.MeshPhysicalMaterial({ metalness: 0.25, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 })),
    batchOf(cars, models, 'rest', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.2 })),
  ];
  group.add(...batches.map((b) => b.mesh));
  return {
    group,
    hide(i: number) { gone.add(i); for (const b of batches) { b.mesh.setVisibleAt(i, false); b.close = b.close.filter((n) => n !== i); b.far = b.far.filter((n) => n !== i); } },
    update(x: number, z: number) {
      if (Math.hypot(x - at.x, z - at.z) < STRIDE) return; at.x = x; at.z = z;
      const away = cars.map((c) => Math.hypot(c.m.elements[12] - x, c.m.elements[14] - z)), limit = away.filter((d, i) => d < CLOSE && !gone.has(i)).sort((a, b) => a - b)[MOST - 1] ?? CLOSE;
      const shown = cars.flatMap((_, i) => (!gone.has(i) && away[i] < range * VIEW.reach ? [i] : [])), visible = new Set(shown);
      for (const b of batches) {
        b.close = VIEW.fineShadows ? shown.filter((i) => away[i] <= limit) : []; b.far = shown.filter((i) => away[i] > SHADED);
        cars.forEach((_, i) => b.mesh.setVisibleAt(i, visible.has(i))); for (const i of shown) b.mesh.setGeometryIdAt(i, b.shape(cars[i].kind, 'lite'));
      }
    },
  };
}
