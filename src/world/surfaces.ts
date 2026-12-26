import * as THREE from 'three';
import { surfaces, type SurfaceName } from '../core/assets';
import { RELIEF, RELIEF_GLSL } from './relief';
import { mirrored, SOAKED, WATER, WATER_UNIFORMS, WETNESS } from './wet';

type Uniforms = Record<string, THREE.IUniform>;
const NOISE = /* glsl */`
  float sHash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float sNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( sHash( i ), sHash( i + vec2( 1, 0 ) ), f.x ), mix( sHash( i + vec2( 0, 1 ) ), sHash( i + 1.0 ), f.x ), f.y ); }
  float sCloud( vec2 p ) { return sNoise( p ) * 0.55 + sNoise( p * 2.7 + 9.0 ) * 0.3 + sNoise( p * 7.1 ) * 0.15; }
  vec3 sBump( sampler2D t, vec2 p, float k ) { vec3 n = texture2D( t, p ).xyz * 2.0 - 1.0; return vec3( n.xy * k, n.z ); }`;

/** Rain on walls and paving: level parts get wet all over, walls in long streaks from the top. */
const soaking = (dark: number, rough: number): string => /* glsl */`
  float rainy = soaked(); if ( rainy > 0.0 ) { rainy *= wn.y > 0.7 ? 1.0 : 0.35 + 0.65 * smoothstep( 0.3, 0.6, sCloud( vec2( ( vW.x + vW.z ) * 0.9, vW.y * 0.09 ) ) ); diffuseColor.rgb *= 1.0 - rainy * ${dark.toFixed(2)}; sRough = mix( sRough, min( sRough, ${rough.toFixed(2)} ), rainy ); }`;

