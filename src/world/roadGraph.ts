import { closestOnSegment, dist, type Vec2 } from '../core/math';
import type { Road } from './mapData';

export interface GraphNode { x: number; z: number; links: number[]; major: boolean }
export interface RoadPoint { x: number; z: number; heading: number; distance: number; node: number }

/** Snapped ends sit mid-segment, so the first node can lie behind them; drop it when the route would double back. */
function trimOvershoot(path: Vec2[]): Vec2[] {
  if (path.length < 3) return path;
  const [end, node, next] = path, [x, z] = closestOnSegment(end[0], end[1], node, next);
  return dist(x, z, end[0], end[1]) < 0.01 ? [end, ...path.slice(2)] : path;
}

/** Drivable road network: used for GPS routes, traffic and police pathing. */
export class RoadGraph {
  readonly nodes: GraphNode[] = [];
  private readonly index = new Map<string, number>();
  private readonly reachable: Set<number>;

  constructor(roads: readonly Road[]) {
    for (const road of roads) if (road.d) {
      const major = road.k !== 'service' && road.k !== 'track';
      for (let i = 0; i + 1 < road.p.length; i++) this.link(this.node(road.p[i], major), this.node(road.p[i + 1], major));
    }
    this.reachable = this.largestComponent();
  }
  private node([x, z]: Vec2, major: boolean) {
    const key = `${x},${z}`, found = this.index.get(key);
    if (found !== undefined) { this.nodes[found].major ||= major; return found; }
    this.nodes.push({ x, z, links: [], major });
    this.index.set(key, this.nodes.length - 1);
    return this.nodes.length - 1;
  }
  private link(a: number, b: number) {
    if (a === b) return;
    if (!this.nodes[a].links.includes(b)) this.nodes[a].links.push(b);
    if (!this.nodes[b].links.includes(a)) this.nodes[b].links.push(a);
  }
  private largestComponent() {
    const seen = new Set<number>();
    let best = new Set<number>();
    this.nodes.forEach((_, start) => {
      if (seen.has(start)) return;
      const group = new Set([start]), stack = [start];
      while (stack.length) for (const n of this.nodes[stack.pop()!].links) if (!group.has(n)) { group.add(n); stack.push(n); }
      group.forEach((n) => seen.add(n));
      if (group.size > best.size) best = group;
    });
    return best;
  }

  /** Nearest point on the connected road network. */
  snap(x: number, z: number): RoadPoint {
    let best: RoadPoint = { x, z, heading: 0, distance: Infinity, node: -1 };
    for (const i of this.reachable) for (const j of this.nodes[i].links) {
      if (j < i) continue;
      const a = this.nodes[i], b = this.nodes[j], [px, pz] = closestOnSegment(x, z, [a.x, a.z], [b.x, b.z]), d = dist(x, z, px, pz);
      if (d < best.distance) best = { x: px, z: pz, heading: Math.atan2(b.x - a.x, b.z - a.z), distance: d, node: dist(px, pz, a.x, a.z) < dist(px, pz, b.x, b.z) ? i : j };
    }
    return best;
  }

  /** One line of road points through every place in turn. */
  through(places: readonly Vec2[]): Vec2[] { return places.flatMap((p, i) => (i ? this.route(places[i - 1], p) : [])); }
  /** A* route between two positions, as a polyline. */
  route(from: Vec2, to: Vec2): Vec2[] {
    const start = this.snap(...from), goal = this.snap(...to);
    if (start.node < 0 || goal.node < 0) return [];
    const target = this.nodes[goal.node], cost = new Map([[start.node, 0]]), prev = new Map<number, number>(), closed = new Set<number>();
    const open = new Map([[start.node, 0]]);
    while (open.size) {
      let current = -1, low = Infinity;
      for (const [n, f] of open) if (f < low) { low = f; current = n; }
      if (current === goal.node) break;
      open.delete(current); closed.add(current);
      const c = this.nodes[current];
      for (const n of c.links) {
        if (closed.has(n)) continue;
        const next = this.nodes[n], g = cost.get(current)! + dist(c.x, c.z, next.x, next.z) * (next.major ? 1 : 1.5);
        if (g >= (cost.get(n) ?? Infinity)) continue;
        cost.set(n, g); prev.set(n, current); open.set(n, g + dist(next.x, next.z, target.x, target.z));
      }
    }
    const path: Vec2[] = [[goal.x, goal.z]];
    for (let n: number | undefined = goal.node; n !== undefined; n = prev.get(n)) path.push([this.nodes[n].x, this.nodes[n].z]);
    return trimOvershoot(trimOvershoot([...path, [start.x, start.z] as Vec2]).reverse());
  }
}
