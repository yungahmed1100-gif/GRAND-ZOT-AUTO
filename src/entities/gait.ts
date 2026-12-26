import * as THREE from 'three';

/**
 * Motion matching over the captured clips: standing, walking and running are cut into frames that remember where the feet are and how fast they move.
 * When he changes pace, the game looks for the frame that continues his present step and goes on from there; `PoseKeeper` melts the old pose into the new one.
 */
export type GaitClip = 'idle' | 'walk' | 'run' | Once;
/** Played once: getting going, and coming to a stop. */
export type Once = 'start' | 'runStart' | 'stop' | 'runStop';
/** Pace of the hips in those clips, m/s, every 4/30 s. The clips themselves stay on the spot. */
export const PACES: Readonly<Record<Once, readonly number[]>> = { start: [0.3, 0.55, 0.9, 1.15, 1.2, 1.2], runStart: [0.4, 1.2, 1.7, 1.9, 2.4], stop: [1.2, 1.2, 1.1, 0.6, 0.5, 0.3, 0.2, 0.1, 0], runStop: [2.8, 2.4, 2.2, 1.8, 1.3, 0.9, 0.7, 0.4, 0.2, 0] };
const SAMPLE = 4 / 30;
export const isOnce = (clip: string): clip is Once => clip in PACES;
export function paceAt(clip: Once, time: number): number { const p = PACES[clip], i = Math.min(p.length - 1, Math.max(0, time / SAMPLE)), a = Math.floor(i); return p[a] + ((p[a + 1] ?? p[a]) - p[a]) * (i - a); }
/** Left foot, then right foot: across, up, along. */
type Feet = readonly [number, number, number, number, number, number];
export interface MotionFrame { clip: GaitClip; time: number; /** Speed at which it was captured, m/s. */ natural: number; feet: Feet; /** Metres per second. */ pace: Feet }
export interface Query { speed: number; /** Change of speed, m/s². */ gain?: number; /** The clip that has just run out. */ over?: Once; feet: Feet; pace: Feet; now?: GaitClip }

/** Fastest standing, and the speeds between which walking and running are both possible. */
const STANDING = 0.22, RUN_FROM = 2.3, WALK_TO = 2.9, KEEP = 0.6, FEET = 9, PACE = 0.22, SPEED = 1.2;
/** Speeding up or slowing down by less than this, he just walks on. */
const HURRY = 1.2, BARELY = 0.25;
/** A start follows standing, a stop follows walking; whoever is in one of them stays in it while it fits. */
const oncePossible = (f: MotionFrame, clip: Once, { speed, gain = 0, now, over }: Query): boolean => clip !== over && f.natural > BARELY && (clip === 'start' || clip === 'runStart'
  ? gain > (now === clip ? -HURRY : HURRY) && (now === 'idle' || now === clip) && speed < (clip === 'start' ? 2 : 4) : gain < (now === clip ? HURRY : -HURRY) && now !== 'idle' && now !== undefined && speed < (clip === 'stop' ? 2.1 : 5));
const possible = (f: MotionFrame, speed: number, q: Query): boolean => isOnce(f.clip) ? oncePossible(f, f.clip, q) : f.clip === 'idle' ? speed < STANDING : f.clip === 'run' ? speed > RUN_FROM : speed >= STANDING && speed < WALK_TO;

/** The frame that costs least to go on from. Without a run in the library (the women's clips) he walks faster. */
export function choose(frames: readonly MotionFrame[], q: Query): MotionFrame {
  const runs = frames.some((f) => f.clip === 'run'); let best = frames[0], least = Infinity;
  for (const f of frames) {
    if (!possible(f, runs ? q.speed : Math.min(q.speed, RUN_FROM), q)) continue;
    let cost = Math.abs(Math.log((q.speed + 0.3) / (f.natural + 0.3))) * SPEED + (q.now && f.clip !== q.now && !isOnce(f.clip) ? KEEP : 0);
    for (let i = 0; i < 6; i++) cost += (f.feet[i] - q.feet[i]) ** 2 * FEET + (f.pace[i] - q.pace[i]) ** 2 * PACE;
    if (cost < least) { least = cost; best = f; }
  }
  return best;
}
/** Where to join the last steps of a stop when he already stands: the frame whose shoes are nearest to his. */
export function lastStep(frames: readonly MotionFrame[], feet: Feet): MotionFrame | null {
  let best: MotionFrame | null = null, least = Infinity;
  for (const f of frames) { if (f.clip !== 'stop' || f.natural > 0.7) continue; const cost = f.feet.reduce((sum, v, i) => sum + (v - feet[i]) ** 2, 0); if (cost < least) { least = cost; best = f; } }
  return best;
}
/** How much of the old pose is left after this share of a transition: flat at both ends, so nothing jerks. */
export const fade = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return 1 - k * k * k * (k * (k * 6 - 15) + 10); };

