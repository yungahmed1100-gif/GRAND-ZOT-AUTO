import * as THREE from 'three';
import { SOAKED, WETNESS } from '../world/wet';
import { THROUGH, bodyGlow } from '../world/through';
import { WIND, WIND_GLSL } from '../world/wind';
import type { FighterPose } from '../game/fight';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { poseChore, type Chore, poseFighter, posePlea, poseCarry, poseBroadSeat, poseScratch, poseRider, type Plea } from './fightPose';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { models } from '../core/assets';
import type { Physics } from '../physics/engine';
import { Ragdoll } from '../physics/ragdoll';
import { VIEW } from '../world/reach';
import { createHair } from './hair';
import { headwear } from './headwear';
import { DUTY, wearUniform } from './uniform';
import { SimpleFigure } from './simpleFigure';
import { choose, footOf, isOnce, lastStep, libraryOf, paceAt, PoseKeeper, readFeet, type GaitClip, type MotionFrame } from './gait';
import { Footwork, Lean } from './limbs';
import { glance, poseAir, poseBrace, poseReel, turnHead } from './stance';
import { Balance } from '../game/crowd';
import { clamp, damp } from '../core/math';

export type Face = 'haidozo' | 'young' | 'stern' | 'slim' | 'calm' | 'old' | 'office' | 'sporty' | 'courier' | 'gardener' | 'broad' | 'sharp' | 'uncle' | 'soft';
/** The women's faces fit under every scarf and hood. */
export const WOMEN_FACES = ['layla', 'salma', 'hind', 'mona', 'zain', 'ruqa'] as const;
export type WomanFace = typeof WOMEN_FACES[number];
export const isWomanFace = (face: string | undefined): face is WomanFace => (WOMEN_FACES as readonly string[]).includes(face ?? '');
/** People in working clothes: one scan from hair to shoes. */
export type Whole = 'builder' | 'foreman' | 'courier' | 'gardener' | 'tourist' | 'office' | 'sporty';
export interface Look { /** `none` needs a `crown-` part for the face, with its hair. */ headgear: 'kumma' | 'massar' | 'hijab' | 'cap' | 'capback' | 'helmet' | 'beret' | 'peaked' | 'none'; robe: string; accent: string; skin: string; face?: Face | WomanFace; outfit?: 'dishdasha' | 'kurta' | 'track' | 'polo' | 'shirt' | 'denim' | 'hoodie' | 'abaya' | 'tunic' | 'coat' | 'suit' | 'cardigan' | 'site' | /** A policeman's; `vest` is for directing traffic. */ 'police' | 'vest'; width?: number; height?: number; beard?: 'none' | 'short' | 'full' | 'grey'; glasses?: boolean; whole?: Whole }
export const HAIDOZO: Look = { face: 'haidozo', headgear: 'none', robe: '#f7f6f2', accent: '#8c1c2f', skin: '#b98260', beard: 'short' };

/** Ground speed in m/s at which each captured clip was walked; playback is scaled so feet do not slide. */
const WALK_SPEED = 1.4, RUN_SPEED = 3.1, BIG = 1.35, RISE = 0.9;
/** Seconds in which one clip melts into the next: between two gaits, and into a gesture or a pose. */
const STEP_BLEND = 0.34, POSE_BLEND = 0.48, SEARCH = 0.12, MOVING = 0.22, EYES_UP = 1.6, SPIN = 0.7, BRAKING = -7, TURN_PACE = 1.2, LOOKING = 5, AT_REST: MotionFrame['pace'] = [0, 0, 0, 0, 0, 0];
/** The skin colour the scans already have, so `Look.skin` can shift them lighter or darker. */
/** Bare heads with loose strands over the scanned hair. */
const LOOSE_HAIR: readonly (Look['face'])[] = ['haidozo', 'courier'];
const SCAN_SKIN = new THREE.Color('#a8714f'), PALE_SCANS: Partial<Record<Face | WomanFace | Whole, number>> = { mona: 0.66, ruqa: 0.7, broad: 0.62, uncle: 0.6, soft: 0.75, old: 0.5, office: 0.62, sporty: 0.62, courier: 0.62, gardener: 0.62, builder: 0.62, tourist: 0.8 };
/** The same for the hands that belong to an outfit. */
const HAND_TONE: Partial<Record<NonNullable<Look['outfit']>, number>> = { suit: 2.5, coat: 0.7, cardigan: 0.75, track: 0.62, shirt: 0.62, police: 0.62, vest: 0.62, polo: 0.8, denim: 1.5 };
/** Scans in colours of their own, where `robe` only shades them. */
const COLOURFUL: readonly NonNullable<Look['outfit']>[] = ['coat', 'suit', 'cardigan', 'site', 'track', 'polo', 'shirt', 'police', 'vest', 'denim', 'hoodie'];
/** Room for any pose, so nobody is culled while still in view. */
const BOUNDS = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.3);
const OPEN_BACK: Face[] = ['young', 'stern'];
/** Short acting for a scene, played while standing. */
export type Gesture = 'laugh' | 'shrug' | 'sad' | 'wave' | 'clap' | 'drink' | 'think' | 'angry' | /** Scratches his head, as Haidozo does before a lie. */ 'scratch';
/** Small steps on the spot while he turns round. */
type Turn = 'turnLeft' | 'turnRight';
const GESTURES: ReadonlySet<string> = new Set<Gesture>(['laugh', 'shrug', 'sad', 'wave', 'clap', 'drink', 'think', 'angry']);
type Clip = GaitClip | Turn | 'talk' | 'sit' | 'phone' | Gesture;