/** Hooks a standard material: `vertex` runs after the world position is known, `color` sets diffuseColor and `normal` sets the world-space normal `wn`. */
export function patch(material: THREE.MeshStandardMaterial, key: string, uniforms: Uniforms, glsl: { head?: string; vertexHead?: string; vertex?: string; color: string; normal?: string; ownTint?: boolean; /** How much rain darkens it, and how smooth it gets. */ soak?: readonly [dark: number, rough: number]; /** Mirrors the street when wet. */ water?: boolean; /** Uses the height in its texture. */ relief?: boolean }) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uWet: WETNESS }, glsl.relief ? RELIEF : {}, glsl.water ? WATER_UNIFORMS : {});
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN;\n${glsl.vertexHead ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 sWorld = vec4( transformed, 1.0 ); vec3 sNormal = objectNormal;
        #ifdef USE_INSTANCING
          sWorld = instanceMatrix * sWorld; sNormal = mat3( instanceMatrix ) * sNormal;
        #endif
        vW = ( modelMatrix * sWorld ).xyz; vWN = mat3( modelMatrix ) * sNormal;\n${glsl.vertex ?? ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN;\n${NOISE}\n${SOAKED}\n${glsl.relief ? RELIEF_GLSL : ''}\n${glsl.water ? WATER : ''}\n${glsl.head ?? ''}`)
      .replace('#include <lights_fragment_maps>', glsl.water ? mirrored() : '#include <lights_fragment_maps>')
      .replace('#include <map_fragment>', `vec3 wn = normalize( vWN ) * ( gl_FrontFacing ? 1.0 : -1.0 ); float sRough = roughness; vec3 sGlow = vec3( 0.0 );\n${glsl.color}\n${glsl.soak ? soaking(...glsl.soak) : ''}`)
      .replace('#include <color_fragment>', glsl.ownTint ? '' : '#include <color_fragment>')
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = sRough;`)
      .replace('#include <normal_fragment_maps>', `${glsl.normal ?? ''}\nnormal = normalize( ( viewMatrix * vec4( wn, 0.0 ) ).xyz );`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += sGlow;`);
  };
  material.customProgramCacheKey = () => key;
  return material;
}
const texture = (t: THREE.Texture) => ({ value: t });

/** Gravel plain, dry soil under palms and layered rock on slopes. The `blend` attribute holds (soil, rockiness). */
export function terrainMaterial() {
  const s = surfaces;
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }), 'terrain', { gC: texture(s.gravel.color), gN: texture(s.gravel.normal), gR: texture(s.gravel.arm), dC: texture(s.ground.color), dN: texture(s.ground.normal), rC: texture(s.rock.color), rN: texture(s.rock.normal), oC: texture(s.soil.color) }, {
    relief: true, vertexHead: 'attribute vec2 blend; varying vec2 vBlend;', vertex: 'vBlend = blend;',
    head: 'uniform sampler2D gC, gN, gR, dC, dN, rC, rN, oC; varying vec2 vBlend; vec3 tN;',
    color: /* glsl */`
      vec3 toEye = normalize( cameraPosition - vW ); float close = reliefNear() * step( 0.8, wn.y ); vec2 p = sinkInto( gR, vW.xz * 0.24, toEye.xzy, 0.007, close ) / 0.24; float big = sCloud( p * 0.018 ), mid = sCloud( p * 0.11 + 4.0 ), far = smoothstep( 25.0, 160.0, length( vFogRay ) );
      vec3 gravel = mix( texture2D( gC, p * 0.24 ).rgb, texture2D( gC, p.yx * 0.061 + 0.3 ).rgb, 0.35 + far * 0.4 ) * vec3( 0.98, 0.93, 0.87 ); gravel = mix( vec3( dot( gravel, vec3( 0.3, 0.6, 0.1 ) ) ), gravel, 0.55 ) * vec3( 1.12, 1.07, 1.0 );
      vec3 dirt = mix( texture2D( dC, p * 0.31 ).rgb, texture2D( dC, p.yx * 0.075 + 0.6 ).rgb, 0.3 + far * 0.4 ) * vec3( 0.97, 0.94, 0.94 );
      float dirtiness = smoothstep( 0.42, 0.72, mid * 0.5 + big * 0.5 ) * 0.8;
      vec3 c = mix( gravel, dirt, dirtiness );
      // Soil and rock are read only where they show: most of the screen is flat ground, and texture reads are the main cost at 1080p.
      float soiled = clamp( vBlend.x * 1.3 - ( 1.0 - mid ) * 0.5, 0.0, 1.0 ), rocky = smoothstep( 0.28, 0.62, vBlend.y + ( mid - 0.5 ) * 0.35 );
      if ( soiled > 0.0 ) c = mix( c, texture2D( oC, p * 0.28 ).rgb * vec3( 0.72, 0.74, 0.7 ), soiled );
      vec3 stony = texture2D( gR, p * 0.24 ).rgb; c *= mix( 1.0, mix( 0.62, 1.06, stony.r ) * sunk( gR, p * 0.24, uSunAt.xzy, 0.007, close ), 1.0 - far ); sRough = clamp( 0.55 + stony.g * 0.5, 0.6, 1.0 );
      tN = mix( sGrain( gN, p * 0.24, sBump( gN, p * 0.24, 0.9 ) ), sBump( dN, p * 0.31, 1.0 ), dirtiness );
      if ( rocky > 0.0 ) {
        vec3 w = pow( abs( wn ), vec3( 5.0 ) ); w /= w.x + w.y + w.z;
        vec3 q = vW * 0.085, k = vW * 0.0137, rockA = texture2D( rC, q.zy ).rgb * w.x + texture2D( rC, q.xz ).rgb * w.y + texture2D( rC, q.xy ).rgb * w.z;
        vec3 rockB = texture2D( rC, k.zy ).rgb * w.x + texture2D( rC, k.xz ).rgb * w.y + texture2D( rC, k.xy ).rgb * w.z;
        // Beds of limestone that dip gently to the south, with dark ledges between them.
        float layer = vW.y * 0.16 + dot( p, vec2( 0.012, 0.031 ) ) + big * 2.2, strata = sNoise( vec2( layer, big * 3.0 ) ) * 0.6 + sNoise( vec2( layer * 4.3, 7.0 ) ) * 0.4;
        float ledge = smoothstep( 0.62, 0.86, sNoise( vec2( layer * 2.1 + mid * 0.35, big * 1.5 ) ) ) * smoothstep( 0.35, 0.8, vBlend.y ) * smoothstep( 0.2, 0.65, sCloud( p * 0.013 + vW.y * 0.01 ) + mid * 0.25 );
        c = mix( c, mix( rockA, rockB, 0.4 + far * 0.35 ) * mix( vec3( 0.78, 0.7, 0.66 ), vec3( 1.16, 1.05, 0.95 ), strata ) * ( 1.0 - ledge * 0.4 ), rocky );
        tN = mix( tN, sBump( rN, abs( wn.y ) > 0.7 ? q.xz : ( abs( wn.x ) > abs( wn.z ) ? q.zy : q.xy ), 1.4 ), rocky );
      }
      diffuseColor.rgb = c * ( 0.8 + big * 0.42 ) * mix( vec3( 1.14, 1.12, 1.08 ), vec3( 0.92, 0.86, 0.82 ), rocky ) * ( 1.0 - uWet * 0.4 );
      sRough = mix( sRough, 0.55, uWet );`,
    normal: 'wn = normalize( wn + vec3( tN.x, 0.0, - tN.y ) * ( 1.0 - smoothstep( 60.0, 500.0, length( vFogRay ) ) * 0.6 ) );',
  });
}

export type RoadStyle = 'main' | 'plain' | 'gravel' | 'paved';
/** Weathered road with worn paint, wheel tracks and ragged sandy edges. The `lane` attribute holds (metres from the middle, half width, metres along). */
export function roadMaterial(style: RoadStyle) {
  // Asphalt is too even for its height to be worth looking for.
  const dirt = style === 'gravel', carved = dirt || style === 'paved', scale = dirt ? '0.26' : style === 'paved' ? '0.45' : '0.2', deep = ((dirt ? 0.03 : 0.022) * Number(scale)).toFixed(5), source = surfaces[dirt ? 'gravel' : style === 'paved' ? 'block' : 'asphalt'];
  const material = patch(new THREE.MeshStandardMaterial({ roughness: 0.9, transparent: true, depthWrite: false }), `road-${style}`, { tC: texture(source.color), tN: texture(source.normal), tR: texture(source.arm), sand: texture(surfaces.gravel.color) }, {
    water: true, relief: true,
    vertexHead: 'attribute vec3 lane; varying vec3 vLane;', vertex: 'vLane = lane;', head: 'uniform sampler2D tC, tN, tR, sand; varying vec3 vLane; vec3 tN3;',
    color: /* glsl */`
      vec3 toEye = normalize( cameraPosition - vW ); ${carved ? `float near = reliefNear() * ( 1.0 - uWet ); vec2 p = sinkInto( tR, vW.xz * ${scale}, toEye.xzy, ${deep}, near );` : `vec2 p = vW.xz * ${scale};`} float mid = sCloud( vW.xz * 0.23 ), big = sCloud( vW.xz * 0.035 + 3.0 ), fine = sNoise( vW.xz * 5.0 ), edge = vLane.y - abs( vLane.x );
      vec3 c = mix( texture2D( tC, p ).rgb, texture2D( tC, p.yx * 0.31 + 0.2 ).rgb, 0.35 ); vec3 made = texture2D( tR, p ).rgb; c *= mix( 0.7, 1.05, made.r )${carved ? ` * sunk( tR, p, uSunAt.xzy, ${deep}, near )` : ''}; vec3 dust = texture2D( sand, vW.xz * 0.24 ).rgb; dust = mix( vec3( dot( dust, vec3( 0.3, 0.6, 0.1 ) ) ), dust, 0.5 ) * vec3( 1.16, 1.1, 1.03 );
      ${dirt ? 'c *= vec3( 1.04, 0.93, 0.82 ); float ruts = exp( - pow( ( abs( vLane.x ) - 0.8 ) * 2.6, 2.0 ) ); c *= 1.0 - ruts * 0.16;' : ''}
      ${style === 'paved' ? 'c *= vec3( 3.6, 3.3, 3.0 );' : ''}
      ${style === 'main' || style === 'plain' ? /* glsl */`
        c = c * mix( 1.15, 1.75, big ) * vec3( 1.03, 1.0, 0.95 );
        float patchy = step( 0.72, sNoise( floor( vec2( vLane.x * 0.7, vLane.z * 0.16 ) ) * 3.7 ) ); c *= 1.0 - patchy * 0.18;
        float lane = abs( abs( vLane.x ) - vLane.y * 0.5 ); c *= 1.0 - exp( - pow( ( lane - 0.75 ) * 2.4, 2.0 ) ) * 0.14 - exp( - lane * lane * 3.0 ) * 0.07;` : ''}
      ${style === 'main' ? /* glsl */`
        float aa = fwidth( vLane.x ) + 0.004, wear = smoothstep( 0.22, 0.5, mid * 0.6 + fine * 0.4 );
        float yellow = ( 1.0 - smoothstep( 0.06, 0.06 + aa, abs( edge - 0.42 ) ) ) * wear, dash = ( 1.0 - smoothstep( 0.06, 0.06 + aa, abs( vLane.x ) ) ) * step( fract( vLane.z / 9.0 ), 0.36 ) * wear;
        c = mix( c, vec3( 0.62, 0.38, 0.07 ), yellow * 0.85 ); c = mix( c, vec3( 0.68, 0.67, 0.63 ), dash * 0.9 );` : ''}
      float sandy = smoothstep( ${dirt ? '1.1' : '0.75'}, 0.0, edge + ( mid - 0.5 ) * 1.1 ) * ${dirt ? '0.9' : '0.75'} + smoothstep( 0.62, 0.95, mid ) * ${style === 'main' ? '0.12' : '0.35'};
      diffuseColor.rgb = mix( c, dust, clamp( sandy, 0.0, 1.0 ) );
      diffuseColor.a = smoothstep( 0.0, ${dirt ? '0.7' : '0.16'}, edge - ( 1.0 - mid ) * ${dirt ? '0.7' : '0.32'} * ( 0.6 + fine * 0.4 ) );
      sRough = clamp( made.g * 1.05 + sandy * 0.3, 0.45, 1.0 ); tN3 = sGrain( tN, p, sBump( tN, p, ${dirt ? '0.9' : '0.75'} ) );
      if ( uWet > 0.0 ) {
        // Water gathers in hollows, in the wheel tracks and along the kerb, and spreads from there as it fills.
        float low = sCloud( vW.xz * 0.16 + 7.0 ) + exp( - pow( ( abs( abs( vLane.x ) - vLane.y * 0.5 ) - 0.75 ) * 2.4, 2.0 ) ) * 0.05 + smoothstep( 1.0, 0.1, edge ) * 0.08, brim = mix( 0.95, 0.6, uPools );
        sPool = smoothstep( brim, brim + 0.09, low ) * ${dirt ? '0.8' : '1.0'};
        diffuseColor.rgb *= 1.0 - uWet * 0.4 - sPool * 0.25; sRough = mix( sRough, mix( ${dirt ? '0.6' : '0.36 + fine * 0.08'}, 0.05, sPool ), max( uWet, sPool ) ); tN3.xy *= ( 1.0 - sPool * 0.97 ) * ( 1.0 - uWet * 0.45 );
        if ( sPool > 0.1 ) { float close = 1.0 - smoothstep( 10.0, 28.0, length( vFogRay ) ); if ( close > 0.0 ) { vec2 stir = sRipple( vW.xz ) * ( 1.0 - smoothstep( 5.0, 17.0, length( vFogRay ) ) ); if ( uRain > 0.0 ) stir += sRings( vW.xz ) * 0.22 * uRain; tN3.xy += stir * vec2( 1.0, -1.0 ) * sPool * close; } }
      }`,
    normal: 'wn = normalize( wn + vec3( tN3.x, 0.0, - tN3.y ) );',
  });
  return material;
}

/** Metres between the highest and the lowest point of each scan. */
const DEPTH_OF: Record<SurfaceName, number> = { asphalt: 0.008, gravel: 0.03, ground: 0.03, soil: 0.02, rock: 0.07, plaster: 0, block: 0.03, mud: 0.022 };
/** Brings each scan's average brightness up to its real material, so tints read as painted colours. */
const GAIN: Record<SurfaceName, readonly [number, number, number]> = { asphalt: [1.3, 1.3, 1.3], gravel: [1, 1, 1], ground: [1, 1, 1], soil: [1, 1, 1], rock: [1.5, 1.5, 1.5], plaster: [1.85, 2.02, 2.0], block: [6.2, 6.9, 7.6], mud: [3.2, 3.2, 3.2] };

/** A scanned surface projected in world space, so any box or wall gets the right scale without UVs. */
export function surface(name: SurfaceName, tint: string, metres = 2.4, extra: THREE.MeshStandardMaterialParameters = {}) {
  const s = surfaces[name], color = new THREE.Color(tint).multiply(new THREE.Color(...GAIN[name]));
  return patch(new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...extra }), 'surface', { uDeep: { value: DEPTH_OF[name] / metres }, tC: texture(s.color), tN: texture(s.normal), tR: texture(s.arm), uScale: { value: 1 / metres } }, {
    soak: [0.3, 0.6], relief: true,
    head: 'uniform sampler2D tC, tN, tR; uniform float uScale, uDeep; vec3 tB, sT, sU;',
    color: /* glsl */`
      bool flatTop = abs( wn.y ) > 0.7; sT = flatTop ? vec3( 1, 0, 0 ) : normalize( cross( vec3( 0, 1, 0 ), wn ) ); sU = flatTop ? vec3( 0, 0, -1 ) : vec3( 0, 1, 0 );
      vec2 p = vec2( dot( vW, sT ), dot( vW, sU ) ) * uScale; float close = reliefNear(); vec3 toEye = normalize( cameraPosition - vW ); mat3 frame = mat3( sT, sU, wn ); p = sinkInto( tR, p, toEye * frame, uDeep, close );
      vec3 made = texture2D( tR, p ).rgb; float stain = sCloud( p * vec2( 1.3, 0.35 ) + 2.0 );
      diffuseColor.rgb *= texture2D( tC, p ).rgb * mix( vec3( 0.86, 0.83, 0.78 ), vec3( 1.05 ), smoothstep( 0.2, 0.6, stain ) ) * mix( 0.68, 1.04, made.r ) * ( 0.94 + 0.12 * sNoise( vW.xz * 0.21 + vW.y * 0.33 ) ) * sunk( tR, p, uSunAt * frame, uDeep, close );
      sRough = clamp( roughness * made.g * 1.1, 0.3, 1.0 ); tB = sGrain( tN, p, sBump( tN, p, 1.0 ) );`,
    normal: 'wn = normalize( wn * tB.z + sT * tB.x + sU * tB.y );',
  });
}

export type Facade = 'villa' | 'campus' | 'warehouse' | 'mud';
const OPENINGS: Record<Facade, { size: string; sill: string; share: string }> = {
  villa: { size: 'vec2( 1.25, 1.55 )', sill: '1.0', share: '0.72' }, campus: { size: 'vec2( 2.3, 1.5 )', sill: '1.05', share: '0.94' },
  warehouse: { size: 'vec2( 0.0 )', sill: '0.0', share: '0.0' }, mud: { size: 'vec2( 0.55, 0.75 )', sill: '1.5', share: '0.42' },
};

/**
 * Walls with recessed windows worked out per pixel, so thousands of buildings cost no extra geometry.
 * `uv` counts bays and floors; `wall` holds (building seed or -1 for plain parts, metres above ground, bay width, look:
 * 0 plain, 1 groups of arched windows, 2 modern with dark frames and stone panels).
 */
export function facadeMaterial(style: Facade, night: THREE.IUniform<number>) {
  const s = surfaces[style === 'mud' ? 'mud' : 'plaster'], o = OPENINGS[style], mud = style === 'mud';
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), `facade-${style}`, { tC: texture(s.color), tN: texture(s.normal), dirt: texture(surfaces.soil.color), uNight: night }, {
    ownTint: true, soak: [0.28, 0.62],
    vertexHead: 'attribute vec4 wall; varying vec4 vWall; varying vec2 vBay;', vertex: 'vWall = wall; vBay = uv;',
    head: /* glsl */`uniform sampler2D tC, tN, dirt; uniform float uNight; varying vec4 vWall; varying vec2 vBay; vec3 tB, sT, sU; float sFlat;
      float sHole( vec2 q, vec2 h, bool arch ) { float top = q.y - ( h.y - h.x ); if ( arch && top > 0.0 ) return length( vec2( q.x, top ) ) - h.x; vec2 o = abs( q ) - h; return max( o.x, o.y ); }
      const float FLOOR = 3.5, DEPTH = ${mud ? '0.3' : '0.2'};`,
    color: /* glsl */`
      bool roof = abs( wn.y ) > 0.7; sT = roof ? vec3( 1, 0, 0 ) : normalize( cross( vec3( 0, 1, 0 ), wn ) ); sU = roof ? vec3( 0, 0, -1 ) : vec3( 0, 1, 0 ); sFlat = 0.0;
      vec2 m = vec2( dot( vW, sT ), dot( vW, sU ) ); float stain = sCloud( vec2( m.x * 0.5, m.y * 0.12 ) + vWall.x ), blotch = sCloud( m * 0.35 );
      vec3 c = texture2D( tC, m * ${mud ? '0.3' : '0.42'} ).rgb * ${mud ? 'vec3( 4.2, 4.4, 5.0 )' : 'vec3( 1.78, 1.96, 1.94 )'};
      tB = sBump( tN, m * ${mud ? '0.3' : '0.42'}, ${mud ? '1.4' : '1.0'} );
      c *= mix( vec3( 0.86, 0.82, 0.76 ), vec3( 1.0 ), smoothstep( 0.16, 0.42, stain ) ) * ( 0.88 + blotch * 0.2 );
      ${mud ? 'c = mix( vec3( dot( c, vec3( 0.3, 0.6, 0.1 ) ) ), c, 0.6 ) * ( 0.75 + 0.5 * sCloud( m * 2.3 ) ); ' : ''}
      float splash = smoothstep( 1.1, 0.0, vWall.y + blotch * 0.9 ); if ( ! roof ) c = mix( c, texture2D( dirt, m * 0.4 ).rgb * 1.5, splash * 0.5 );
      if ( roof ) c *= vec3( 0.72, 0.68, 0.62 ) * ( 0.8 + blotch * 0.4 );
      ${style === 'warehouse' ? 'if ( ! roof && vWall.x >= 0.0 ) { float w = m.x * 24.0; tB = normalize( vec3( cos( w ) * 0.75, 0.0, 1.0 ) ); c = vec3( 0.86 ) * mix( vec3( 0.8, 0.7, 0.6 ), vec3( 1.0 ), smoothstep( 0.1, 0.35, stain ) ); sRough = 0.5; }' : ''}
      vec3 tint = vColor.rgb; float seeded = step( 0.0, vWall.x );
      ${style === 'warehouse' ? '' : /* glsl */`
      if ( seeded > 0.5 && vWall.y > 0.0 ) {
        vec2 cell = floor( vBay ), at = vec2( ( fract( vBay.x ) - 0.5 ) * vWall.z, fract( vBay.y ) * FLOOR ); vec2 size = ${o.size};
        bool arch = vWall.w > 0.5 && vWall.w < 1.5, modern = vWall.w > 1.5; float roll = sHash( cell + vWall.x * 17.3 ), look = sHash( cell * 3.1 + vWall.x * 5.7 );
        size *= vec2( 0.9 + 0.25 * sHash( vec2( vWall.x, 2.0 ) ), 0.92 + 0.2 * sHash( vec2( vWall.x, 5.0 ) ) ); size.x = min( size.x, vWall.z * 0.8 );
        if ( arch ) { float n = sHash( vec2( vWall.x, 9.0 ) ) < 0.5 ? 2.0 : 3.0, step1 = 0.82; float k = clamp( floor( at.x / step1 + n * 0.5 ), 0.0, n - 1.0 ); at.x -= ( k + 0.5 - n * 0.5 ) * step1; size = vec2( 0.62, 1.65 ); }
        if ( modern ) size = mix( vec2( 1.7, 1.5 ), vec2( 0.8, 2.1 ), step( 0.6, look ) );
        if ( modern && sHash( vec2( cell.x, vWall.x * 7.0 ) ) < 0.3 ) { vec2 b = vec2( m.x / 0.62 + step( 0.5, fract( m.y / 0.5 ) ) * 0.5, m.y / 0.25 ); vec2 f = abs( fract( b ) - 0.5 ); c = mix( vec3( 0.52, 0.4, 0.3 ), vec3( 0.68, 0.57, 0.46 ), sHash( floor( b ) ) ) * ( 1.0 - 0.45 * smoothstep( 0.44, 0.49, max( f.x, f.y ) ) ) / max( vColor.rgb, vec3( 0.2 ) ); tB = vec3( ( sHash( floor( b ) + 3.0 ) - 0.5 ) * 0.25, 0.0, 1.0 ); }
        vec2 mid = vec2( 0.0, ${o.sill} + size.y * 0.5 ), q = at - mid, h = size * 0.5;
        if ( roll < ${o.share} ) {
          float rim = sHole( q, h, arch ), px = fwidth( m.x ) + fwidth( m.y );
          ${mud ? '' : 'float band = smoothstep( 0.13 + px, 0.13, rim ) * smoothstep( - px, 0.0, rim ); vec3 trim = arch ? mix( vec3( 0.95, 0.92, 0.86 ), vec3( 0.55, 0.27, 0.17 ), step( 0.55, fract( vWall.x * 7.7 ) ) ) : vec3( 0.82, 0.78, 0.7 ); c = mix( c, trim, band * ( modern ? 0.0 : 0.8 ) ); if ( rim > 0.0 && rim < 0.1 ) sRough = 0.7; c *= 1.0 - smoothstep( 0.45, 0.0, - q.y - h.y ) * step( abs( q.x ), h.x + 0.1 ) * step( q.y, - h.y ) * 0.16;'}
          if ( rim < 0.0 ) {
            vec3 e = normalize( cameraPosition - vW ); float facing = max( dot( e, wn ), 0.08 ); vec2 slide = - vec2( dot( e, sT ), dot( e, sU ) ) / facing * DEPTH, g = q + slide; float past = sHole( g, h, arch ); float shade = 0.55 + 0.45 * smoothstep( 0.0, 0.5, h.y - q.y );
            tint = vec3( 1.0 );
            if ( past > 0.0 ) { c = vColor.rgb * ${mud ? '0.35' : '0.62'} * shade; tB = vec3( 0.0, 0.0, 1.0 ); }
            else {
              ${mud ? 'c = vec3( 0.02, 0.014, 0.01 ); sRough = 1.0; vec2 bar = abs( fract( g * vec2( 6.0, 5.0 ) ) - 0.5 ); if ( max( bar.x, bar.y ) > 0.4 ) c = vec3( 0.1, 0.055, 0.03 );' : /* glsl */`
              float frame = max( smoothstep( 0.05 + px, 0.05, - past ), smoothstep( 0.03 + px, 0.03, abs( g.x ) ) );
              vec2 deep = g + slide * 3.0; float drape = look < 0.62 ? smoothstep( 0.05, 0.12, abs( deep.x ) - h.x * ( 0.1 + look ) ) : 0.0;
              vec3 room = mix( vec3( 0.018, 0.02, 0.024 ), mix( vec3( 0.34, 0.27, 0.2 ), vec3( 0.42, 0.4, 0.37 ), fract( look * 7.0 ) ) * ( 0.5 + 0.2 * sin( deep.x * 46.0 ) ), drape * 0.6 );
              c = mix( room * shade, ( modern ? vec3( 0.045 ) : arch ? vec3( 0.2, 0.1, 0.06 ) : vec3( 0.55, 0.53, 0.5 ) ) * shade, frame ); sRough = mix( 0.06, 0.45, frame ); sFlat = 1.0 - frame;
              tB = vec3( ( sNoise( cell * 9.0 + g * 1.4 ) - 0.5 ) * 0.03, 0.0, 1.0 );
              float home = step( 0.52, sHash( cell * 5.3 + vWall.x * 31.0 ) ); sGlow = mix( vec3( 1.0, 0.62, 0.28 ), vec3( 0.75, 0.86, 1.0 ), step( 0.8, look ) ) * home * uNight * ( 0.35 + drape * 0.5 ) * ( 1.0 - frame ) * 1.5;`}
            }
          }
        }
      }`}
      diffuseColor.rgb = c * tint;`,
    normal: 'wn = normalize( wn * tB.z + sT * tB.x + sU * tB.y );',
  });
}

/** Interlocking pink and grey blocks. The `lane` attribute holds (metres across, half width, metres along). */
export function pavementMaterial() {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.95 }), 'pavement', { sand: texture(surfaces.gravel.color) }, {
    soak: [0.4, 0.34],
    vertexHead: 'attribute vec3 lane; varying vec3 vLane;', vertex: 'vLane = lane;', head: 'uniform sampler2D sand; varying vec3 vLane;',
    color: /* glsl */`
      vec2 b = vec2( vLane.z / 0.21, vLane.x / 0.105 ); b.x += step( 0.5, fract( b.y * 0.5 ) ) * 0.5; vec2 id = floor( b ), f = abs( fract( b ) - 0.5 ); float near = 1.0 - smoothstep( 12.0, 45.0, length( vFogRay ) );
      float zig = step( 0.5, fract( ( floor( vLane.z / 0.84 ) + floor( vLane.x / 0.42 ) ) * 0.5 ) ), age = sCloud( vW.xz * 0.6 );
      vec3 c = mix( vec3( 0.40, 0.375, 0.34 ), vec3( 0.46, 0.29, 0.24 ), zig ) * ( 0.86 + 0.28 * mix( 0.5, sHash( id ), near ) );
      c *= 1.0 - near * 0.5 * smoothstep( 0.38, 0.5, max( f.x * 0.9, f.y ) ); diffuseColor.rgb = mix( c, texture2D( sand, vW.xz * 0.3 ).rgb * vec3( 1.1, 1.0, 0.88 ), smoothstep( 0.5, 0.85, age ) * 0.7 );`,
  });
}
/** Concrete kerbstones; `lane.y` is 1 where they are painted black and yellow. */
export function kerbMaterial() {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.85 }), 'kerb', {}, {
    soak: [0.36, 0.38],
    vertexHead: 'attribute vec3 lane; varying vec3 vLane;', vertex: 'vLane = lane;', head: 'varying vec3 vLane;',
    color: /* glsl */`
      float worn = smoothstep( 0.3, 0.62, sCloud( vW.xz * 2.2 + vW.y * 5.0 ) ), joint = smoothstep( 0.035, 0.0, abs( fract( vLane.z ) - 0.5 ) - 0.48 );
      vec3 stone = vec3( 0.42, 0.4, 0.37 ) * ( 0.85 + 0.3 * sNoise( vW.xz * 3.0 ) ), paint = mix( vec3( 0.03 ), vec3( 0.72, 0.42, 0.05 ), step( 0.5, fract( vLane.z * 0.5 ) ) );
      diffuseColor.rgb = mix( stone, paint, step( 0.5, vLane.y ) * ( 0.9 - worn * 0.35 ) ) * ( 0.7 + 0.3 * joint );`,
  });
}
