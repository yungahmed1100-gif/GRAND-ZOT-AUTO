import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { clamp, lerp } from '../core/math';

const SHADOW_SPAN = 85;
const DAY_FOG = new THREE.Color('#cdbfb0'), DUSK_FOG = new THREE.Color('#e58f78'), NIGHT_FOG = new THREE.Color('#141a30');
const NOON = new THREE.Color('#fff1da'), GOLDEN = new THREE.Color('#ff9a52'), MOON = new THREE.Color('#8ea6dd');

/** Sun, moon, sky dome, fog and reflections, driven by the in-game hour. */
export class SkySystem {
  readonly sun = new THREE.DirectionalLight('#fff', 3);
  night = 0;
  private readonly hemi = new THREE.HemisphereLight('#bcd4ee', '#8d7355', 1);
  private readonly sky = new Sky();
  private readonly stars: THREE.Points;
  private readonly pmrem: THREE.PMREMGenerator;
  private readonly fog = new THREE.Fog('#fff', 250, 4200);
  private readonly background = new THREE.Color('#141a30');
  private readonly probe = new THREE.Scene();
  private readonly probeSky = new Sky();
  private envHour = -9;
  private env?: THREE.WebGLRenderTarget;

  constructor(private readonly scene: THREE.Scene, private readonly renderer: THREE.WebGLRenderer) {
    this.pmrem = new THREE.PMREMGenerator(renderer);
    // The raw sun is thousands of times brighter than the scene; cap it so bloom stays a glow.
    for (const m of [this.sky.material, this.probeSky.material]) {
      const capped = m.fragmentShader.replace(/gl_FragColor = vec4\( texColor, 1\.0 \);/, 'gl_FragColor = vec4( min( texColor, vec3( SKY_CAP ) ), 1.0 );');
      if (capped === m.fragmentShader) console.warn('Sky shader changed in this three.js version; the sun may glare');
      m.fragmentShader = `#define SKY_CAP 1.25\n${capped}`;
    }
    scene.background = this.background;
    this.sky.scale.setScalar(14000); this.probeSky.scale.setScalar(900);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -SHADOW_SPAN, right: SHADOW_SPAN, top: SHADOW_SPAN, bottom: -SHADOW_SPAN, near: 1, far: 700 });
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.35;
    const pos = Array.from({ length: 1400 }, () => new THREE.Vector3().randomDirection()).flatMap((v) => [v.x * 9000, Math.abs(v.y) * 9000, v.z * 9000]);
    this.stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: '#fff', size: 1.7, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
    this.probe.add(this.probeSky);
    scene.fog = this.fog;
    scene.add(this.sun, this.sun.target, this.hemi, this.sky, this.stars);
  }

  update(hour: number, x: number, y: number, z: number) {
    const angle = ((hour - 6) / 12) * Math.PI, height = Math.sin(angle), isDay = height > -0.06;
    const dir = new THREE.Vector3(Math.cos(angle), Math.max(height, -0.12), 0.42).normalize();
    this.night = clamp(0.5 - height * 4, 0, 1);
    const golden = clamp(1 - height * 2.1, 0, 1), day = clamp(height * 5 + 0.3, 0, 1);
    for (const s of [this.sky, this.probeSky]) {
      const u = s.material.uniforms;
      u.turbidity.value = lerp(3.5, 7, golden); u.rayleigh.value = lerp(1.1, 2.9, golden); u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.82; u.sunPosition.value.copy(dir);
    }
    const light = isDay ? dir : new THREE.Vector3(-0.4, 0.8, 0.35).normalize();
    this.sun.color.copy(isDay ? NOON : MOON).lerp(GOLDEN, isDay ? golden : 0);
    this.sun.intensity = isDay ? lerp(1.6, 3.4, day) * clamp((height + 0.06) * 12, 0, 1) : 1.1;
    const snap = (v: number) => Math.round(v / 2) * 2;
    this.sun.target.position.set(snap(x), y, snap(z));
    this.sun.position.copy(this.sun.target.position).addScaledVector(light.y < 0.1 ? light.clone().setY(0.1).normalize() : light, 300);
    this.hemi.intensity = lerp(1.7, 1.5, this.night);
    this.hemi.color.set('#bcd4ee').lerp(new THREE.Color('#e9a3b4'), golden * (1 - this.night)).lerp(new THREE.Color('#4a5c94'), this.night);
    this.fog.color.copy(DAY_FOG).lerp(DUSK_FOG, golden * 0.85).lerp(NIGHT_FOG, this.night);
    (this.stars.material as THREE.PointsMaterial).opacity = this.night;
    this.stars.visible = this.night > 0.05; this.sky.visible = this.night < 0.97; this.background.copy(this.fog.color);
    for (const o of [this.sky, this.stars]) o.position.set(x, 0, z);
    if (Math.abs(hour - this.envHour) > 0.4) this.refreshEnvironment(hour);
  }

  private refreshEnvironment(hour: number) {
    this.envHour = hour;
    const previous = this.env;
    this.env = this.pmrem.fromScene(this.probe, 0, 1, 2000);
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = lerp(0.5, 0.3, this.night);
    previous?.dispose();
    this.renderer.toneMappingExposure = lerp(0.66, 1.1, this.night);
  }
}
