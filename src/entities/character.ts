import * as THREE from 'three';
import type { FighterPose } from '../game/fight';
import { poseFighter } from './fightPose';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { models } from '../core/assets';
import { damp } from '../core/math';
import { headwear } from './headwear';
import { SimpleFigure } from './simpleFigure';

export type Face = 'haidozo' | 'young' | 'stern' | 'slim' | 'calm' | 'old';
export interface Look { headgear: 'kumma' | 'massar' | 'hijab' | 'cap'; robe: string; accent: string; skin: string; face?: Face; outfit?: 'dishdasha' | 'kurta' | 'abaya' | 'tunic'; width?: number; height?: number; beard?: 'none' | 'short' | 'full' | 'grey'; glasses?: boolean }
export const HAIDOZO: Look = { face: 'haidozo', headgear: 'kumma', robe: '#f7f6f2', accent: '#8c1c2f', skin: '#b98260', beard: 'short' };

/** Ground speed in m/s at which each captured clip was walked; playback is scaled so feet do not slide. */
const WALK_SPEED = 1.4, RUN_SPEED = 3.1, BIG = 1.35, FADE = 9;
/** The skin colour the scans already have, so `Look.skin` can shift them lighter or darker. */
const SCAN_SKIN = new THREE.Color('#a8714f'), PALE_SCANS: Partial<Record<Face, number>> = { old: 0.5 };
/** Room for any pose, so nobody is culled while still in view. */
const BOUNDS = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.3);
const OPEN_BACK: Face[] = ['young', 'stern'];
type Clip = 'idle' | 'walk' | 'run' | 'talk' | 'sit';

const materials = new Map<string, THREE.MeshStandardMaterial>();
/** Tints cloth and skin separately: cloth in the scans is almost grey, skin never is. */
function tinted(source: THREE.MeshStandardMaterial, key: string, skin: THREE.Color, cloth: THREE.Color) {
  const id = `${source.name}|${key}`;
  let m = materials.get(id);
  if (m) return m;
  m = source.clone();
  m.envMapIntensity = 0.9;
  if (source.name.includes('opacity')) { m.transparent = false; m.alphaTest = 0.4; m.side = THREE.DoubleSide; }
  const uniforms = { uSkin: { value: skin }, uCloth: { value: cloth } };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSkin, uCloth;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat hi = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ), lo = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ); diffuseColor.rgb *= mix( uCloth, uSkin, smoothstep( 0.2, 0.42, ( hi - lo ) / max( hi, 0.001 ) ) );');
  };
  m.customProgramCacheKey = () => 'person';
  materials.set(id, m);
  return m;
}

/** A person: scanned head and clothes on a shared skeleton, moved by captured walks, runs and gestures. */
export class Character {
  readonly root = new THREE.Group();
  /** Set while someone speaks or sits; walking always wins over both. */
  pose: 'stand' | 'talk' | 'sit' = 'stand';
  /** Set during a fist fight. */
  fighting?: FighterPose;
  private readonly simple?: SimpleFigure;
  private readonly mixer?: THREE.AnimationMixer;
  private readonly actions: Partial<Record<Clip, THREE.AnimationAction>> = {};
  private readonly body?: THREE.Object3D;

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
      o.material = tinted(material, `${head ? 'h' : 'b'}${look.skin}${woman ? look.accent : look.robe}${face}`, head ? faceSkin : skin, cloth);
      o.castShadow = o.receiveShadow = true;
      o.boundingSphere = BOUNDS; // three.js would measure this once, in whatever pose came first
    });
    for (const o of extra) o.removeFromParent();
    this.body = figure; this.root.add(figure);
    figure.updateMatrixWorld(true);
    if (look.headgear !== 'hijab') {
      const hat = headwear(look.headgear, look.accent, look.glasses ?? false), bone = figure.getObjectByName('Bip01_Head');
      figure.add(hat); bone?.attach(hat);
    }
    if (width <= BIG) figure.scale.set(0.35 + width * 0.65, 1, 0.35 + width * 0.65);
    this.root.scale.setScalar(look.height ?? 1);
    this.mixer = new THREE.AnimationMixer(figure);
    for (const clip of source.animations) { const a = this.mixer.clipAction(clip); a.play(); a.weight = clip.name === 'idle' ? 1 : 0; this.actions[clip.name as Clip] = a; }
    this.mixer.setTime(Math.random() * 8);
  }

  animate(speed: number, dt: number, airborne = false) {
    if (this.simple) { this.simple.animate(speed, dt, airborne); return; }
    const run = this.actions.run ? THREE.MathUtils.smoothstep(speed, 1.9, 3.2) : 0, move = Math.min(1, speed / 0.6), rest: Clip = this.pose === 'talk' && this.actions.talk ? 'talk' : this.pose === 'sit' && this.actions.sit ? 'sit' : 'idle';
    const target: Partial<Record<Clip, number>> = { walk: move * (1 - run), run: move * run, [rest]: 1 - move }, k = damp(FADE, dt);
    for (const [name, a] of Object.entries(this.actions) as [Clip, THREE.AnimationAction][]) a.weight += ((target[name] ?? 0) - a.weight) * k;
    // Walk and run share one step rhythm, so blending between them never crosses the legs.
    const { walk, run: runAction } = this.actions, rate = airborne ? 0.15 : 1;
    if (walk) walk.timeScale = (Math.max(0.3, speed) / WALK_SPEED) * rate;
    if (runAction) runAction.timeScale = (Math.max(0.3, speed) / RUN_SPEED) * rate;
    this.mixer?.update(dt);
    if (!this.body) return;
    this.body.rotation.x = airborne ? 0.08 : 0;
    if (this.fighting) this.body.rotation.x = poseFighter(this.root, this.body, this.fighting);
  }
}
