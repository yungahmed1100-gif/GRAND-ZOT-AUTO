import type { CarState } from './carPhysics';
import type { Chassis } from './suspension';

export type VehicleKind = 'saloon' | 'echo' | 'suv' | 'pickup' | 'van' | 'patrol' | 'royal' | 'muscle' | 'fastback' | 'bike' | 'sportbike' | 'tanker' | 'tipper';
export interface VehicleBody {
  /** Middles of the circles that touch walls, in metres along the car from its centre, and their radius. */
  probes: readonly number[]; radius: number;
  /** The same for touching other vehicles and people. */
  bumpers: readonly number[]; width: number;
  /** From the centre to the front bumper. */
  half: number;
  wheelbase: number;
  /** Tonnes. */
  mass: number;
  /** Rear wheel position for tyre marks and dust: along and across. */
  rear: readonly [along: number, across: number];
  /** How far back and how high the camera sits. */
  camera: readonly [back: number, up: number];
  /** Engine pitch and loudness against the Echo's. */
  voice: readonly [pitch: number, loudness: number];
}
const CAR: VehicleBody = { probes: [1.35, 0, -1.35], radius: 0.98, bumpers: [1.2, -1.2], width: 0.975, half: 2.3, wheelbase: 2.7, mass: 1.35, rear: [-1.35, 0.76], camera: [6.3, 1.25], voice: [1, 1] };
const BIKE: VehicleBody = { probes: [0.65, -0.55], radius: 0.4, bumpers: [0.65, -0.6], width: 0.42, half: 1.05, wheelbase: 1.42, mass: 0.24, rear: [-0.65, 0.02], camera: [4.7, 1.35], voice: [1.7, 0.8] };
const TRUCK: VehicleBody = { probes: [3.1, 1, -1, -3.1], radius: 1.3, bumpers: [3.1, 1, -1, -3.1], width: 1.3, half: 4.35, wheelbase: 5.6, mass: 14, rear: [-2.6, 1.04], camera: [12.5, 2.9], voice: [0.5, 1.5] };

/** Size, weight and character of everything with an engine. Models are in tools/assets/build-cars.py. */
export const BODIES: Record<VehicleKind, VehicleBody> = {
  saloon: CAR, echo: { ...CAR, probes: [1.15, 0, -1.15], radius: 0.87, bumpers: [1.15, -1.15], width: 0.88, half: 2.08, mass: 1, rear: [-1.15, 0.7], camera: [5.9, 1.3], voice: [1.12, 0.95] }, suv: { ...CAR, half: 2.4, mass: 2.1 }, patrol: { ...CAR, half: 2.4, mass: 2.2, voice: [0.72, 1.2] }, royal: { ...CAR, half: 2.4, mass: 1.75, voice: [0.8, 0.8] }, pickup: { ...CAR, half: 2.6, mass: 2 }, van: { ...CAR, half: 2.6, mass: 2.2, voice: [0.8, 1.1] },
  muscle: { ...CAR, half: 2.5, wheelbase: 2.95, mass: 1.95, camera: [6.6, 1.25], voice: [0.56, 1.7] }, fastback: { ...CAR, half: 2.4, wheelbase: 2.75, mass: 1.75, camera: [6.5, 1.2], voice: [0.64, 1.6] },
  bike: BIKE, sportbike: { ...BIKE, mass: 0.27, voice: [2.5, 0.9] }, tanker: TRUCK, tipper: { ...TRUCK, mass: 16 },
};
export const isBike = (kind: VehicleKind): boolean => kind === 'bike' || kind === 'sportbike';
export const isTruck = (kind: VehicleKind): boolean => kind === 'tanker' || kind === 'tipper';

export interface Obstacle { x: number; z: number; r: number; /** Metres per second, for things that drive. */ vx?: number; vz?: number }
/** Springs, travel and height of the weight. What is tall or heavy rolls slowly and far, what is low hardly at all. */
const RIDES: Partial<Record<VehicleKind, readonly [springs: number, travel: number, centre: number]>> = { suv: [0.8, 0.14, 0.74], patrol: [0.85, 0.15, 0.78], royal: [0.7, 0.11, 0.56], pickup: [0.9, 0.14, 0.7], van: [0.85, 0.12, 0.78], muscle: [1.15, 0.1, 0.5], fastback: [1.35, 0.09, 0.46], tanker: [1.1, 0.12, 1.25], tipper: [1.1, 0.12, 1.25] }, ORDINARY = [0.85, 0.11, 0.56] as const;
export const chassisOf = (kind: VehicleKind): Chassis => { const b = BODIES[kind], [springs, travel, centre] = RIDES[kind] ?? ORDINARY; return { mass: b.mass, front: b.wheelbase / 2, rear: -b.wheelbase / 2, half: b.rear[1], centre, springs, travel }; };
/** The ground a vehicle covers, as circles. */
export const footprintOf = (kind: VehicleKind, s: Pick<CarState, 'x' | 'z' | 'heading'>): Obstacle[] =>
  BODIES[kind].bumpers.map((o) => ({ x: s.x + Math.sin(s.heading) * o, z: s.z + Math.cos(s.heading) * o, r: BODIES[kind].width }));

/** What the town calls them. No real names, no real badges. */
export const VEHICLE_NAMES: Record<VehicleKind, string> = {
  saloon: 'السيارة', echo: 'الإيكو', suv: 'الجيب', patrol: 'الجيب المربع', royal: 'الفخمة', pickup: 'البيكب', van: 'الباص الصغير', muscle: 'المتحدّي أبو ديون', fastback: 'المستنقع جي تي',
  bike: 'دباب التوصيل', sportbike: 'الدباب المستعجل', tanker: 'تنكر الماي', tipper: 'القلّاب',
};
