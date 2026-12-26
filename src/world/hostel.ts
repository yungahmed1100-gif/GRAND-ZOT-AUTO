import * as THREE from 'three';
import type { Home } from './home';
import { box, cylinder, standard } from './kit';
import { leafMaterial, SIDR, treeGeometry } from './town/trees';

export interface HostelItem { id: string; name: string; cost: number; joke: string }
/** What the homies buy for سكنات النازحون, in the order Abu Farah allows it. */
export const HOSTEL_ITEMS: readonly HostelItem[] = [
  { id: 'plants', name: 'زرع قدام الباب', cost: 6, joke: 'جدو يسقيه كل يوم. كان يشتغل في مشتل، يقول.' },
  { id: 'bulbs', name: 'لمبات زينة', cost: 9, joke: 'ابو فرح يطفّيها الساعة تسع. وهو راقد.' },
  { id: 'carpet', name: 'زولية ومساند', cost: 14, joke: 'عبود حجز الزاوية قبل لا تنفرش.' },
  { id: 'ac', name: 'مكيف جديد', cost: 22, joke: 'طناح ضبطه على ٢٣. ومحد يتجرأ يغيره.' },
  { id: 'tv', name: 'تلفزيون برّع', cost: 30, joke: 'والريموت ضاع في أول ساعة.' },
];

/** Every improvement stands here from the start, hidden until it is bought. */
export function createHostel(home: Home) {
  const group = new THREE.Group(), items = new Map<string, THREE.Group>(), E = -1;
  group.position.copy(home.group.position); group.quaternion.copy(home.group.quaternion);
  const make = (id: string, ...parts: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...parts); g.visible = false; g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); items.set(id, g); group.add(g); };
  const dark = standard('#17181b', { roughness: 0.35 }), white = standard('#eceae4', { roughness: 0.5 }), clay = standard('#a5552a', { roughness: 0.9 }), red = standard('#8c1c2f', { roughness: 1 }), gold = standard('#c89a3c', { roughness: 0.9 });
  const tree = treeGeometry(SIDR), leaf = leafMaterial(), pots = [4.05, 1.75].flatMap((x) => { const crown = new THREE.Mesh(tree.crown, leaf), y = 0.4; crown.scale.setScalar(0.24); crown.position.set(x * E, y, 0.55); return [cylinder(0.27, 0.19, 0.46, clay, x * E, 0, 0.55, 14), crown]; });
  make('plants', ...pots);
  const glow = new THREE.MeshBasicMaterial({ color: '#ffd68a' }), wire: THREE.Object3D[] = [];
  for (let i = 0; i <= 22; i++) { const t = i / 22, bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), glow); bulb.position.set((-4.2 + t * 8.4) * E, 2.86 - Math.abs(Math.sin(t * Math.PI * 4)) * 0.22, 0.16); wire.push(bulb); }
  make('bulbs', ...wire);
  const rug = box(3.4, 0.03, 2.1, red, -1.4 * E, 0.02, 2.5), cushions = [-2.6, -1.4, -0.2].map((x) => box(0.95, 0.32, 0.3, gold, x * E, 0.04, 3.5));
  make('carpet', rug, box(2.9, 0.034, 1.6, gold, -1.4 * E, 0.02, 2.5), box(2.6, 0.038, 1.3, red, -1.4 * E, 0.02, 2.5), ...cushions, cylinder(0.3, 0.34, 0.05, standard('#d7d3c8', { metalness: 0.7, roughness: 0.3 }), -1.4 * E, 0.05, 2.5, 20));
  make('ac', box(0.86, 0.6, 0.34, white, -3.6 * E, 2.2, 0.2), cylinder(0.22, 0.22, 0.02, dark, 0, 0, 0, 20).translateX(-3.6 * E).translateY(2.5).translateZ(0.38).rotateX(Math.PI / 2));
  const picture = new THREE.MeshBasicMaterial({ color: '#3f7f63' });
  make('tv', box(1.5, 0.5, 0.42, standard('#5b4630'), -5.4 * E, 0, 0.7), box(1.42, 0.84, 0.07, dark, -5.4 * E, 0.58, 0.72), new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.74), picture).translateX(-5.4 * E).translateY(1).translateZ(0.765));
  return { group, show(ids: readonly string[]) { for (const [id, g] of items) g.visible = ids.includes(id); } };
}
