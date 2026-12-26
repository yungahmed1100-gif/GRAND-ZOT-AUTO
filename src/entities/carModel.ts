import * as THREE from 'three';
import { coneMaterial, coneShape } from '../world/cones';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { models } from '../core/assets';
import { canvasTexture } from '../world/textures';
import { addDrops } from '../world/wet';
import { isBike, isTruck, type VehicleKind } from './vehicleKinds';
import { SimpleCar, contactShadow, plateTexture } from './simpleCar';

export type { VehicleKind };
export interface CarStyle { color: string; plate?: string; police?: boolean; rims?: string; kind?: VehicleKind; /** Seen from up close: full wheels, and glass that shows the driver. */ close?: boolean }
export interface CarUpdate { speed: number; steer: number; dt: number; braking?: boolean; night: number; roll?: number; pitch?: number; /** Metres the body sits above its rest on the springs. */ heave?: number; /** The same for each wheel: front left, front right, rear left, rear right. */ wheels?: readonly number[]; siren?: boolean; time?: number; lightsOn?: boolean; /** Strength of the light on the road, when it differs from the lamps. */ beams?: number }
export interface Vehicle {
  readonly root: THREE.Group;
  setRims(color: string): void;
  setPaint(color: string): void;
  /** Where a visible driver is attached. */
  seat(): THREE.Object3D;
  /** Whether anybody on the seat can be seen. */
  readonly showsDriver?: boolean;
  update(o: CarUpdate): void;
  /** Pushes the bodywork in around a point in the car's own frame. */
  dent?(x: number, y: number, z: number, depth: number): void;
  /** Lets a panel go after a hard hit and returns it, or null when it is already gone. */
  shed?(panel: Panel): THREE.Mesh | null;
  repair?(): void;
  setDirt?(amount: number): void;
  /** Leaves out plates, door signs and wheel trim, which nobody can make out from far away. */
  simplify?(far: boolean): void;
  /** The two headlight beams of the player's car, which move to whatever he drives. */
  readonly lights?: THREE.Group;
}
export type Panel = 'front' | 'rear' | 'bonnet';
const DENTS = 6, HEAD_CONE = coneShape(0.09, 1.5, 9).rotateX(-Math.PI / 2 + 0.06);

/** Wheel positions and plate mounts, matching tools/assets/build-cars.py. */
const LAYOUT: Record<VehicleKind, { axles: readonly number[]; radius: number; track: number; front?: readonly [y: number, z: number]; rear: readonly [y: number, z: number]; length: number; /** Height of the roof, and of the lower edge of the band on police doors. */ roof?: number; band?: number; /** Driver's hips: across, up, along. */ seat?: readonly [number, number, number] }> = {
  saloon: { axles: [1.36, -1.34], radius: 0.33, track: 0.79, front: [0.44, 2.388], rear: [0.78, -2.433], length: 5.36, roof: 1.482, band: 0.6 },
  echo: { axles: [1.22, -1.15], radius: 0.29, track: 0.71, front: [0.45, 2.11], rear: [0.8, -2.093], length: 4.76, seat: [0.34, 0, 0.06] },
  suv: { axles: [1.45, -1.4], radius: 0.39, track: 0.81, front: [0.6, 2.436], rear: [0.86, -2.463], length: 5.5, roof: 1.887, band: 0.76, seat: [0.4, 0.26, 0.1] },
  pickup: { axles: [1.55, -1.5], radius: 0.39, track: 0.81, front: [0.6, 2.484], rear: [0.82, -2.613], length: 5.8, seat: [0.38, 0.22, 0.22] },
  van: { axles: [1.5, -1.45], radius: 0.34, track: 0.82, front: [0.46, 2.532], rear: [0.8, -2.613], length: 5.8, seat: [0.42, 0.3, 0.92] },
  patrol: { axles: [1.45, -1.4], radius: 0.39, track: 0.81, front: [0.6, 2.436], rear: [0.56, -2.46], length: 5.5, roof: 1.89, seat: [0.4, 0.26, 0.1] },
  royal: { axles: [1.42, -1.44], radius: 0.345, track: 0.8, front: [0.42, 2.468], rear: [0.8, -2.533], length: 5.5 },
  muscle: { axles: [1.55, -1.42], radius: 0.36, track: 0.82, front: [0.36, 2.52], rear: [0.6, -2.52], length: 5.6, seat: [0.38, -0.07, -0.02] },
  fastback: { axles: [1.46, -1.3], radius: 0.35, track: 0.82, front: [0.38, 2.42], rear: [0.6, -2.4], length: 5.4, seat: [0.38, -0.1, -0.02] },
  bike: { axles: [0.68, -0.62], radius: 0.3, track: 0, rear: [0.62, -0.998], length: 2, seat: [0, 0.34, -0.2] },
  sportbike: { axles: [0.74, -0.7], radius: 0.31, track: 0, rear: [0.78, -0.998], length: 2, seat: [0, 0.38, -0.28] },
  tanker: { axles: [3.15, -2, -3.15], radius: 0.5, track: 1.04, front: [0.5, 4.3], rear: [0.88, -4.36], length: 9.4, seat: [0.6, 1.08, 2.85] },
  tipper: { axles: [3.15, -2, -3.15], radius: 0.5, track: 1.04, front: [0.5, 4.3], rear: [0.88, -4.36], length: 9.4, seat: [0.6, 1.08, 2.85] },
};
type Layer = 'paint' | 'glass' | 'lens' | 'head' | 'tail' | 'rim' | 'matte' | 'shiny';
const LAYER_OF: Record<string, Layer> = { paint: 'paint', glass: 'glass', lens: 'lens', drl: 'head', tailbar: 'tail', rim: 'rim', chrome: 'shiny', disc: 'shiny', lamp: 'shiny', tail: 'shiny' };
type Parts = Partial<Record<Layer, THREE.BufferGeometry>>;

