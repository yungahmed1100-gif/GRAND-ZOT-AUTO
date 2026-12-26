import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { clamp, lerp } from '../core/math';
import { FEATURES } from '../core/settings';
import { CALM, type Air } from '../game/weather';
import { CLOUDS, sunBehind } from './clouds';
import { RELIEF } from './relief';
import { LIGHT_DEPTH, WIDEST, installSoftShadow } from './softShadow';
import { CLEAR_COVER, CLEAR_DENSITY, SkyDome, installHaze } from './atmosphere';

/** Shadow maps smaller than this keep the same softness everywhere. */
const SOFT_FROM = 2048;
const SUN_DISTANCE = 300, PROBE_STEP_HOURS = 0.4;
interface Mood { height: number; zenith: string; horizon: string; glow: string; cloud: string; sun: string; power: number; fill: number; exposure: number; haze: number }
/** Keyed by the sine of the sun's height; values between two keys are blended. */
const MOODS: Mood[] = [
  { height: -0.3, zenith: '#0a1226', horizon: '#1c2438', glow: '#000000', cloud: '#0d1424', sun: '#8ea6dd', power: 0.9, fill: 1.6, exposure: 1.9, haze: 0.00016 },
  { height: -0.06, zenith: '#16284f', horizon: '#6d5a72', glow: '#8a3a2a', cloud: '#4a3f5c', sun: '#8ea6dd', power: 0.6, fill: 1.35, exposure: 1.5, haze: 0.00022 },
  { height: 0.05, zenith: '#4a6591', horizon: '#e2a173', glow: '#ff9a4a', cloud: '#f0a68c', sun: '#ff8a40', power: 1.7, fill: 1.35, exposure: 1.12, haze: 0.00026 },
  { height: 0.3, zenith: '#4d7bb0', horizon: '#dcc4a4', glow: '#ffc98c', cloud: '#f6e2cf', sun: '#ffc489', power: 4.1, fill: 1.5, exposure: 1.0, haze: 0.0002 },
  { height: 0.7, zenith: '#3a74b5', horizon: '#c3d0d8', glow: '#fff0d8', cloud: '#f4f6f8', sun: '#fff1de', power: 4.6, fill: 1.2, exposure: 0.84, haze: 0.00015 },
];
/** The light inside rooms. */
const ROOM = { lamp: 1.5, fill: 1.1, glow: 0.55, exposure: 0.95 };
const COLORS = MOODS.map((m) => ({ zenith: new THREE.Color(m.zenith), horizon: new THREE.Color(m.horizon), glow: new THREE.Color(m.glow), cloud: new THREE.Color(m.cloud), sun: new THREE.Color(m.sun) }));
/** Colour of dust in the air and how thick each kind of weather makes the haze, per metre. */
const DUST = new THREE.Color('#d2a873'), DUST_HAZE = 0.0034, RAIN_HAZE = 0.0016, CLOUD_HAZE = 0.0002, PROBE_STEP_AIR = 0.14;
/** Sky covered on a clear day and on a grey one, how much of the sun a cloud takes, and how fast its edge passes. */
const FAIR = 0.4, COVERED = 1, CLOUD_SHADE = 0.45, SHADE_PACE = 0.02;
const grey = (c: THREE.Color, amount: number, dim: number) => { const l = (c.r * 0.3 + c.g * 0.6 + c.b * 0.1) * dim; return c.lerp(new THREE.Color(l * 0.96, l, l * 1.04), amount); };
const EARTH = new THREE.Color('#8f7355');

/** Sun, moon, sky dome, haze and reflections, driven by the in-game hour. */
export class SkySystem {
  readonly sun = new THREE.DirectionalLight('#fff', 3);
  night = 0;
  /** Sine of the sun's height. */
  height = 1;
  get towardsSun(): THREE.Vector3 { return this.dome.uniforms.uSun.value; }
  private readonly dome = new SkyDome();
  readonly hemi = new THREE.HemisphereLight('#bcd4ee', '#8d7355', 1);
  private readonly stars: THREE.Points;
  private readonly pmrem: THREE.PMREMGenerator;
  private readonly fog = new THREE.Fog('#fff', 0.0002, 420);
  private envHour = -9;
  private envAir = 0;
  private env?: THREE.WebGLRenderTarget;
  /** How far a passing cloud has dimmed the sun. */
  private shaded = 0;