const flat = (g: THREE.BufferGeometry, colour: string) => { const c = new THREE.Color(colour), n = g.getAttribute('position').count; return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); };
/** The broom and the camera are placed in the person's frame, the phone in the palm. */
const TOOLS: Record<Exclude<Chore, 'traffic'> | 'phone', THREE.BufferGeometry> = {
  sweep: mergeGeometries([flat(new THREE.CylinderGeometry(0.014, 0.014, 1.35, 6).translate(0, 0.45, 0), '#a98458'), flat(new THREE.CylinderGeometry(0.035, 0.13, 0.3, 8).translate(0, -0.33, 0), '#8f7a3c')]).translate(0, -0.2, 0).translate(0, 0.95, 0.35),
  photo: mergeGeometries([flat(new THREE.BoxGeometry(0.15, 0.075, 0.009), '#17181b'), flat(new THREE.BoxGeometry(0.138, 0.065, 0.002).translate(0, 0, -0.006), '#7fb2d8')]).translate(0, 1.53, 0.42),
  phone: mergeGeometries([flat(new THREE.BoxGeometry(0.075, 0.009, 0.15), '#17181b'), flat(new THREE.BoxGeometry(0.066, 0.002, 0.138).translate(0, 0.006, 0), '#a9cde6')]),
};
const TOOL_LOOK = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });

/** Seconds, for blinking and for the breeze in the robes. Set once per frame. */
export const PEOPLE_TIME = { value: 0 };
/** How fast Haidozo himself is going, in metres per second along x and z: his robe trails behind him. */
export const TRAIL = { value: new THREE.Vector2() };
const STILL = { value: new THREE.Vector2() };
/** Eyeball in the unposed scans: distance from the nose line, height, depth and radius. */
const EYES = { man: new THREE.Vector4(0.0325, 1.686, 0.095, 0.0178), woman: new THREE.Vector4(0.03, 1.6125, 0.0295, 0.0157) };
/** Loose cloth below the hips ripples; the lid closes over the eyeball from above every few seconds. */
const MOVING_VERTEX = /* glsl */`
  vRest = position; float beat = mod( uTime + uPhase, 3.4 + fract( uPhase ) * 2.0 ); vLid = smoothstep( 0.0, 0.07, beat ) * ( 1.0 - smoothstep( 0.1, 0.24, beat ) );
  float loose = uLoose * smoothstep( 0.95, 0.3, position.y ) * smoothstep( 0.05, 0.13, position.y ), turn = atan( position.x, position.z ) * 5.0 + position.y * 5.0 - uTime * 2.6 + uPhase;
  float gust = 0.6 + 0.4 * sin( uTime * 0.7 + uPhase );`;
