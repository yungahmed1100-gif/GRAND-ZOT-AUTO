import * as THREE from 'three';
import { createRng } from '../core/math';
import { WETNESS } from '../world/wet';
import { WIND, WIND_GLSL } from '../world/wind';

/** Loose hair over the scanned one: thin tapered ribbons that grow wherever the scan is dark, and bend in the same wind as everything else. */
const STRANDS = 4200, SHORTEST = 0.014, LONGEST = 0.032, WIDTH = 0.0015, DARK = 0.17, TRIES = 14, TEXTURE = 256, NECK = 0.185, RINGS = [0, 0.5, 1] as const;

/** How bright the scan is at a point of its texture, or null when the picture cannot be read. */
function brightness(map: THREE.Texture | null): ((u: number, v: number) => number) | null {
  const image = map?.image as CanvasImageSource | undefined, context = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); if (!map || !image || !context) return null;
  try {
    context.canvas.width = context.canvas.height = TEXTURE; context.drawImage(image, 0, 0, TEXTURE, TEXTURE); const { data } = context.getImageData(0, 0, TEXTURE, TEXTURE), wrap = (t: number) => Math.floor((t - Math.floor(t)) * TEXTURE) % TEXTURE;
    return (u, v) => { const i = (wrap(map.flipY ? 1 - v : v) * TEXTURE + wrap(u)) * 4; return (data[i] * 0.3 + data[i + 1] * 0.6 + data[i + 2] * 0.1) / 255; };
  } catch (e) { console.warn('Hair left out: the texture of the head cannot be read', e); return null; } // compressed textures cannot be drawn
}

interface Root { p: THREE.Vector3; n: THREE.Vector3 }
/** Places spread evenly over the dark parts of the head. */
function rootsOn(geometry: THREE.BufferGeometry, bright: (u: number, v: number) => number): Root[] {
  const pos = geometry.getAttribute('position'), normal = geometry.getAttribute('normal'), uv = geometry.getAttribute('uv'), index = geometry.index, count = (index?.count ?? pos.count) / 3, rnd = createRng(41), corner = (t: number, k: number) => index?.getX(t * 3 + k) ?? t * 3 + k;
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()), areas: number[] = []; let sum = 0;
  for (let t = 0; t < count; t++) { a.fromBufferAttribute(pos, corner(t, 0)); b.fromBufferAttribute(pos, corner(t, 1)); c.fromBufferAttribute(pos, corner(t, 2)); sum += b.sub(a).cross(c.sub(a)).length(); areas.push(sum); }
  const find = (goal: number) => { let low = 0, high = count - 1; while (low < high) { const m = (low + high) >> 1; if (areas[m] < goal) low = m + 1; else high = m; } return low; }, roots: Root[] = []; geometry.computeBoundingBox(); const top = geometry.boundingBox!.max.y; // below the neck, dark means a shadow in the collar
  for (let i = 0; i < STRANDS * TRIES && roots.length < STRANDS; i++) {
    const t = find(rnd() * sum); if (pos.getY(corner(t, 0)) < top - NECK) continue; const s = Math.sqrt(rnd()), r = rnd(), w = [1 - s, s * (1 - r), s * r], mix = (q: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, axis: 'getX' | 'getY' | 'getZ') => w.reduce((v, k, j) => v + q[axis](corner(t, j)) * k, 0);
    if (bright(mix(uv, 'getX'), mix(uv, 'getY')) > DARK) continue;
    roots.push({ p: new THREE.Vector3(mix(pos, 'getX'), mix(pos, 'getY'), mix(pos, 'getZ')), n: new THREE.Vector3(mix(normal, 'getX'), mix(normal, 'getY'), mix(normal, 'getZ')).normalize() });
  }
  return roots;
}
/** Ribbons combed from the crown forwards and to the sides. */
function ribbons(roots: readonly Root[]): THREE.BufferGeometry {
  const rnd = createRng(9), pos: number[] = [], normals: number[] = [], strand: number[] = [], colors: number[] = [], index: number[] = [], flow = new THREE.Vector3(), side = new THREE.Vector3(), at = new THREE.Vector3(), lay = new THREE.Vector3();
  const box = new THREE.Box3().setFromPoints(roots.map((r) => r.p)), top = box.max.y, middle = box.getCenter(new THREE.Vector3());
  for (const { p, n } of roots) {
    const length = SHORTEST + (LONGEST - SHORTEST) * rnd() * THREE.MathUtils.smoothstep(p.y, top - 0.14, top - 0.01), phase = rnd() * 6.28, shade = 0.6 + rnd() * 0.5, base = pos.length / 3;
    flow.set(p.x - middle.x, -0.03, p.z - middle.z + 0.05).addScaledVector(n, -flow.dot(n)).normalize(); flow.x += (rnd() - 0.5) * 0.7; flow.z += (rnd() - 0.5) * 0.7; side.crossVectors(n, flow).normalize();
    for (const t of RINGS) {
      lay.copy(flow).multiplyScalar(length * t).addScaledVector(n, length * (0.62 * t - 0.42 * t * t)); const half = (WIDTH / 2) * (1 - t * 0.85);
      for (const s of [-1, 1]) { at.copy(p).add(lay).addScaledVector(side, half * s); pos.push(at.x, at.y, at.z); normals.push(n.x, n.y, n.z); strand.push(t, phase); colors.push(0.021 * shade, 0.016 * shade, 0.013 * shade); }
    }
    index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4, base + 3, base + 5, base + 4);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)).setAttribute('strand', new THREE.Float32BufferAttribute(strand, 2)).setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)).setIndex(index);
}
/** `trail` is how fast the head itself moves, so hair streams back when he runs. */
export function createHair(crown: THREE.SkinnedMesh, trail: { value: THREE.Vector2 }): THREE.Mesh | null {
  const bright = brightness((crown.material as THREE.MeshStandardMaterial).map), roots = bright ? rootsOn(crown.geometry, bright) : []; if (!roots.length) return null;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, side: THREE.DoubleSide, envMapIntensity: 0.5 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, WIND, { uTrail: trail, uWet: WETNESS });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 strand; uniform float uWet; uniform vec2 uTrail;${WIND_GLSL}`).replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      vec2 hAir = windAt( modelMatrix[ 3 ].xz ) - uTrail; float hForce = min( length( hAir ), 12.0 ); vec3 hDir = vec3( hAir.x, hForce * 0.12, hAir.y ) / max( hForce, 0.01 );
      float hBeat = 0.7 + 0.3 * sin( uWindBeat * 7.6 + strand.y ); vec3 hPush = hDir * hForce * hBeat * strand.x * strand.x * 0.0016 * ( 1.0 - 0.8 * uWet );
      mat3 hTurn = mat3( modelMatrix ); transformed += vec3( dot( hTurn[ 0 ], hPush ) / dot( hTurn[ 0 ], hTurn[ 0 ] ), dot( hTurn[ 1 ], hPush ) / dot( hTurn[ 1 ], hTurn[ 1 ] ), dot( hTurn[ 2 ], hPush ) / dot( hTurn[ 2 ], hTurn[ 2 ] ) );`);
  };
  m.customProgramCacheKey = () => 'hair'; const hair = new THREE.Mesh(ribbons(roots), m); hair.receiveShadow = true; return hair;
}
