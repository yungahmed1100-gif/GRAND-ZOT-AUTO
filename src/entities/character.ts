import * as THREE from 'three';
import type { FighterPose } from '../game/fight';
import { poseFighter, posePlea, poseCarry, poseRider , type Plea } from './fightPose';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { models } from '../core/assets';
import { damp } from '../core/math';
import type { Physics } from '../physics/engine';
import { Ragdoll } from '../physics/ragdoll';
import { headwear } from './headwear';
import { SimpleFigure } from './simpleFigure';

export type Face = 'haidozo' | 'young' | 'stern' | 'slim' | 'calm' | 'old';
export interface Look { headgear: 'kumma' | 'massar' | 'hijab' | 'cap' | 'helmet'; robe: string; accent: string; skin: string; face?: Face; outfit?: 'dishdasha' | 'kurta' | 'abaya' | 'tunic'; width?: number; height?: number; beard?: 'none' | 'short' | 'full' | 'grey'; glasses?: boolean }
export const HAIDOZO: Look = { face: 'haidozo', headgear: 'kumma', robe: '#f7f6f2', accent: '#8c1c2f', skin: '#b98260', beard: 'short' };

/** Ground speed in m/s at which each captured clip was walked; playback is scaled so feet do not slide. */
const WALK_SPEED = 1.4, RUN_SPEED = 3.1, BIG = 1.35, FADE = 9, RISE = 0.9;
/** The skin colour the scans already have, so `Look.skin` can shift them lighter or darker. */
const SCAN_SKIN = new THREE.Color('#a8714f'), PALE_SCANS: Partial<Record<Face, number>> = { old: 0.5 };
/** Room for any pose, so nobody is culled while still in view. */
const BOUNDS = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.3);
const OPEN_BACK: Face[] = ['young', 'stern'];
type Clip = 'idle' | 'walk' | 'run' | 'talk' | 'sit';

/** Seconds, for blinking and for the breeze in the robes. Set once per frame. */
export const PEOPLE_TIME = { value: 0 };
/** Eyeball in the unposed scans: distance from the nose line, height, depth and radius. */
const EYES = { man: new THREE.Vector4(0.0325, 1.686, 0.095, 0.0178), woman: new THREE.Vector4(0.03, 1.6125, 0.0295, 0.0157) };
/** Loose cloth below the hips ripples; the lid closes over the eyeball from above every few seconds. */
const MOVING_VERTEX = /* glsl */`
  vRest = position; float beat = mod( uTime + uPhase, 3.4 + fract( uPhase ) * 2.0 ); vLid = smoothstep( 0.0, 0.07, beat ) * ( 1.0 - smoothstep( 0.1, 0.24, beat ) );
  float loose = uLoose * smoothstep( 0.95, 0.3, position.y ) * smoothstep( 0.05, 0.13, position.y ), turn = atan( position.x, position.z ) * 5.0 + position.y * 5.0 - uTime * 2.6 + uPhase;
  float gust = 0.6 + 0.4 * sin( uTime * 0.7 + uPhase );`;
const LID = /* glsl */`
  float lidded = step( distance( vec3( abs( vRest.x ), vRest.yz ), uEye.xyz ), uEye.w ) * step( uEye.y + uEye.w * ( 1.0 - 2.0 * vLid ), vRest.y ) * step( 0.02, vLid );
  diffuseColor.rgb = mix( diffuseColor.rgb, uLid, lidded );`;