/** The robe is pushed in world directions, after the bones have moved it: away from the wind, but never into the legs, and hardly at all when wet. */
const ROBE_VERTEX = /* glsl */`
  if ( loose > 0.0 ) {
    vec2 rAir = windAt( modelMatrix[ 3 ].xz ) - uTrail; float rForce = length( rAir ), rPush = min( rForce, 11.0 ) * 0.0105 * loose * ( 1.0 - 0.75 * uWet );
    vec3 rDir = vec3( rAir.x, 0.0, rAir.y ) / max( rForce, 0.01 ), rOut = normalize( mat3( modelMatrix ) * objectNormal ); float rBeat = 0.72 + 0.28 * sin( uWindBeat * 5.8 + uPhase + turn * 0.4 );
    vec3 rWorld = rDir * rPush * rBeat * ( 0.12 + 0.88 * smoothstep( - 0.15, 0.55, dot( rOut, rDir ) ) );
    transformed += vec3( dot( modelMatrix[ 0 ].xyz, rWorld ) / dot( modelMatrix[ 0 ].xyz, modelMatrix[ 0 ].xyz ), dot( modelMatrix[ 1 ].xyz, rWorld ) / dot( modelMatrix[ 1 ].xyz, modelMatrix[ 1 ].xyz ), dot( modelMatrix[ 2 ].xyz, rWorld ) / dot( modelMatrix[ 2 ].xyz, modelMatrix[ 2 ].xyz ) );
  }`;
const LID = /* glsl */`
  float lidded = step( distance( vec3( abs( vRest.x ), vRest.yz ), uEye.xyz ), uEye.w ) * step( uEye.y + uEye.w * ( 1.0 - 2.0 * vLid ), vRest.y ) * step( 0.02, vLid );
  diffuseColor.rgb = mix( diffuseColor.rgb, uLid, lidded );`;

