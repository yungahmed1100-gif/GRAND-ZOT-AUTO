import type { Vec2 } from '../core/math';

export interface HeightGrid { x0: number; z0: number; cell: number; nx: number; nz: number; h: number[] }
export interface Road { k: string; w: number; n?: string; d: 0 | 1; p: Vec2[] }
export type BuildingKind = 'villa' | 'mosque' | 'campus' | 'civic' | 'roof' | 'shed' | 'warehouse' | 'mud' | 'shop' | 'old';
export interface Building { k: BuildingKind; h: number; p: Vec2[]; /** Index of the plot it stands on. */ i?: number }
/** A walled house plot, an old house right on the street, or a shop row. Its own frame has +z facing the street; `b` is the building inside it and `s` a seed from 0 to 1. */
export interface Plot { t: 'villa' | 'old' | 'shop'; x: number; z: number; a: number; w: number; d: number; s: number; b: { x: number; z: number; w: number; d: number; h: number } }
/** The line where tarmac meets pavement, with the pavement on its left. `main` marks painted kerbs. */
export interface Kerb { p: Vec2[]; main: 0 | 1; w: number }
export interface Place { n: string; x: number; z: number; k: string }
export interface MapData {
  near: HeightGrid; far: HeightGrid; roads: Road[]; buildings: Building[];
  palms: Vec2[]; falaj: Vec2[][]; /** The dry river bed that runs after rain. */ wadi: Vec2[][]; pitches: Vec2[][]; ruins: Vec2[][]; places: Place[]; plots: Plot[]; kerbs: Kerb[];
}

export async function loadMap(): Promise<MapData> {
  const res = await fetch(`${import.meta.env.BASE_URL}map.json`);
  if (!res.ok) throw new Error(`map.json failed to load (${res.status}). Run "npm run map" first.`);
  return res.json();
}