  private span = 0;
  /** Fewer shadow pixels over a smaller area for weak devices. */
  setShadows(map: number, span: number): void {
    const { shadow } = this.sun; if (shadow.mapSize.x === map && this.span === span) return;
    this.span = span; Object.assign(shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 1 + LIGHT_DEPTH }); shadow.camera.updateProjectionMatrix();
    shadow.radius = map >= SOFT_FROM ? (WIDEST * map) / (2 * span) : 2.2; shadow.mapSize.set(map, map); shadow.map?.dispose(); shadow.map = null;
  }

  /** Soft, even light under a roof, whatever the hour. Runs after `update`, which sets everything again next frame. */
  shelter(x: number, y: number, z: number): void {
    this.sun.color.set('#ffe9c8'); this.sun.intensity = ROOM.lamp; this.sun.target.position.set(x, y, z); this.sun.position.set(x + 26, y + 90, z + 18);
    this.hemi.color.set('#fff3df'); this.hemi.groundColor.set('#8a7358'); this.hemi.intensity = ROOM.fill; this.fog.near = 0; this.stars.visible = false; this.dome.mesh.visible = false;
    this.renderer.toneMappingExposure = ROOM.exposure; this.roomEnv ??= this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.roomEnv; this.scene.environmentIntensity = ROOM.glow;
  }
  /** Back under the sky. */
  open(): void { this.dome.mesh.visible = true; this.envHour = -9; }
  private roomEnv?: THREE.Texture;

  constructor(private readonly scene: THREE.Scene, private readonly renderer: THREE.WebGLRenderer) {
    installHaze(); installSoftShadow();
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.sun.castShadow = true;
    this.setShadows(FEATURES.high.shadowMap, FEATURES.high.shadowSpan);
    this.sun.shadow.bias = -0.0002; this.sun.shadow.normalBias = 0.06;
    const pos = Array.from({ length: 1400 }, () => new THREE.Vector3().randomDirection()).flatMap((v) => [v.x * 9000, Math.abs(v.y) * 9000, v.z * 9000]);
    this.stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: '#fff', size: 1.7, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
    scene.fog = this.fog;
    scene.add(this.sun, this.sun.target, this.hemi, this.dome.mesh, this.stars);
  }

  update(hour: number, x: number, y: number, z: number, air: Air = CALM) {
    const angle = ((hour - 6) / 12) * Math.PI, height = Math.sin(angle), isDay = height > -0.02;
    this.height = height;
    const dir = new THREE.Vector3(Math.cos(angle), Math.max(height, -0.12), 0.42).normalize();
    this.night = clamp(0.5 - height * 4, 0, 1);
    const next = clamp(MOODS.findIndex((m) => m.height > height), 1, MOODS.length - 1), above = height >= MOODS[MOODS.length - 1].height ? MOODS.length - 1 : next, below = above - 1;
    const t = clamp((height - MOODS[below].height) / (MOODS[above].height - MOODS[below].height), 0, 1), a = MOODS[below], b = MOODS[above], ca = COLORS[below], cb = COLORS[above], u = this.dome.uniforms;
    u.uSun.value.copy(dir); RELIEF.uSunAt.value.copy(dir);
    u.uZenith.value.lerpColors(ca.zenith, cb.zenith, t); u.uHorizon.value.lerpColors(ca.horizon, cb.horizon, t); u.uGlow.value.lerpColors(ca.glow, cb.glow, t); u.uCloud.value.lerpColors(ca.cloud, cb.cloud, t);
    this.weigh(air); CLOUDS.uCover.value = lerp(lerp(FAIR, COVERED, air.cloud), FAIR * 0.5, air.dust) * (1 - this.night * 0.35 * (1 - air.cloud));
    this.shaded += (sunBehind(x, z, dir) * (1 - air.cloud) - this.shaded) * SHADE_PACE;
    this.fog.color.copy(u.uHorizon.value); this.fog.near = lerp(a.haze, b.haze, t) + air.dust * DUST_HAZE + air.rain * RAIN_HAZE + air.cloud * CLOUD_HAZE;
    // Sun and moon share one light; it fades out around the switch so shadows never jump.
    this.sun.color.lerpColors(ca.sun, cb.sun, t);
    this.sun.intensity = lerp(a.power, b.power, t) * clamp(Math.abs(height + 0.02) * 25, 0, 1) * (1 - air.cloud * (0.82 - this.night * 0.45)) * (1 - air.dust * 0.55) * (1 - this.shaded * CLOUD_SHADE);
    const light = isDay ? dir : new THREE.Vector3(-0.4, 0.8, 0.35).normalize(), texel = (this.span * 2) / this.sun.shadow.mapSize.x * 32, snap = (v: number) => Math.round(v / texel) * texel;
    this.sun.target.position.set(snap(x), y, snap(z));
    this.sun.position.copy(this.sun.target.position).addScaledVector(light.y < 0.08 ? light.clone().setY(0.08).normalize() : light, SUN_DISTANCE);
    this.hemi.intensity = lerp(a.fill, b.fill, t) * 0.5;
    this.hemi.color.copy(u.uZenith.value).lerp(u.uHorizon.value, 0.8); this.hemi.groundColor.copy(EARTH).multiplyScalar(0.7);
    this.renderer.toneMappingExposure = lerp(a.exposure, b.exposure, t);
    (this.stars.material as THREE.PointsMaterial).opacity = this.night * (1 - Math.max(air.cloud, air.dust));
    this.stars.visible = this.night > 0.05; this.stars.position.set(x, 0, z);
    const heavy = air.cloud + air.dust * 2;
    if (Math.abs(hour - this.envHour) > PROBE_STEP_HOURS || Math.abs(heavy - this.envAir) > PROBE_STEP_AIR) { this.envAir = heavy; this.refreshEnvironment(hour, lerp(a.fill, b.fill, t)); }
  }
  /** Tints the sky for clouds and dust. */
  private weigh(air: Air) {
    const u = this.dome.uniforms, zenith = u.uZenith.value, horizon = u.uHorizon.value;
    if (air.cloud) { grey(zenith, air.cloud * 0.9, 1.5); grey(horizon, air.cloud * 0.9, 0.8); grey(u.uCloud.value, air.cloud * 0.9, 0.7); u.uGlow.value.multiplyScalar(1 - air.cloud * 0.95); }
    if (air.dust) { const lit = horizon.r * 0.3 + horizon.g * 0.6 + horizon.b * 0.1, sand = DUST.clone().multiplyScalar(lit * 1.5); horizon.lerp(sand, air.dust * 0.85); zenith.lerp(sand, air.dust * 0.7); u.uCloud.value.lerp(sand, air.dust); u.uGlow.value.multiplyScalar(1 - air.dust * 0.7); }
    u.uWisps.value = lerp(CLEAR_COVER, 1.05, air.cloud); u.uDense.value = lerp(CLEAR_DENSITY, 0.92, air.cloud);
  }

  private refreshEnvironment(hour: number, fill: number) {
    this.envHour = hour;
    this.dome.setLight(EARTH.clone().multiply(this.sun.color).multiplyScalar(0.08 + this.sun.intensity * Math.max(0.15, this.dome.uniforms.uSun.value.y) * 0.36));
    const previous = this.env;
    this.env = this.pmrem.fromScene(this.dome.probe, 0, 0.1, 20);
    this.scene.environment = this.env.texture; this.scene.environmentIntensity = fill;
    previous?.dispose();
  }
}