/** The scanned dishdasha has grey smudges all over. Wide patches are brought to one brightness, while seams and folds stay. */
const DISHDASHA = 'm251_body', FRESH = 0.62;
const LAUNDER = /* glsl */`
  if ( uFresh > 0.0 ) { vec3 wide = texture2D( map, vMapUv, 4.0 ).rgb; float dull = dot( wide, vec3( 0.3, 0.6, 0.1 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ) * clamp( uFresh / max( dull, 0.01 ), 0.9, 1.9 ), 0.85 * ( 1.0 - bare ) * smoothstep( 0.2, 0.32, dull ) * smoothstep( 0.12, 0.17, vRest.y ) ); }
`;
/** A colour as the shader counts it. */
const inShader = (colour: string): string => { const c = new THREE.Color(colour); return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`; };
const PAINT = /* glsl */`
  if ( uDuty > 0.0 ) {
    float dull = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ), high = vRest.y, across = abs( vRest.x );
    vec3 worn = high > ${DUTY.waist} ? ${inShader(DUTY.shirt)} * clamp( dull * 2.7, 0.35, 1.15 ) : high > ${DUTY.ankle} ? ${inShader(DUTY.trousers)} * ( 0.75 + clamp( dull * 9.0, 0.0, 1.1 ) ) : ${inShader(DUTY.boots)};
    worn = mix( worn, ${inShader(DUTY.trousers)} * ( 0.6 + dull ), step( across, 0.065 ) * step( 1.33, high ) * step( hi - lo, 0.13 * hi ) );
    float vest = step( 1.5, uDuty ) * step( ${DUTY.waist + 0.02}, high ) * step( across, 0.185 ), silver = max( step( abs( high - 1.13 ), 0.024 ), step( abs( across - 0.115 ), 0.02 ) * step( 1.13, high ) );
    worn = mix( worn, mix( vec3( 0.62, 0.86, 0.02 ), vec3( 0.68, 0.7, 0.72 ), silver ) * clamp( dull * 3.2, 0.5, 1.15 ), vest );
    diffuseColor.rgb = mix( diffuseColor.rgb, worn, ( 1.0 - bare * step( 0.4, across ) ) * ( 1.0 - step( 0.27, across ) * step( high, ${DUTY.waist + 0.09} ) ) );
  }
  diffuseColor.rgb = mix( diffuseColor.rgb, uPaint * dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) * 3.4, uPainted * step( abs( vRest.x ), 0.53 ) * step( 0.055, vRest.y ) );`;
/** Everything above the forehead, behind the temples, or as pale as cloth is the band; eyes and mouth stay clear. */
const BAND = /* glsl */`
  float face = step( distance( vec3( abs( vRest.x ), vRest.yz ), uEye.xyz ), uEye.w * 1.25 );
  float band = max( smoothstep( 1.6535, 1.6545, vRest.y + vRest.x * vRest.x * 9.0 ), max( smoothstep( 0.002, -0.002, vRest.z ), step( hi - lo, 0.09 * hi ) * step( 0.3, hi ) * step( 0.055, abs( vRest.x ) + step( vRest.y, 1.52 ) ) ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, uBand * ( 0.75 + 0.25 * smoothstep( 1.653, 1.66, vRest.y ) ), uBanded * band * ( 1.0 - face ) );`;

const materials = new Map<string, THREE.MeshStandardMaterial>();
interface Build { head: boolean; woman: boolean; robe: boolean; tone: string; /** Shirt and trousers become a uniform: 1, or 2 with a bright vest. */ duty?: number; /** Colourful clothes, which must not be taken for skin. */ dyed?: boolean; /** Haidozo's own robe, which trails behind him. */ own?: boolean; /** Repaints a tunic, whose scan is olive green, leaving the hands alone. */ paint?: THREE.Color; /** Colour of the band under a woman's scarf, which hides the hairline. */ band?: THREE.Color }
/** Tints cloth and skin separately: cloth in the scans is almost grey, skin never is. */
function tinted(source: THREE.MeshStandardMaterial, key: string, skin: THREE.Color, cloth: THREE.Color, build: Build) {
  const id = `${source.name}|${key}`;
  let m = materials.get(id);
  if (m) return m;
  m = source.clone();
  m.envMapIntensity = 0.9;
  if (source.name.includes('opacity')) { m.transparent = false; m.alphaTest = 0.4; m.side = THREE.DoubleSide; }
  const uniforms = { ...WIND, ...THROUGH, uTrail: build.own ? TRAIL : STILL, uWet: WETNESS, uSkin: { value: skin }, uCloth: { value: cloth }, uTime: PEOPLE_TIME, uDyed: { value: build.dyed ? 1 : 0 }, uDuty: { value: build.duty ?? 0 }, uPhase: { value: (materials.size * 1.618) % 6.28 }, uLoose: { value: build.robe ? 1 : 0 }, uFresh: { value: source.name.includes(DISHDASHA) ? FRESH : 0 }, uEye: { value: build.head ? EYES[build.woman ? 'woman' : 'man'] : new THREE.Vector4(0, 0, 0, 0) }, uPaint: { value: build.paint ?? new THREE.Color(0) }, uPainted: { value: build.paint ? 1 : 0 }, uBand: { value: build.band ?? new THREE.Color(0) }, uBanded: { value: build.band ? 1 : 0 }, uLid: { value: new THREE.Color(build.tone).multiplyScalar(0.8) } };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uPhase, uLoose, uWet; uniform vec2 uTrail;' + WIND_GLSL + '\nvarying vec3 vRest; varying float vLid;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${MOVING_VERTEX}\nobjectNormal = normalize( objectNormal + vec3( position.z, 0.0, - position.x ) / max( length( position.xz ), 0.05 ) * cos( turn ) * loose * gust * 0.3 );`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * sin( turn ) * loose * gust * 0.011;')
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${ROBE_VERTEX}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${SOAKED}` + '\nuniform float uDuty, uDyed, uBanded, uPainted, uFresh; uniform vec3 uPaint, uSkin, uCloth, uLid, uBand; uniform vec4 uEye; varying vec3 vRest; varying float vLid; uniform float uThrough, uLoose; float bare = 0.0;')
      .replace('#include <lights_fragment_end>', `${bodyGlow('bare', '( 1.0 - bare ) * uLoose * smoothstep( 1.0, 0.4, vRest.y )')}\n#include <lights_fragment_end>`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat hi = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ), lo = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ); bare = smoothstep( 0.2, 0.42, ( hi - lo ) / max( hi, 0.001 ) ) * mix( 1.0, step( 0.45 * diffuseColor.r, diffuseColor.g ) * step( diffuseColor.b * 0.86, diffuseColor.g ) * step( diffuseColor.g, diffuseColor.r ), uDyed );' + LAUNDER + 'diffuseColor.rgb *= mix( uCloth * ( 1.0 - soaked() * 0.3 ), uSkin, bare );' + PAINT + BAND + LID);
  };
  m.customProgramCacheKey = () => 'person';
  materials.set(id, m);
  return m;
}

