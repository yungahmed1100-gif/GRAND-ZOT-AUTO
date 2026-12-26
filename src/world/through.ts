/** Light that passes through things instead of bouncing off: skin, thin cloth and palm leaves. 0 switches it off. */
export const THROUGH = { uThrough: { value: 1 } };
/** Metres of a body that do not count as standing in the sun's way, and the depth of the light's camera. */
const THIN = 0.9, LIGHT_DEPTH = 699;

/** Added after the lights. `skin` and `cloth` are GLSL for how much of each this point is. The body itself does not shade the light that goes through it, but anything further away does. */
export const bodyGlow = (skin: string, cloth: string): string => /* glsl */`
  #if NUM_DIR_LIGHTS > 0
  if ( uThrough > 0.5 ) {
    vec3 tSun = directionalLights[ 0 ].direction; float tFace = dot( geometryNormal, tSun ), tOpen = 1.0;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      DirectionalLightShadow tShade = directionalLightShadows[ 0 ]; if ( receiveShadow ) tOpen = getShadow( directionalShadowMap[ 0 ], tShade.shadowMapSize, tShade.shadowIntensity, tShade.shadowBias - ${(THIN / LIGHT_DEPTH).toFixed(6)}, tShade.shadowRadius, vDirectionalShadowCoord[ 0 ] );
    #endif
    vec3 tLight = directionalLights[ 0 ].color * tOpen * RECIPROCAL_PI * diffuseColor.rgb; float tBehind = pow( saturate( - dot( geometryViewDir, tSun ) ), 4.0 );
    // Blood carries red further than green and blue, so the edge of the shade on skin is warm.
    vec3 tEdge = saturate( ( vec3( tFace ) + vec3( 0.34, 0.12, 0.07 ) ) / ( 1.0 + vec3( 0.34, 0.12, 0.07 ) ) ) - saturate( tFace );
    reflectedLight.directDiffuse += tLight * ( tEdge * ( ${skin} ) + vec3( 1.0, 0.32, 0.16 ) * tBehind * saturate( 0.35 - tFace ) * 0.55 * ( ${skin} ) + vec3( 0.95, 0.9, 0.8 ) * ( tBehind * 0.5 + 0.12 ) * saturate( - tFace ) * ( ${cloth} ) );
  }
  #endif`;
/** Leaves with the sun behind them light up yellow-green. From far away a grove is many leaves deep, and little gets through. */
export const leafGlow = /* glsl */`
  #if NUM_DIR_LIGHTS > 0
  if ( uThrough > 0.5 ) { float tBehind = saturate( - dot( geometryViewDir, directionalLights[ 0 ].direction ) ); reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * diffuseColor.rgb * vec3( 1.2, 1.35, 0.4 ) * ( tBehind * tBehind * 0.6 + 0.06 ) * mix( 1.0, 0.12, smoothstep( 15.0, 90.0, length( vViewPosition ) ) ); }
  #endif`;
