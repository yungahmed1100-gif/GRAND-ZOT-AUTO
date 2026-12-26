import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Features } from './settings';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export type SurfaceName = 'asphalt' | 'gravel' | 'ground' | 'soil' | 'rock' | 'plaster' | 'block' | 'mud';
export interface Surface { color: THREE.Texture; normal: THREE.Texture; arm: THREE.Texture }
const SURFACES: SurfaceName[] = ['asphalt', 'gravel', 'ground', 'soil', 'rock', 'plaster', 'block', 'mud'];
const NEUTRAL = { color: [176, 160, 140], normal: [128, 128, 255], arm: [255, 230, 0] } as const;

/** Scanned surfaces, loaded once before the world is built. A missing file falls back to a flat neutral colour. */
export const surfaces = {} as Record<SurfaceName, Surface>;

/** Single pictures: the desert around the town, which fills the light from below. */
export const extras: { horizon: THREE.Texture } = { horizon: neutralHorizon() };
function neutralHorizon() { const t = new THREE.DataTexture(new Uint8Array([127, 127, 127, 255]), 1, 1); t.needsUpdate = true; return t; }

export type ModelName = 'people-m' | 'people-f' | 'cars' | 'props';
const MODELS: ModelName[] = ['people-m', 'people-f', 'cars', 'props'];
/** Models that loaded; anything missing here is drawn with its simple stand-in. */
export const models: Partial<Record<ModelName, GLTF>> = {};

function neutral(kind: keyof Surface) {
  const t = new THREE.DataTexture(new Uint8Array([...NEUTRAL[kind], 255]), 1, 1);
  t.needsUpdate = true;
  return t;
}
function finish(t: THREE.Texture, kind: keyof Surface) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = kind === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

/** Loads everything it can and returns how many files did not arrive. */
export async function loadAssets(onProgress: (done: number) => void, people: Features['people'] = ''): Promise<number> {
  const loader = new THREE.TextureLoader(), jobs = SURFACES.flatMap((name) => (['color', 'normal', 'arm'] as const).map((kind) => ({ name, kind })));
  const total = jobs.length + MODELS.length, gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let finished = 0, missing = 0;
  const modelJobs = MODELS.map(async (name) => {
    try { models[name] = await gltf.loadAsync(`assets/${name}${name.startsWith('people') ? people : ''}.glb`); } catch (error) { missing++; console.error(`Could not load ${name}`, error); }
    onProgress(++finished / total);
  });
  const horizonJob = loader.loadAsync('assets/tex/horizon.webp').then((t) => { extras.horizon = t; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }).catch((error: unknown) => { missing++; console.error('Could not load the horizon', error); });
  const loaded = await Promise.all(jobs.map(async ({ name, kind }) => {
    const file = `assets/tex/${name}-${{ color: 'c', normal: 'n', arm: 'r' }[kind]}.webp`;
    const texture = await loader.loadAsync(file).catch((error: unknown) => { missing++; console.error(`Could not load ${file}`, error); return neutral(kind); });
    onProgress(++finished / total);
    return { name, kind, texture: finish(texture, kind) };
  }));
  await Promise.all([...modelJobs, horizonJob]);
  for (const name of SURFACES) surfaces[name] = Object.fromEntries(loaded.filter((l) => l.name === name).map((l) => [l.kind, l.texture])) as unknown as Surface;
  return missing;
}