/** A person: scanned head and clothes on a shared skeleton, moved by captured walks, runs and gestures. */
export class Character {
  readonly root = new THREE.Group();
  /** Set while someone speaks or sits; walking always wins over both. */
  pose: 'stand' | 'talk' | 'sit' | 'ride' | 'phone' = 'stand';
  /** Acting that replaces the pose while he stands still. */
  get gesture(): Gesture | undefined { return this.acting; }
  set gesture(name: Gesture | undefined) {
    if (name && name !== this.acting && this.mixer) {
      const clip = (this.clips ?? []).find((c) => c.name === name), action = this.actions[name] ?? (clip && this.mixer.clipAction(clip));
      if (action) { if (!this.actions[name]) action.weight = 0; action.reset().play(); this.actions[name] = action; }
    }
    this.acting = name;
  }
  private acting?: Gesture;
  private clips?: THREE.AnimationClip[];
  /** Set during a fist fight. */
  fighting?: FighterPose;
  /** Set while standing at work. */
  chore?: Chore;
  private readonly tools: Partial<Record<keyof typeof TOOLS, THREE.Object3D>> = {};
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
  private frames: readonly MotionFrame[] = [];
  private keeper?: PoseKeeper;
  private shown = false;
  private footwork?: Footwork;
  private hair?: THREE.Mesh | null;
  private readonly lean = new Lean();
  /** Tips him over when he is pushed, and brings him upright again. */
  readonly balance = new Balance();
  /** Both hands on a wall. */
  bracing = false;
  /** What he looks at, in the world. */
  gaze?: { x: number; y: number; z: number };
  /** How far he is into a leap, against a wall, and with his head turned. */
  private aloft = 0; private braced = 0; private turned = 0; private nodded = 0;
  private playing: Clip = 'idle';
  private searchIn = 0;
  /** The ground under his shoes. Set while he is near enough for anybody to see whether his feet touch it. */
  footing?: (x: number, z: number) => number;

