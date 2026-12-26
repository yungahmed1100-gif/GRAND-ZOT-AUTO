import { clamp } from '../core/math';

/** km/h at which the edges of the picture begin to streak, and at which they do so fully. */
const FROM = 60, FULL = 150;
/** How much the picture is blurred by the camera's own movement, 0 to 1. */
export const blurOf = (o: { kmh: number; driving: boolean; allowed: boolean; calm: boolean }): number => o.allowed && o.driving && !o.calm ? clamp((o.kmh - FROM) / (FULL - FROM), 0, 1) : 0;

/** For the finishing pass: averages the picture along the way each point has moved since the last frame. Whatever is nearer than the vehicle and just behind it stays sharp. */
export const BLUR_GLSL = /* glsl */`
  uniform mat4 uBefore; uniform float uBlur, uSharp;
  vec3 streaked( vec2 at ) {
    vec3 c = texture2D( tDiffuse, at ).rgb; if ( uBlur <= 0.0 ) return c;
    float z = texture2D( uDepth, at ).x, d = uPlanes.x * uPlanes.y / ( uPlanes.y - z * ( uPlanes.y - uPlanes.x ) ); if ( d < uSharp ) return c;
    vec4 was = uBefore * vec4( vec3( at, z ) * 2.0 - 1.0, 1.0 ); vec2 way = ( at - ( was.xy / was.w * 0.5 + 0.5 ) ) * uBlur * 0.55; float far = length( way ); if ( far < 0.0012 ) return c;
    way *= min( 1.0, 0.022 / far ); float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), sum = 1.0;
    for ( int i = 0; i < 6; i ++ ) { vec2 p = at - way * ( ( float( i ) + grain ) / 6.0 - 0.5 ); if ( metres( p ) >= uSharp ) { c += texture2D( tDiffuse, p ).rgb; sum += 1.0; } }
    return c / sum;
  }`;