const materials = new Map<string, THREE.MeshStandardMaterial>();
interface Build { head: boolean; woman: boolean; robe: boolean; tone: string }
/** Tints cloth and skin separately: cloth in the scans is almost grey, skin never is. */
function tinted(source: THREE.MeshStandardMaterial, key: string, skin: THREE.Color, cloth: THREE.Color, build: Build) {
  const id = `${source.name}|${key}`;
  let m = materials.get(id);
  if (m) return m;
  m = source.clone();
  m.envMapIntensity = 0.9;
  if (source.name.includes('opacity')) { m.transparent = false; m.alphaTest = 0.4; m.side = THREE.DoubleSide; }
  const uniforms = { uSkin: { value: skin }, uCloth: { value: cloth }, uTime: PEOPLE_TIME, uPhase: { value: (materials.size * 1.618) % 6.28 }, uLoose: { value: build.robe ? 1 : 0 }, uEye: { value: build.head ? EYES[build.woman ? 'woman' : 'man'] : new THREE.Vector4() }, uLid: { value: new THREE.Color(build.tone).multiplyScalar(0.8) } };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uPhase, uLoose; varying vec3 vRest; varying float vLid;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${MOVING_VERTEX}\nobjectNormal = normalize( objectNormal + vec3( position.z, 0.0, - position.x ) / max( length( position.xz ), 0.05 ) * cos( turn ) * loose * gust * 0.3 );`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * sin( turn ) * loose * gust * 0.011;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSkin, uCloth, uLid; uniform vec4 uEye; varying vec3 vRest; varying float vLid;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat hi = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ), lo = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ); diffuseColor.rgb *= mix( uCloth, uSkin, smoothstep( 0.2, 0.42, ( hi - lo ) / max( hi, 0.001 ) ) );' + LID);
  };
  m.customProgramCacheKey = () => 'person';
  materials.set(id, m);
  return m;
}

/** A person: scanned head and clothes on a shared skeleton, moved by captured walks, runs and gestures. */
export class Character {
  readonly root = new THREE.Group();
  /** Set while someone speaks or sits; walking always wins over both. */
  pose: 'stand' | 'talk' | 'sit' | 'ride' = 'stand';
  /** Set during a fist fight. */
  fighting?: FighterPose;
  /** Set while both hands are full. */
  carrying = false;
  /** Set while he begs an officer. */
  pleading?: Plea;
  private readonly simple?: SimpleFigure;
  private readonly mixer?: THREE.AnimationMixer;
  private readonly actions: Partial<Record<Clip, THREE.AnimationAction>> = {};
  private readonly body?: THREE.Object3D;
  private helmet?: THREE.Object3D;
  private hat?: THREE.Object3D;
  private limp?: Ragdoll;
  /** The pose he lay in, blended away as he gets up. */
  private lay: { bone: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3 }[] = [];
  private rising = 0;

  constructor(look: Look) {
    const woman = look.headgear === 'hijab', source = models[woman ? 'people-f' : 'people-m'];
    if (!source) { this.simple = new SimpleFigure(look); this.root.add(this.simple.root); return; }
    const face = look.face ?? 'calm', width = look.width ?? 1, outfit = look.outfit ?? (woman ? 'abaya' : 'dishdasha');
    const wanted = new Set(woman ? [`woman-${outfit}`] : [width > BIG && outfit === 'dishdasha' ? 'body-big' : `body-${outfit}`, `head-${face}`, ...(OPEN_BACK.includes(face) ? ['scalp'] : [])]);
    const figure = clone(source.scene), extra: THREE.Object3D[] = [], skin = new THREE.Color(look.skin);
    skin.setRGB(skin.r / SCAN_SKIN.r, skin.g / SCAN_SKIN.g, skin.b / SCAN_SKIN.b);
    const faceSkin = skin.clone().multiplyScalar(PALE_SCANS[face] ?? 1), white = new THREE.Color('#ffffff');
    figure.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      const part = o.parent?.name && wanted.has(o.parent.name) ? o.parent.name : o.name;
      if (!wanted.has(part)) { extra.push(o); return; }
      const material = o.material as THREE.MeshStandardMaterial, head = part.startsWith('head') || part === 'scalp', scarf = woman && !material.name.includes('body');
      const cloth = woman ? (outfit === 'tunic' ? (scarf ? new THREE.Color(look.accent).lerp(white, 0.35) : white) : white) : head ? white : new THREE.Color(look.robe);
      o.material = tinted(material, `${head ? 'h' : 'b'}${look.skin}${woman ? look.accent : look.robe}${face}`, head ? faceSkin : skin, cloth, { head: head || (woman && material.name.includes('head')), woman, robe: !head && outfit !== 'kurta' && outfit !== 'tunic', tone: look.skin });
      o.castShadow = o.receiveShadow = true;
      o.boundingSphere = BOUNDS; // three.js would measure this once, in whatever pose came first
    });
    for (const o of extra) o.removeFromParent();
    this.body = figure; this.root.add(figure);
    figure.updateMatrixWorld(true);
    if (look.headgear !== 'hijab') {
      const hat = headwear(look.headgear, look.accent, look.glasses ?? false), bone = figure.getObjectByName('Bip01_Head');
      figure.add(hat); bone?.attach(hat); this.hat = hat;
    }
    if (width <= BIG) figure.scale.set(0.35 + width * 0.65, 1, 0.35 + width * 0.65);
    this.root.scale.setScalar(look.height ?? 1);
    this.mixer = new THREE.AnimationMixer(figure);
    for (const clip of source.animations) { const a = this.mixer.clipAction(clip); a.play(); a.weight = clip.name === 'idle' ? 1 : 0; this.actions[clip.name as Clip] = a; }
    this.mixer.setTime(Math.random() * 8);
  }

  /** Sits on a motorcycle, with a helmet over the kumma, or in a seat. */
  ride(motorcycle: boolean) {
    this.pose = motorcycle ? 'ride' : 'sit';
    if (motorcycle && !this.helmet && this.body) { const bone = this.body.getObjectByName('Bip01_Head'), hat = this.hat; if (bone && hat) { this.helmet = headwear('helmet', '#f0ede4', false); hat.parent?.add(this.helmet); this.helmet.position.copy(hat.position); this.helmet.quaternion.copy(hat.quaternion); this.helmet.scale.copy(hat.scale); } }
    if (this.helmet) this.helmet.visible = motorcycle;
    if (this.hat && this.helmet) this.hat.visible = !motorcycle;
  }

  /** Lets go of every muscle. Returns false when there is no physics engine or no skeleton. */
  collapse(physics: Physics | null, v: THREE.Vector3, tumble = 3): boolean {
    if (!physics || !this.body || this.limp) return false;
    this.limp = Ragdoll.start(physics, this.body, v, tumble) ?? undefined;
    // The bounds are those of a standing man; lying down he would be culled as if he were not there.
    if (this.limp) this.body.traverse((o) => { o.frustumCulled = false; }); return Boolean(this.limp);
  }
  /** Where the hips lie, and how fast they still move, while he is limp. */
  get fallen(): { x: number; y: number; z: number; speed: number } | null { return this.limp ? { ...this.limp.at, speed: this.limp.speed } : null; }
  /** Pulls himself together from wherever he lies. */
  rise(at: { x: number; y: number; z: number }): void {
    if (!this.limp || !this.body) return;
    this.root.position.set(at.x, at.y, at.z); this.root.updateMatrixWorld(true); this.limp.apply();
    this.lay = []; this.body.traverse((bone) => { if (bone.name.startsWith('Bip01')) this.lay.push({ bone, q: bone.quaternion.clone(), p: bone.position.clone() }); });
    this.limp.end(); this.limp = undefined; this.body.traverse((o) => { o.frustumCulled = true; }); this.rising = RISE;
  }

  animate(speed: number, dt: number, airborne = false) {
    if (this.limp) { this.limp.apply(); return; }
    if (this.simple) { this.simple.animate(speed, dt, airborne); return; }
    const run = this.actions.run ? THREE.MathUtils.smoothstep(speed, 1.9, 3.2) : 0, move = Math.min(1, speed / 0.6), rest: Clip = this.pose === 'talk' && this.actions.talk ? 'talk' : (this.pose === 'sit' || this.pose === 'ride') && this.actions.sit ? 'sit' : 'idle';
    const target: Partial<Record<Clip, number>> = { walk: move * (1 - run), run: move * run, [rest]: 1 - move }, k = damp(FADE, dt);
    for (const [name, a] of Object.entries(this.actions) as [Clip, THREE.AnimationAction][]) a.weight += ((target[name] ?? 0) - a.weight) * k;
    // Walk and run share one step rhythm, so blending between them never crosses the legs.
    const { walk, run: runAction } = this.actions, rate = airborne ? 0.15 : 1;
    if (walk) walk.timeScale = (Math.max(0.3, speed) / WALK_SPEED) * rate;
    if (runAction) runAction.timeScale = (Math.max(0.3, speed) / RUN_SPEED) * rate;
    this.mixer?.update(dt);
    if (!this.body) return;
    this.body.rotation.x = airborne ? 0.08 : 0;
    if (this.pose === 'ride') poseRider(this.root, this.body);
    if (this.rising > 0) { this.rising -= dt; const k = THREE.MathUtils.smoothstep(this.rising / RISE, 0, 1); for (const { bone, q, p } of this.lay) { bone.quaternion.slerp(q, k); if (bone.name === 'Bip01_Pelvis') bone.position.lerp(p, k); } if (this.rising <= 0) this.lay = []; }
    if (this.carrying) poseCarry(this.root, this.body);
    if (this.pleading) posePlea(this.root, this.body, this.pleading);
    if (this.fighting) this.body.rotation.x = poseFighter(this.root, this.body, this.fighting);
  }
}