  constructor(private readonly look: Look) {
    const woman = look.headgear === 'hijab', source = models[woman ? 'people-f' : 'people-m'];
    if (!source) { this.simple = new SimpleFigure(look); this.root.add(this.simple.root); return; }
    const face = look.face ?? (woman ? 'layla' : 'calm'), width = look.width ?? 1, outfit = look.outfit ?? (woman ? 'abaya' : 'dishdasha'); this.broad = outfit === 'hoodie';
    const duty = outfit === 'vest' ? 2 : outfit === 'police' ? 1 : 0, clothes = duty ? 'shirt' : outfit, shell: THREE.BufferGeometry[] = [];
    const wanted = new Set(look.whole ? [`man-${look.whole}`] : woman ? [`woman-${outfit}`, `face-${isWomanFace(face) ? face : 'layla'}`, ...(outfit === 'abaya' ? [] : ['shawl']), ...(outfit === 'site' ? ['helmet'] : [])] : [width > BIG && outfit === 'dishdasha' ? 'body-big' : `body-${clothes}`, `head-${face}`, ...((OPEN_BACK as string[]).includes(face) ? ['scalp'] : []), ...(look.headgear === 'none' ? [`crown-${face}`] : [])]);
    const figure = clone(source.scene), extra: THREE.Object3D[] = [], skin = new THREE.Color(look.skin);
    skin.setRGB(skin.r / SCAN_SKIN.r, skin.g / SCAN_SKIN.g, skin.b / SCAN_SKIN.b);
    const faceSkin = skin.clone().multiplyScalar(PALE_SCANS[look.whole ?? face] ?? 1), white = new THREE.Color('#ffffff');
    figure.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      const part = o.parent?.name && wanted.has(o.parent.name) ? o.parent.name : o.name;
      if (!wanted.has(part)) { extra.push(o); return; }
      const material = o.material as THREE.MeshStandardMaterial, head = part.startsWith('head') || part.startsWith('face') || part.startsWith('crown') || part === 'scalp' || (look.whole !== undefined && /head|opacity/.test(material.name)), scarf = part === 'shawl';
      const cloth = look.whole ? white : woman ? (scarf ? new THREE.Color(look.accent).lerp(white, 0.35) : white) : head ? white : new THREE.Color(look.robe);
      o.material = tinted(material, `${head ? 'h' : scarf ? 's' : 'b'}${look.skin}${woman ? look.accent + look.robe : look.robe}${look.whole ?? face}${woman || COLOURFUL.includes(outfit) ? outfit : ''}`, head || look.whole ? faceSkin : skin.clone().multiplyScalar(HAND_TONE[outfit] ?? 1), cloth, { head, woman, duty: head ? 0 : duty, own: look === HAIDOZO, robe: !head && !look.whole && (outfit === 'dishdasha' || outfit === 'abaya'), paint: outfit === 'tunic' && !head && !scarf ? new THREE.Color(look.robe) : undefined, band: woman && head ? (outfit === 'abaya' ? new THREE.Color('#0d0c0f') : new THREE.Color(look.accent).lerp(white, 0.2).multiplyScalar(0.55)) : undefined, dyed: !head && (look.whole !== undefined || COLOURFUL.includes(outfit)), tone: look.skin });
      if (duty && !head) shell.push(o.geometry);
      o.receiveShadow = true; o.castShadow = !(woman && head); o.userData.shadeless = woman && head; // a scarf already throws the head's shadow
      o.boundingSphere = BOUNDS; // three.js would measure this once, in whatever pose came first
    });
    for (const o of extra) o.removeFromParent();
    this.body = figure; this.root.add(figure);
    figure.updateMatrixWorld(true);
    if (duty) wearUniform(figure, shell, duty === 2);
    if (look.headgear !== 'hijab') {
      // A bare head gets an empty hat, so that a helmet still finds its place.
      const hat = look.headgear === 'none' ? new THREE.Group() : headwear(look.headgear, look.accent, look.glasses ?? false), bone = figure.getObjectByName('Bip01_Head');
      figure.add(hat); bone?.attach(hat); this.hat = hat;
      if (look.headgear === 'none' && LOOSE_HAIR.includes(look.face) && bone) { figure.traverse((o) => { if (o instanceof THREE.SkinnedMesh && (o.name.startsWith('crown') || o.parent?.name.startsWith('crown'))) this.hair ??= createHair(o, look === HAIDOZO ? TRAIL : STILL); }); if (this.hair) { figure.add(this.hair); bone.attach(this.hair); } }
    }
    this.clips = source.animations; this.frames = libraryOf(woman ? 'women' : 'men', figure, source.animations, { idle: 0, walk: WALK_SPEED, run: RUN_SPEED });
    if (width <= BIG || outfit !== 'dishdasha' && outfit !== 'hoodie') figure.scale.set(0.35 + width * 0.65, 1, 0.35 + width * 0.65);
    this.root.scale.setScalar(look.height ?? 1);
    this.mixer = new THREE.AnimationMixer(figure); this.keeper = new PoseKeeper(figure); this.footwork = new Footwork(this.root, figure);
    for (const clip of source.animations) { if (GESTURES.has(clip.name)) continue; const a = this.mixer.clipAction(clip); a.play(); a.weight = clip.name === 'idle' ? 1 : 0; if (isOnce(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } this.actions[clip.name as Clip] = a; }
    this.mixer.setTime(Math.random() * 8);
  }

  /** Shows the broom or phone that goes with what he does, and hides the rest. */
  private hold(kind: keyof typeof TOOLS | undefined): void {
    if (kind && !this.tools[kind]) {
      const tool = new THREE.Mesh(TOOLS[kind], TOOL_LOOK), hand = kind === 'phone' ? this.body?.getObjectByName('Bip01_R_Hand') : undefined; tool.castShadow = kind === 'sweep'; this.tools[kind] = tool;
      if (hand && this.body) { hand.updateWorldMatrix(true, false); const size = hand.getWorldScale(new THREE.Vector3()).x || 1; tool.scale.setScalar(1 / size); tool.position.set(0.1 / size, 0, 0.03 / size); hand.add(tool); } else this.root.add(tool);
    }
    for (const [name, tool] of Object.entries(this.tools)) tool.visible = name === kind;
    const broom = this.tools.sweep; if (broom?.visible) broom.rotation.set(-0.55, 0, Math.sin((PEOPLE_TIME.value + this.root.id) * 2.6) * 0.3);
  }
  /** People far away cast no shadow. */
  set shaded(on: boolean) { if (on === this.casts) return; this.casts = on; this.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.castShadow = on && !o.userData.shadeless; }); }
  private casts = true;
  /** His own hands would disappear inside his clothes when he sits. */
  private broad = false;

  /** Sits on a motorcycle, with a helmet, or in a seat. */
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
  /** Works the muscles of somebody who is falling. */
  brace(dt: number): void { this.limp?.brace(dt); }
  /** Pulls himself together from wherever he lies. */
  rise(at: { x: number; y: number; z: number }): void {
    if (!this.limp || !this.body) return;
    this.root.position.set(at.x, at.y, at.z); this.root.updateMatrixWorld(true); this.limp.apply();
    this.lay = []; this.body.traverse((bone) => { if (bone.name.startsWith('Bip01')) this.lay.push({ bone, q: bone.quaternion.clone(), p: bone.position.clone() }); });
    this.limp.end(); this.limp = undefined; this.body.traverse((o) => { o.frustumCulled = true; }); this.rising = RISE;
  }

  /** His knees take up a landing at this speed. */
  thud(speed: number): void { this.footwork?.thud(speed); }
  /** Asks to be told about every step. Returns false for figures without real feet. */
  onStep(tell: (x: number, z: number, left: boolean) => void): boolean { if (!this.footwork) return false; this.footwork.stepped = tell; return true; }
  /** Picks the clip for this moment and where to join it: the gait whose feet go on from here, or the pose he takes. Returns the seconds the change may take, or 0 without one. */
  /** Standing, or stepping round when he turns on the spot. */
  private turning(): Clip { const spin = this.spin, clip = spin > 0 ? 'turnLeft' : 'turnRight'; return Math.abs(spin) > (this.playing === clip ? 0.12 : SPIN) && this.actions[clip] ? clip : 'idle'; }
  /** How quickly he gains speed and turns, smoothed. */
  private gain = 0; private spin = 0; private pace = 0; private faced?: number;
  private feel(speed: number, dt: number): void {
    if (dt <= 0) return; const at = this.root.rotation.y, turned = this.faced === undefined ? 0 : Math.atan2(Math.sin(at - this.faced), Math.cos(at - this.faced)) / dt; this.faced = at;
    this.gain += ((speed - this.pace) / dt - this.gain) * damp(20, dt); this.pace = speed; this.spin += (clamp(turned, -8, 8) - this.spin) * damp(10, dt);
  }
  private follow(speed: number, dt: number): number {
    const seated = this.pose === 'sit' || this.pose === 'ride', act = this.gesture, rest: Clip = act && this.actions[act] && !seated ? act : (this.pose === 'talk' || this.pose === 'phone') && this.actions[this.pose] ? this.pose : seated && this.actions.sit ? 'sit' : 'idle';
    const ending = isOnce(this.playing) ? this.playing : undefined, over = ending && (this.actions[ending]?.time ?? 0) >= (this.actions[ending]?.getClip().duration ?? 0) - 0.04 ? ending : undefined;
    // The last steps of a stop are walked to their end, unless he has something better to do.
    const still: Clip = rest === 'idle' ? (ending && !over && ending.endsWith('top') ? ending : this.turning()) : rest;
    this.searchIn -= dt; const walking = this.playing === 'walk' || this.playing === 'run' || Boolean(ending); let wanted: Clip = still, from: number | undefined;
    if (speed >= MOVING) {
      if (walking && !over && this.searchIn > 0 && !(this.gain < BRAKING && !ending)) return 0;
      const feet = this.body && footOf(this.body); this.searchIn = SEARCH; wanted = 'walk';
      if (this.body && feet && this.frames.length) {
        const time = this.actions[this.playing]?.time ?? 0, now = this.frames.filter((f) => f.clip === this.playing).reduce<MotionFrame | null>((a, f) => (!a || Math.abs(f.time - time) < Math.abs(a.time - time) ? f : a), null);
        const best = choose(this.frames, { speed, feet: now?.feet ?? readFeet(this.body, feet), pace: now?.pace ?? AT_REST, now: now?.clip, gain: this.gain, over });
        wanted = best.clip; from = best.time;
      }
    }
    else if (still === 'idle' && walking && !ending && this.body) { const feet = footOf(this.body), last = feet && lastStep(this.frames, readFeet(this.body, feet)); if (last) { wanted = 'stop'; from = last.time; } }
    if (wanted === this.playing) return 0;
    const next = this.actions[wanted], old = this.actions[this.playing]; if (!next) return 0;
    if (old) { old.weight = 0; old.enabled = false; }
    next.enabled = true; next.paused = false; next.weight = 1; if (isOnce(wanted) || wanted.startsWith('turn')) next.reset().play(); if (from !== undefined) next.time = from; this.playing = wanted;
    return speed >= MOVING || walking ? STEP_BLEND : POSE_BLEND;
  }

  /** `rising` is his vertical speed while he is in the air. */
  animate(speed: number, dt: number, rising?: number) {
    const airborne = rising !== undefined;
    if (this.limp) { this.limp.apply(); return; }
    if (this.simple) { this.simple.animate(speed, dt, airborne); return; }
    if (this.hair) this.hair.visible = (VIEW.hair || this.look.face === 'courier') && !this.helmet?.visible; // without strands Abboud's smooth crown looks like a cap
    this.keeper?.restore(); // While the game waits, the same person may be asked to walk and to talk in one frame: only the one with time decides. The first pose has nothing to blend from.
    this.feel(speed, dt); const next = dt > 0 || !this.shown ? this.follow(speed, dt) : 0, change = this.shown ? next : 0; this.shown = true; const { walk, run } = this.actions, rate = airborne ? 0.15 : 1;
    if (walk) walk.timeScale = (Math.max(0.3, speed) / WALK_SPEED) * rate;
    if (run) run.timeScale = (Math.max(0.3, speed) / RUN_SPEED) * rate;
    const once = isOnce(this.playing) ? this.playing : undefined, action = this.actions[this.playing];
    if (once && action) action.timeScale = clamp(speed / Math.max(0.35, paceAt(once, action.time)), speed < 0.5 ? 1.25 : 0.7, 2.4) * rate; else if (action && this.playing.startsWith('turn')) action.timeScale = clamp(Math.abs(this.spin) / TURN_PACE, 0.5, 2.6);
    this.mixer?.update(dt); this.keeper?.settle(dt, change); this.overlay(speed, dt, rising);
  }
  /** Leaping, leaning on a wall, losing his balance, and looking at somebody. */
  private react(dt: number, rising?: number): void {
    const body = this.body!, at = this.root.position; this.aloft += ((rising !== undefined ? 1 : 0) - this.aloft) * damp(16, dt); this.braced += ((this.bracing ? 1 : 0) - this.braced) * damp(9, dt);
    if (this.aloft > 0.02) poseAir(this.root, body, rising ?? -4, this.aloft);
    if (this.braced > 0.02) poseBrace(this.root, body, this.braced);
    const reel = Math.min(0.85, (Math.abs(this.balance.forward) + Math.abs(this.balance.aside)) * 4); if (reel > 0.05) poseReel(this.root, body, reel);
    const [turn, nod] = this.gaze && rising === undefined ? glance(this.root.rotation.y, this.gaze.x - at.x, this.gaze.y - at.y - EYES_UP, this.gaze.z - at.z) : [0, 0];
    this.turned += (turn - this.turned) * damp(LOOKING, dt); this.nodded += (nod - this.nodded) * damp(LOOKING, dt);
    if (!this.fighting && !this.pleading && this.acting !== 'scratch') turnHead(this.root, body, this.turned, this.nodded);
  }
  /** Everything laid over the captured clip: leaning, shoes on the ground, and what the arms are doing. */
  private overlay(speed: number, dt: number, rising?: number): void {
    if (!this.body) return; const airborne = rising !== undefined; this.balance.update(dt);
    const seated = this.pose === 'sit' || this.pose === 'ride', near = this.footing && !seated; if (near) this.lean.update(this.root.rotation.y, speed, dt);
    this.body.rotation.x = (airborne ? 0.08 : near ? this.lean.forward : 0) + this.balance.forward; this.body.rotation.z = (near && !airborne ? this.lean.aside : 0) - this.balance.aside;
    // The legs are remembered before they are bent to the ground, or the next change of clip would bend them twice.
    const bent = Boolean(near && !airborne); if (bent && this.footing) { this.keeper?.keep('legs'); this.footwork?.update(this.footing, dt); } else this.footwork?.release();
    if (!seated) this.react(dt, rising);
    if (this.pose === 'ride') poseRider(this.root, this.body);
    if (this.rising > 0) { this.rising -= dt; const k = THREE.MathUtils.smoothstep(this.rising / RISE, 0, 1); for (const { bone, q, p } of this.lay) { bone.quaternion.slerp(q, k); if (bone.name === 'Bip01_Pelvis') bone.position.lerp(p, k); } if (this.rising <= 0) this.lay = []; }
    this.hold(speed < 0.3 ? (this.chore === 'traffic' ? undefined : this.chore) ?? (this.pose === 'phone' ? 'phone' : undefined) : undefined); if (this.chore && speed < 0.3) poseChore(this.root, this.body, this.chore, PEOPLE_TIME.value + this.root.id);
    if (this.broad && this.pose === 'sit') poseBroadSeat(this.root, this.body);
    if (this.acting === 'scratch') poseScratch(this.root, this.body, PEOPLE_TIME.value);
    if (this.carrying) poseCarry(this.root, this.body);
    if (this.pleading) posePlea(this.root, this.body, this.pleading);
    if (this.fighting) this.body.rotation.x = poseFighter(this.root, this.body, this.fighting);
    this.keeper?.keep(bent ? 'rest' : 'all');
  }
}