const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), shiny = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.75, clearcoat: 1, clearcoatRoughness: 0.03 });
const glassFor = (opacity: number) => new THREE.MeshPhysicalMaterial({ color: '#0b1013', roughness: 0.03, metalness: 0, transparent: true, opacity, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3, side: THREE.DoubleSide, depthWrite: false });
const clearGlass = glassFor(0.34), tintedGlass = glassFor(0.78);
/** The clear cover over a headlight: nearly all shine. */
const cover = new THREE.MeshPhysicalMaterial({ color: '#dfe8ee', roughness: 0.04, transparent: true, opacity: 0.16, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.2, depthWrite: false });
/** Everything but paint and lamps, on cars too far away to tell chrome from plastic. */
const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.2 });

const shared = new Map<string, Parts>();
/** Folds a model's many materials into a few layers, so each vehicle costs a handful of draw calls. */
function partsOf(names: readonly string[]): Parts | null {
  const key = names.join(), known = shared.get(key);
  if (known) return known;
  const scene = models.cars?.scene;
  if (!scene) return null;
  const groups = new Map<Layer, THREE.BufferGeometry[]>();
  for (const name of names) scene.getObjectByName(name)?.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const material = o.material as THREE.MeshStandardMaterial, layer = LAYER_OF[material.name] ?? 'matte', g = (o.geometry as THREE.BufferGeometry).clone(), n = g.getAttribute('position').count, { r, g: green, b } = material.color;
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [r, green, b]).flat(), 3));
    groups.set(layer, [...(groups.get(layer) ?? []), g]);
  });
  if (!groups.size) return null;
  const parts = Object.fromEntries([...groups].map(([layer, list]) => [layer, mergeGeometries(list)])) as Parts;
  shared.set(key, parts);
  return parts;
}

