import * as THREE from 'three';

export type SurfaceName = 'asphalt' | 'gravel' | 'ground' | 'soil' | 'rock' | 'plaster' | 'block' | 'mud';
export interface Surface { color: THREE.Texture; normal: THREE.Texture; arm: THREE.Texture }
const SURFACES: SurfaceName[] = ['asphalt', 'gravel', 'ground', 'soil', 'rock', 'plaster', 'block', 'mud'];
const NEUTRAL = { color: [176, 160, 140], normal: [128, 128, 255], arm: [255, 230, 0] } as const;

/** Scanned surfaces, loaded once before the world is built. A missing file falls back to a flat neutral colour. */
export const surfaces = {} as Record<SurfaceName, Surface>;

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

export async function loadAssets(onProgress: (done: number) => void) {
  const loader = new THREE.TextureLoader(), jobs = SURFACES.flatMap((name) => (['color', 'normal', 'arm'] as const).map((kind) => ({ name, kind })));
  let finished = 0;
  const loaded = await Promise.all(jobs.map(async ({ name, kind }) => {
    const file = `assets/tex/${name}-${{ color: 'c', normal: 'n', arm: 'r' }[kind]}.webp`;
    const texture = await loader.loadAsync(file).catch((error: unknown) => { console.error(`Could not load ${file}`, error); return neutral(kind); });
    onProgress(++finished / jobs.length);
    return { name, kind, texture: finish(texture, kind) };
  }));
  for (const name of SURFACES) surfaces[name] = Object.fromEntries(loaded.filter((l) => l.name === name).map((l) => [l.kind, l.texture])) as unknown as Surface;
}
