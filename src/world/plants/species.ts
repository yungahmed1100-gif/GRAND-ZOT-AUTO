import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { banana, broadleaf, tuft, type Habit } from './broadleaf';
import type { Box, Part } from './impostor';
import { bananaLeaf, bark, blades, dateBark, dateFrond, fanLeaf, foliage, spray } from './leaves';
import { dates, fanCrown, palmCrown, palmTrunk } from './palm';
import { swayShadow, type Sway } from '../wind';

export type PlantKind = 'date' | 'dateBearing' | 'dateYoung' | 'fan' | 'sidr' | 'acacia' | 'ghaf' | 'neem' | 'lime' | 'mango' | 'banana' | 'alfalfa' | 'bush';
export interface Plant {
  /** The full model, a lighter one for the middle distance, and up to how many metres each is shown. */
  near: Part[]; mid?: Part[]; until: number; midUntil?: number; /** Beyond that a picture is shown; otherwise the plant disappears. */ pictured?: boolean;
  box: Box; /** Radius of the trunk for collisions. */ solid?: number; shadow: boolean; shades: Map<THREE.Material, THREE.Material>;
}

/** Where each tree of the town grows and how it looks comes from the survey in docs/reference.md. */
const HABITS: Record<'sidr' | 'acacia' | 'ghaf' | 'neem' | 'lime' | 'mango', Habit & { hue: number; tint: number; light: number; twigs: number; leaves: number; leaf: readonly [number, number]; spread: number; wood: readonly [number, number]; dots?: readonly [string, number, number] }> = {
  sidr: { seed: 5, stems: 1, lean: 0.25, fork: 1.5, height: 5.4, reach: 2.7, thick: 0.2, order: 3, cards: 8, card: 0.56, dome: 0.75, hue: 82, tint: 26, light: 34, twigs: 10, leaves: 26, leaf: [30, 9], spread: 14, wood: [28, 34] },
  acacia: { seed: 11, stems: 3, lean: 0.9, fork: 1.7, height: 4.7, reach: 3.3, thick: 0.24, order: 3, cards: 5, card: 0.62, dome: 0.3, hue: 76, tint: 22, light: 37, twigs: 13, leaves: 58, leaf: [11, 3.4], spread: 16, wood: [26, 27] },
  ghaf: { seed: 23, stems: 2, lean: 0.8, fork: 2.1, height: 6.6, reach: 3.2, thick: 0.26, order: 3, cards: 6, card: 0.72, dome: 0.7, hang: true, hue: 84, tint: 18, light: 36, twigs: 15, leaves: 62, leaf: [15, 3.6], spread: 15, wood: [30, 33] },
  neem: { seed: 31, stems: 1, lean: 0.12, fork: 2, height: 7, reach: 3, thick: 0.23, order: 3, cards: 10, card: 0.66, dome: 0.85, hue: 96, tint: 32, light: 27, twigs: 12, leaves: 34, leaf: [40, 9], spread: 12, wood: [27, 30] },
  lime: { seed: 43, stems: 1, lean: 0.1, fork: 0.8, height: 2.9, reach: 1.4, thick: 0.1, order: 2, cards: 9, card: 0.4, dome: 0.9, hue: 98, tint: 38, light: 29, twigs: 12, leaves: 24, leaf: [34, 14], spread: 12, wood: [32, 36], dots: ['#c9c54a', 6, 10] },
  mango: { seed: 57, stems: 1, lean: 0.1, fork: 1.5, height: 6, reach: 2.8, thick: 0.26, order: 3, cards: 10, card: 0.7, dome: 0.95, hue: 104, tint: 34, light: 24, twigs: 12, leaves: 20, leaf: [66, 13], spread: 10, wood: [26, 26] },
};

