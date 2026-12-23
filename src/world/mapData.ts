import type { Vec2 } from '../core/math';

export interface HeightGrid { x0: number; z0: number; cell: number; nx: number; nz: number; h: number[] }
export interface Road { k: string; w: number; n?: string; d: 0 | 1; p: Vec2[] }
export type BuildingKind = 'villa' | 'mosque' | 'campus' | 'civic' | 'roof' | 'shed' | 'warehouse' | 'mud';
export interface Building { k: BuildingKind; h: number; p: Vec2[] }
export interface Place { n: string; x: number; z: number; k: string }
export interface MapData {
  near: HeightGrid; far: HeightGrid; roads: Road[]; buildings: Building[];
  palms: Vec2[]; falaj: Vec2[][]; pitches: Vec2[][]; ruins: Vec2[][]; places: Place[];
}

export async function loadMap(): Promise<MapData> {
  const res = await fetch(`${import.meta.env.BASE_URL}map.json`);
  if (!res.ok) throw new Error(`map.json failed to load (${res.status}). Run "npm run map" first.`);
  return res.json();
}