const BEAM = new THREE.MeshStandardMaterial({ color: '#6d7072', metalness: 0.7, roughness: 0.5 }), PIT = new THREE.MeshStandardMaterial({ color: '#0d0e0f', roughness: 0.9 }), COVER = new THREE.MeshStandardMaterial({ color: '#7d1a17', roughness: 0.5 });
/** The part of the bodywork the shader hides for a lost panel, as a shape of its own. */
function cutPanel(source: THREE.BufferGeometry, panel: Panel, cut: THREE.Vector3): THREE.BufferGeometry | null {
  const flatOne = source.index ? source.toNonIndexed() : source, p = flatOne.getAttribute('position'), n = flatOne.getAttribute('normal'), pos: number[] = [], nor: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    const mid = (get: (k: number) => number) => (get(i) + get(i + 1) + get(i + 2)) / 3, x = mid((k) => p.getX(k)), y = mid((k) => p.getY(k)), z = mid((k) => p.getZ(k));
    const taken = panel === 'bonnet' ? z > cut.z && z < cut.x + 0.1 && Math.abs(x) < 0.74 && y > 0.55 && mid((k) => n.getY(k)) > 0.55 : y < cut.y && (panel === 'front' ? z > cut.x : z < -cut.x);
    if (taken) for (let k = i; k < i + 3; k++) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); nor.push(n.getX(k), n.getY(k), n.getZ(k)); }
  }
  return pos.length ? new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)) : null;
}
const doorSign = () => canvasTexture(256, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = '700 72px "IBM Plex Sans Arabic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('شرطة', w / 2, h / 2); }, false);

class CarModel implements Vehicle {
  readonly root = new THREE.Group();
  private readonly shell = new THREE.Group();
  private readonly cabin = new THREE.Group();
  private readonly wheels: { steer: THREE.Group; spin: THREE.Group; front: boolean }[] = [];
  private readonly paint: THREE.MeshPhysicalMaterial;
  private readonly rim: THREE.MeshStandardMaterial;
  private readonly tail = new THREE.MeshStandardMaterial({ color: '#8a0f14', emissive: '#ff1510', emissiveIntensity: 0.4, roughness: 0.2 });
  private readonly head = new THREE.MeshStandardMaterial({ color: '#e8eef2', emissive: '#fff3dc', emissiveIntensity: 0.3, roughness: 0.12 });
  private readonly beacons: THREE.MeshStandardMaterial[] = [];
  private readonly beams: THREE.SpotLight[] = [];
  /** Headlight seen in the air. */
  private readonly cones: THREE.Mesh[] = [];
  readonly lights = new THREE.Group();
  private readonly wear = { uDents: { value: Array.from({ length: DENTS }, () => new THREE.Vector4(0, 0, 1, 0)) }, uDirt: { value: 0 } };
  private readonly lost = { uLost: { value: new THREE.Vector3() }, uCut: { value: new THREE.Vector3() } };
  private readonly innards = new THREE.Group();
  private nextDent = 0;
  private readonly fine: THREE.Object3D[] = [];
  private far = false;
  /** The full model with its turning wheels, and the simple one that stands in for it far away. */
  private readonly near: THREE.Object3D[] = [];
  private readonly whole = new THREE.Group();
  private readonly radius: number;
  readonly showsDriver: boolean;

  constructor(style: CarStyle, body: Parts, wheel: Parts, own: boolean) {
    const kind = style.kind ?? 'saloon', layout = LAYOUT[kind];
    this.radius = layout.radius; this.showsDriver = own || style.close || isBike(kind);
    this.paint = new THREE.MeshPhysicalMaterial({ color: style.color, metalness: 0.25, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.05 });
    const half = layout.length / 2 - 0.3; this.lost.uCut.value.set(half - 0.42, 0.53, layout.axles[0] - 0.28); this.shapeBody(style.police && layout.track ? layout.band ?? 0.6 : null);
    this.rim = new THREE.MeshStandardMaterial({ color: style.rims ?? '#c3c6ca', metalness: 0.9, roughness: 0.27 });
    const materials: Record<Layer, THREE.Material> = { paint: this.paint, glass: own || style.close ? clearGlass : tintedGlass, head: this.head, tail: this.tail, rim: this.rim, lens: cover, matte, shiny };
    const dress = (parts: Parts, to: THREE.Object3D) => { for (const [layer, g] of Object.entries(parts) as [Layer, THREE.BufferGeometry][]) { const m = new THREE.Mesh(g, materials[layer]); m.castShadow = layer === 'paint' || layer === 'matte' || layer === 'glass'; m.receiveShadow = layer !== 'glass'; to.add(m); } };
    dress(body, this.shell); this.root.add(this.shell); this.near.push(...this.shell.children);
    const distant = distantCar(kind); if (distant) { for (const [part, m] of [['paint', this.paint], ['rest', plain], ['head', this.head], ['tail', this.tail]] as const) { const g = distant[part]; if (!g) continue; const o = new THREE.Mesh(g, m); o.castShadow = part === 'paint' || part === 'rest'; o.receiveShadow = true; this.whole.add(o); } this.whole.visible = false; this.shell.add(this.whole); }
    const plate = new THREE.MeshStandardMaterial({ map: plateTexture(style.plate), roughness: 0.5 }), sheet = isBike(kind) ? new THREE.PlaneGeometry(0.2, 0.13) : new THREE.PlaneGeometry(0.5, 0.115), sides = layout.track ? [1, -1] : [1];
    for (const [at, turn] of [[layout.front, 0], [layout.rear, Math.PI]] as const) { if (!at) continue; const [y, z] = at, m = new THREE.Mesh(sheet, plate); m.position.set(0, y, z); m.rotation.y = turn; this.shell.add(m); }
    layout.axles.forEach((z, i) => { for (const side of sides) {
      const steer = new THREE.Group(), spin = new THREE.Group(), mount = new THREE.Group();
      steer.position.set(side * layout.track, layout.radius, z); mount.rotation.y = side > 0 ? 0 : Math.PI;
      dress(wheel, mount); spin.add(mount); steer.add(spin); (layout.track ? this.root : this.shell).add(steer); // a motorcycle leans with its wheels
      this.wheels.push({ steer, spin, front: i === 0 }); this.near.push(steer);
    } });
    if (style.police) { if (layout.track) this.addPoliceKit(layout); else this.addBikeKit(); }
    this.root.traverse((o) => { if (o instanceof THREE.Mesh && (o.material === plate || o.material === this.rim || o.geometry instanceof THREE.PlaneGeometry)) this.fine.push(o); });
    if (own) for (const s of [-1, 1]) {
      const beam = new THREE.SpotLight('#fff0cf', 0, 75, 0.5, 0.6, 1.2);
      beam.position.set(s * 0.6, 0.7, 2.35); beam.target.position.set(s * 1.2, -0.4, 16);
      this.lights.add(beam, beam.target); this.beams.push(beam);
    }
    if (own) this.root.add(this.lights);
    if (layout.front && kind !== 'tanker' && kind !== 'tipper') for (const s of [-1, 1]) { const cone = new THREE.Mesh(HEAD_CONE, coneMaterial('#ffefcf', 0.05)); cone.position.set(s * layout.track * 0.78, layout.front[0] + 0.14, layout.front[1] - 0.1); cone.renderOrder = 50; cone.visible = false; this.shell.add(cone); this.cones.push(cone); }
    // Left-hand drive: with the nose along +z, the driver's side is +x.
    this.cabin.position.set(...(layout.seat ?? [0.37, -0.02, 0.1])); this.cabin.scale.setScalar(isBike(kind) || isTruck(kind) ? 1 : 0.92); this.cabin.rotation.x = kind === 'sportbike' ? 0.34 : kind === 'bike' ? 0.14 : -0.08; this.shell.add(this.cabin); this.root.add(this.shell);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(isBike(kind) ? 1.1 : isTruck(kind) ? 3.5 : 2.6, layout.length + 0.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: contactShadow(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -30 }));
    shade.position.y = 0.03; this.root.add(shade); this.fine.push(shade);
  }

  /** Dents, dust and, on police cars, a blue band along the doors: all done in the shader so they follow the bodywork. */
  private shapeBody(police: number | null) {
    this.lost.uCut.value.y = police && police > 0.7 ? 0.66 : 0.55;
    this.paint.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.wear, this.lost);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vBody; varying float vFlat; uniform vec4 uDents[${DENTS}]; uniform vec3 uCut;`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          float crush = 0.0; for (int i = 0; i < ${DENTS}; i++) { vec3 d = position - uDents[i].xyz; crush += uDents[i].w * exp(-dot(d, d) * 4.0); }
          objectNormal = normalize(objectNormal + vec3(sin(position.y * 31.0 + position.z * 17.0), sin(position.x * 23.0), cos(position.x * 27.0 + position.y * 19.0)) * min(crush, 0.3) * 2.2);`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vBody = position; vFlat = normal.y; for (int i = 0; i < ${DENTS}; i++) { vec3 d = position - uDents[i].xyz; float k = uDents[i].w * exp(-dot(d, d) * 4.0); transformed.xz -= normalize(uDents[i].xz * vec2(1.0, 0.45)) * k * mix(0.28, 1.0, smoothstep(uCut.x - 0.95, uCut.x - 0.2, abs(position.z))) * (1.0 + 0.3 * sin(position.x * 19.0 + position.y * 23.0)); }`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBody; varying float vFlat; uniform float uDirt; uniform vec3 uLost, uCut;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif ( ( uLost.x > 0.5 && vBody.z > uCut.x && vBody.y < uCut.y ) || ( uLost.y > 0.5 && vBody.z < - uCut.x && vBody.y < uCut.y ) || ( uLost.z > 0.5 && vBody.z > uCut.z && vBody.z < uCut.x + 0.1 && vFlat > 0.55 && abs( vBody.x ) < 0.74 && vBody.y > 0.55 ) ) discard;')
        .replace('#include <color_fragment>', '#include <color_fragment>'+(police !== null ? `
          float bh = vBody.y - ${police.toFixed(3)}, doors = step( 0.7, abs( vBody.x ) ), slant = vBody.z + bh * 0.9, edge = 0.004;
          float blue = smoothstep( -edge, edge, bh ) * ( 1.0 - smoothstep( 0.2 - edge, 0.2 + edge, bh ) ) * doors * step( slant, 1.02 ), chips = smoothstep( -edge, edge, bh ) * ( 1.0 - smoothstep( 0.2 - edge, 0.2 + edge, bh ) ) * doors * step( 1.06, slant ) * step( slant, 1.34 ) * step( 0.5, fract( ( slant - 1.06 ) * 7.2 + 0.5 ) );
          float red = smoothstep( -0.05 - edge, -0.05 + edge, bh ) * ( 1.0 - smoothstep( -0.022 - edge, -0.022 + edge, bh ) ) * doors;
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.012, 0.07, 0.3 ), max( blue, chips ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.55, 0.02, 0.02 ), red );` :'')+'\nfloat grime = uDirt * (0.25 + 0.75 * smoothstep(1.25, 0.25, vBody.y)) * (0.75 + 0.25 * sin(vBody.z * 9.0 + sin(vBody.y * 14.0) * 2.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.31, 0.2), grime);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, grime);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1.0 - grime;');
      addDrops(shader);
    };
    this.paint.customProgramCacheKey = () => (police !== null ? `body-police-${police}` : 'body');
  }
  private addPoliceKit(layout: (typeof LAYOUT)[VehicleKind]) {
    const roof = layout.roof ?? 1.48, band = layout.band ?? 0.6, tall = roof > 1.7, back = layout.rear[1] - 0.004, sign = (tint: string) => new THREE.MeshStandardMaterial({ map: doorSign(), color: tint, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }), white = sign('#ffffff'), navy = sign('#0f2f7a');
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.195), white); m.position.set(s * (tall ? 0.972 : 0.914), band + 0.1, 0.22); m.rotation.y = (s * Math.PI) / 2; this.shell.add(m); }
    const boot = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.172), navy); boot.position.set(0.02 - (tall ? 0.34 : 0.32), tall ? 1.1 : 0.63, back); boot.rotation.y = Math.PI; this.shell.add(boot);
    const lid = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.3).rotateX(-Math.PI / 2), navy); lid.position.set(0, tall ? 1.225 : 0.965, tall ? 1.55 : 1.5); lid.rotation.x = tall ? 0.05 : 0.14; this.shell.add(lid);
    // Light bar: a dark foot, lamps at both ends and a white middle.
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.045, 0.26), new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.5 })); bar.position.set(0, roof + 0.035, -0.3); this.shell.add(bar);
    const middle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.2), new THREE.MeshStandardMaterial({ color: '#dfe3e6', roughness: 0.2 })); middle.position.set(0, roof + 0.09, -0.3); this.shell.add(middle);
    for (const [s, c] of [[-1, '#ff2020'], [1, '#2a62ff']] as const) { const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0, roughness: 0.15 }); this.beacons.push(m); const lens = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.34, 4, 12).rotateZ(Math.PI / 2), m); lens.scale.z = 1.5; lens.position.set(s * 0.33, roof + 0.095, -0.3); this.shell.add(lens); }
  }

  /** Boxes behind the seat, and a lamp on either side of the rider. */
  private addBikeKit(): void {
    const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; this.shell.add(o); return o; };
    const white = new THREE.MeshPhysicalMaterial({ color: '#f1f2f3', roughness: 0.35, clearcoat: 1 }), navy = new THREE.MeshStandardMaterial({ color: '#0f2f7a', roughness: 0.4 }), dark = new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.5 }), word = new THREE.MeshStandardMaterial({ map: doorSign(), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 });
    put(new THREE.BoxGeometry(0.34, 0.2, 0.26), white, 0, 0.98, -0.88); const back = put(new THREE.PlaneGeometry(0.3, 0.112), new THREE.MeshStandardMaterial({ map: doorSign(), color: '#0f2f7a', transparent: true }), 0, 0.98, -1.012); back.rotation.y = Math.PI; back.castShadow = false;
    for (const [s, c] of [[-1, '#ff2020'], [1, '#2a62ff']] as const) {
      put(new THREE.BoxGeometry(0.13, 0.27, 0.4), white, s * 0.25, 0.62, -0.72); put(new THREE.BoxGeometry(0.134, 0.09, 0.404), navy, s * 0.25, 0.62, -0.72); const sign = put(new THREE.PlaneGeometry(0.24, 0.088), word, s * 0.319, 0.62, -0.72); sign.rotation.y = (s * Math.PI) / 2; sign.castShadow = false;
      const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0, roughness: 0.15 }); this.beacons.push(m); put(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6), dark, s * 0.13, 1.2, -0.95); put(new THREE.CapsuleGeometry(0.032, 0.03, 4, 10), m, s * 0.13, 1.35, -0.95);
    }
  }

  simplify(far: boolean) { if (far === this.far) return; this.far = far; for (const o of this.fine) o.visible = !far; if (this.whole.children.length) { for (const o of this.near) o.visible = !far; this.whole.visible = far; } }
  dent(x: number, y: number, z: number, depth: number) { this.wear.uDents.value[this.nextDent++ % DENTS].set(x, y, z, depth); }
  shed(panel: Panel): THREE.Mesh | null {
    const lost = this.lost.uLost.value, axis = panel === 'front' ? 'x' : panel === 'rear' ? 'y' : 'z', paint = this.shell.children.find((o): o is THREE.Mesh => o instanceof THREE.Mesh && o.material === this.paint); if (lost[axis] || !paint) return null;
    const geometry = cutPanel(paint.geometry, panel, this.lost.uCut.value); if (!geometry) return null;
    lost[axis] = 1; this.showInnards(panel);
    const color = this.paint.color, piece = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({ color, metalness: 0.25, roughness: 0.42, clearcoat: 0.8, side: THREE.DoubleSide }));
    this.root.updateWorldMatrix(true, true); geometry.computeBoundingBox(); const middle = geometry.boundingBox!.getCenter(new THREE.Vector3()); geometry.translate(-middle.x, -middle.y, -middle.z);
    this.shell.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale); piece.position.copy(this.shell.localToWorld(middle)); return piece;
  }
  /** What a missing panel shows: a steel beam behind a bumper, an engine under the bonnet. */
  private showInnards(panel: Panel) {
    const cut = this.lost.uCut.value, box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; this.innards.add(o); };
    if (!this.innards.parent) this.shell.add(this.innards);
    if (panel !== 'bonnet') { const s = panel === 'front' ? 1 : -1; box(1.45, 0.13, 0.08, 0, 0.42, s * (cut.x + 0.12), BEAM); box(1.5, 0.4, 0.05, 0, 0.36, s * (cut.x - 0.02), PIT); return; }
    const z = (cut.x + cut.z) / 2, l = cut.x - cut.z; box(1.46, 0.04, l, 0, 0.5, z, PIT); box(0.52, 0.24, 0.56, 0, 0.62, z, BEAM); box(0.3, 0.16, 0.24, 0.5, 0.6, z + 0.2, PIT); box(0.62, 0.05, 0.3, 0, 0.76, z, COVER);
  }
  repair() { this.lost.uLost.value.set(0, 0, 0); this.innards.clear(); for (const d of this.wear.uDents.value) d.w = 0; this.wear.uDirt.value = 0; }
  setDirt(amount: number) { this.wear.uDirt.value = amount; }
  seat() { return this.cabin; }
  setRims(color: string) { this.rim.color.set(color); }
  setPaint(color: string) { this.paint.color.set(color); }

  update(o: CarUpdate) {
    this.wheels.forEach((w, i) => { w.spin.rotation.x += (o.speed * o.dt) / this.radius; if (w.front) w.steer.rotation.y = o.steer; if (o.wheels && this.wheels.length > 2) w.steer.position.y = this.radius + o.wheels[Math.min(i, 2 + (i % 2))]; });
    this.shell.rotation.z = o.roll ?? 0; this.shell.rotation.x = o.pitch ?? 0; this.shell.position.y = o.heave ?? 0;
    this.tail.emissiveIntensity = o.braking ? 5 : 0.35 + o.night * 1.6;
    const lit = o.lightsOn === false ? 0 : o.night;
    this.head.emissiveIntensity = 0.3 + lit * 6; for (const c of this.cones) c.visible = lit > 0.3 && !this.far;
    for (const b of this.beams) b.intensity = (o.beams ?? lit) * 70; // never toggle visibility: a changed light count recompiles every shader
    this.beacons.forEach((b, i) => { b.emissiveIntensity = o.siren && Math.sin((o.time ?? 0) * 14) > 0 === (i === 0) ? 9 : 0.1; });
  }
}

/** Colours a parked car's lights, glass and rims get, because it is drawn with a single material. */
const STILL: Partial<Record<Layer, string>> = { glass: '#10161a', head: '#c9d0d4', tail: '#6d0d11', rim: '#8d9194' };
const flat = (parts: Parts, apart: readonly Layer[] = ['paint']): THREE.BufferGeometry[] => (Object.entries(parts) as [Layer, THREE.BufferGeometry][]).filter(([layer]) => layer !== 'lens' && !apart.includes(layer)).map(([layer, source]) => {
  const g = source.clone(), tone = STILL[layer];
  if (tone) { const c = new THREE.Color(tone), colors = g.getAttribute('color'); for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b); }
  return g;
});
const bodyOf = (kind: VehicleKind, lite: boolean) => (lite ? partsOf([`${kind}-body-lite`, `${kind}-fittings-lite`]) : null) ?? partsOf([`${kind}-body`, `${kind}-fittings`]);
/** The wheels of a car as they stand, already in their places. */
const standingWheels = (kind: VehicleKind): THREE.BufferGeometry[] => {
  const wheel = partsOf([`${kind}-wheel-lite`]), layout = LAYOUT[kind]; if (!wheel) return [];
  return layout.axles.flatMap((z) => (layout.track ? [1, -1] : [1]).flatMap((side) => flat(wheel).map((g) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(side > 0 ? 0 : Math.PI).setPosition(side * layout.track, layout.radius, z)))));
};
interface Distant { paint: THREE.BufferGeometry; rest: THREE.BufferGeometry; head?: THREE.BufferGeometry; tail?: THREE.BufferGeometry }
const distantCars = new Map<VehicleKind, Distant>();
/** A car as it looks from far away: four shapes instead of thirty. */
function distantCar(kind: VehicleKind): Distant | null {
  const known = distantCars.get(kind), body = known ? null : bodyOf(kind, true); if (known || !body?.paint) return known ?? null;
  const made: Distant = { paint: body.paint, rest: mergeGeometries([...flat(body, ['paint', 'head', 'tail']), ...standingWheels(kind)]), head: body.head, tail: body.tail }; distantCars.set(kind, made); return made;
}
const farWheels = new Map<VehicleKind, Parts>();
/** The light wheel as one shape: sixteen cars in traffic have a lot of wheels. */
function farWheel(kind: VehicleKind): Parts | null {
  const known = farWheels.get(kind), parts = known ? null : partsOf([`${kind}-wheel-lite`]); if (known || !parts) return known ?? null;
  const one: Parts = { matte: mergeGeometries(flat(parts)) }; farWheels.set(kind, one); return one;
}
/** A driverless car as two shapes, its paint and everything else, so whole streets of them can be drawn as copies. */
export function parkedCar(kind: VehicleKind, lite = false): { paint: THREE.BufferGeometry; rest: THREE.BufferGeometry } | null {
  const body = bodyOf(kind, lite); if (!body?.paint) return null;
  const paint = body.paint.clone(); paint.deleteAttribute('color');
  return { paint, rest: mergeGeometries([...flat(body), ...standingWheels(kind)]) };
}

/** `own` marks the player's car: real headlight beams, and clear glass that shows the driver. */
export function createVehicle(style: CarStyle, own = false): Vehicle {
  const kind = style.kind ?? 'saloon', body = partsOf([`${kind}-body`, `${kind}-fittings`]), wheel = own || style.close ? partsOf([`${kind}-wheel`]) : farWheel(kind);
  return body?.paint && wheel ? new CarModel(style, body, wheel, own) : new SimpleCar(style, own);
}