const wood = (map: THREE.Texture, bump = 4) => new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: bump, roughness: 1 });
/** Dry straw that stands on open gravel. */
export const dryTuft = (): Part => ({ geometry: tuft(6, 0.62, 0.42, 0.25), material: foliage(blades(43, 34, 56, 90), 'leaves', 0.4) });
/** Models of every plant. Leaves and wood of one kind share their materials between the distances. */
export function plantBook(): Record<PlantKind, Plant> {
  const frond = foliage(dateFrond(), 'frond', 0.34), stem = wood(dateBark(), 6), shades = (list: readonly (readonly [THREE.MeshStandardMaterial, Sway])[]) => new Map<THREE.Material, THREE.Material>(list.map(([m, kind]) => [m, swayShadow(m, kind)]));
  // Trunks bend with the fronds.
  const trunkOf = (g: THREE.BufferGeometry): Part => ({ geometry: g, material: stem }), leafOf = (g: THREE.BufferGeometry): Part => ({ geometry: g, material: frond }), fruit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  const crown = palmCrown({ fronds: 48, segments: 5, hanging: 13, seed: 3 }), mid = palmCrown({ fronds: 28, segments: 3, hanging: 6, seed: 3, breadth: 1.3 }), trunk = palmTrunk(9, 14), post = palmTrunk(6, 5), palm = { until: 62, midUntil: 150, pictured: true, solid: 0.32, shadow: true, shades: shades([[frond, 'frond'], [stem, 'trunk']]) };
  const young = palmCrown({ fronds: 26, segments: 5, hanging: 5, seed: 9, height: 1, length: 0.86 }), fan = foliage(fanLeaf(), 'leaves', 0.4), straw = wood(bark(30, 34));
  const book: Partial<Record<PlantKind, Plant>> = {
    date: { ...palm, near: [leafOf(crown), trunkOf(trunk)], mid: [leafOf(mid), trunkOf(post)], box: { half: 4.3, tall: 9.6 } },
    dateBearing: { ...palm, near: [leafOf(crown), trunkOf(trunk), { geometry: dates(), material: fruit }], mid: [leafOf(mid), trunkOf(post)], box: { half: 4.3, tall: 9.6 } },
    dateYoung: { ...palm, near: [leafOf(young), trunkOf(palmTrunk(8, 4, 1.1, 1.25))], mid: [leafOf(palmCrown({ fronds: 16, segments: 3, hanging: 2, seed: 9, height: 1, length: 0.86, breadth: 1.3 })), trunkOf(palmTrunk(5, 1, 1.1, 1.25))], box: { half: 3.7, tall: 4.2 } },
    fan: { near: [{ geometry: fanCrown(30, 14, 4.2), material: fan }, { geometry: palmTrunk(9, 6, 4.3, 1.2), material: straw }], until: 95, pictured: true, box: { half: 2.7, tall: 6.9 }, solid: 0.35, shadow: true, shades: shades([[fan, 'leaves']]) },
  };
  for (const [kind, h] of Object.entries(HABITS) as [keyof typeof HABITS, (typeof HABITS)['sidr']][]) {
    const tree = broadleaf(h), leaf = foliage(spray({ seed: h.seed, twigs: h.twigs, leaves: h.leaves, leaf: h.leaf, spread: h.spread, hue: h.hue, tint: h.tint, light: h.light, hang: h.hang, dots: h.dots }), 'leaves', 0.38);
    book[kind] = { near: [{ geometry: tree.crown, material: leaf }, { geometry: tree.trunk, material: wood(bark(...h.wood)) }], until: 95, pictured: true, box: { half: h.reach + 1.1, tall: h.height + 1 }, solid: h.thick, shadow: true, shades: shades([[leaf, 'leaves']]) };
  }
  const leaf = foliage(bananaLeaf(), 'leaves', 0.4), plant = banana(), green = new THREE.MeshStandardMaterial({ color: '#8b9a5a', roughness: 0.8 }); book.banana = { near: [{ geometry: plant.crown, material: leaf }, { geometry: plant.trunk, material: green }], until: 85, pictured: true, box: { half: 2.4, tall: 3.8 }, shadow: true, shades: shades([[leaf, 'leaves']]) };
  // A bed of alfalfa inside a low rim of earth that holds the falaj's water.
  const lucerne = foliage(blades(98, 40, 33, 150), 'leaves', 0.42), earth = new THREE.MeshStandardMaterial({ color: '#7b6148', roughness: 1 }), rim = mergeGeometries([[0, 2.35, 4.9, 0.24], [0, -2.35, 4.9, 0.24], [2.35, 0, 0.24, 4.9], [-2.35, 0, 0.24, 4.9]].map(([x, z, w, d]) => new THREE.BoxGeometry(w, 0.34, d).translate(x, 0, z)));
  const none = new Map<THREE.Material, THREE.Material>(); book.alfalfa = { near: [{ geometry: tuft(64, 0.95, 0.42, 4.3), material: lucerne }, { geometry: rim, material: earth }], until: 105, box: { half: 2.6, tall: 0.6 }, shadow: false, shades: none };
  const thorn = foliage(spray({ seed: 71, twigs: 16, leaves: 30, leaf: [9, 3], spread: 9, hue: 58, tint: 17, light: 45 }), 'leaves', 0.36);
  const shrub = broadleaf({ seed: 83, stems: 6, lean: 0.3, fork: 0.16, height: 0.85, reach: 0.8, thick: 0.05, order: 1, cards: 8, card: 0.27, dome: 0.8 }); book.bush = { near: [{ geometry: shrub.crown, material: thorn }, { geometry: shrub.trunk, material: straw }], until: 120, box: { half: 1.2, tall: 1.6 }, shadow: true, shades: shades([[thorn, 'leaves']]) };
  return book as Record<PlantKind, Plant>;
}