const V = new THREE.Vector3(), RATE = (clip: GaitClip): number => clip === 'idle' ? 10 : 30;
export const footOf = (figure: THREE.Object3D): readonly [THREE.Object3D, THREE.Object3D] | null => { const l = figure.getObjectByName('Bip01_L_Foot'), r = figure.getObjectByName('Bip01_R_Foot'); return l && r ? [l, r] : null; };
/** Where both feet are in the figure's own frame. */
export function readFeet(figure: THREE.Object3D, feet: readonly [THREE.Object3D, THREE.Object3D]): Feet {
  const [l, r] = feet.map((f) => { f.updateWorldMatrix(true, false); return figure.worldToLocal(V.setFromMatrixPosition(f.matrixWorld)).toArray(); }); return [l[0], l[1], l[2], r[0], r[1], r[2]];
}
const libraries = new Map<string, readonly MotionFrame[]>();
/** Cuts the clips into frames, once for all men and once for all women. */
export function libraryOf(key: string, figure: THREE.Object3D, clips: readonly THREE.AnimationClip[], natural: Record<'idle' | 'walk' | 'run', number>): readonly MotionFrame[] {
  const known = libraries.get(key), feet = footOf(figure); if (known || !feet) return known ?? [];
  const mixer = new THREE.AnimationMixer(figure), frames: MotionFrame[] = [];
  for (const name of ['idle', 'walk', 'run', 'start', 'runStart', 'stop', 'runStop'] as const) {
    const clip = clips.find((c) => c.name === name); if (!clip) continue;
    const action = mixer.clipAction(clip).play(), n = Math.max(2, Math.floor(clip.duration * RATE(name))), step = clip.duration / n, at = Array.from({ length: n }, (_, i) => { action.time = i * step; mixer.update(0); return readFeet(figure, feet); });
    at.forEach((f, i) => { const next = at[isOnce(name) ? Math.min(n - 1, i + 1) : (i + 1) % n]; frames.push({ clip: name, time: i * step, natural: isOnce(name) ? paceAt(name, i * step) : natural[name], feet: f, pace: f.map((v, k) => (next[k] - v) / step) as unknown as Feet }); }); action.stop();
  }
  mixer.uncacheRoot(figure); libraries.set(key, frames); return frames;
}

const LEG = /Pelvis|Thigh|Calf|Foot|Toe/;
interface Kept { bone: THREE.Object3D; leg: boolean; clean: THREE.Quaternion; shown: THREE.Quaternion; offset: THREE.Quaternion; at?: { clean: THREE.Vector3; shown: THREE.Vector3; offset: THREE.Vector3 } }
const NONE = new THREE.Quaternion(), Q = new THREE.Quaternion();
/**
 * Keeps the captured pose apart from what is laid on top of it (knees, arms, leaning), and carries the difference over when the clip changes.
 * Only one clip plays at a time, so a change costs nothing more than a frame without one.
 */
export class PoseKeeper {
  private readonly bones: Kept[] = [];
  private gone = 1;
  private length = 1;
  constructor(figure: THREE.Object3D) { figure.traverse((bone) => { if (bone.name.startsWith('Bip01')) this.bones.push({ bone, leg: LEG.test(bone.name), clean: bone.quaternion.clone(), shown: bone.quaternion.clone(), offset: new THREE.Quaternion(), at: bone.name === 'Bip01_Pelvis' ? { clean: bone.position.clone(), shown: bone.position.clone(), offset: new THREE.Vector3() } : undefined }); }); }
  /** Before the clip moves on: three.js writes only bones that change, so the others must be as it left them. */
  restore(): void { for (const { bone, clean, at } of this.bones) { bone.quaternion.copy(clean); if (at) bone.position.copy(at.clean); } }
  /** After it: remembers the clip's pose and lays what is left of the old one over it. `seconds` starts a new transition. */
  settle(dt: number, seconds = 0): void {
    for (const { bone, clean, at } of this.bones) { clean.copy(bone.quaternion); if (at) at.clean.copy(bone.position); }
    if (seconds) { this.gone = 0; this.length = seconds; for (const { clean, shown, offset, at } of this.bones) { offset.copy(clean).invert().multiply(shown); if (at) at.offset.subVectors(at.shown, at.clean); } } else this.gone += dt / this.length;
    const left = fade(this.gone); if (left <= 0) return;
    for (const { bone, offset, at } of this.bones) { bone.quaternion.multiply(Q.copy(NONE).slerp(offset, left)); if (at) bone.position.addScaledVector(at.offset, left); }
  }
  /** At the very end: what everybody sees is where the next transition starts. */
  keep(which: 'all' | 'legs' | 'rest' = 'all'): void { for (const { bone, leg, shown, at } of this.bones) { if (which !== 'all' && leg !== (which === 'legs')) continue; shown.copy(bone.quaternion); if (at) at.shown.copy(bone.position); } }
}
