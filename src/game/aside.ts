type Spot = readonly [x: number, z: number];
const STEP = 1, TURNS = 12, FARTHEST = 24;
/** The nearest free spot to where somebody belongs that is not on a road. */
export function aside(near: Spot, onRoad: (x: number, z: number) => boolean, free: (x: number, z: number) => [number, number]): [number, number] {
  for (let r = 0; r <= FARTHEST; r += STEP) for (let i = 0; i < (r ? TURNS : 1); i++) {
    const a = (i / TURNS) * Math.PI * 2, at = free(near[0] + Math.sin(a) * r, near[1] + Math.cos(a) * r); if (!onRoad(...at)) return at;
  }
  return free(...near);
}
