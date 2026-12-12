// Game shadow lookups and shared textures. WebGLLights.setup in the vendored r170
// renderer copies the two game-specific uniform fields from each sorted light.
import * as THREE from 'three';
if (THREE.REVISION !== '170') throw new Error('Shadow adapter requires three r170');
function required(source, from, to) {
  if (!source.includes(from)) throw new Error('Shadow shader anchor missing: ' + from);
  return source.replace(from, to);
}
// Fail at startup when upstream changes any of the required splice anchors.
for (const [chunk, anchors] of [
  ['shadowmap_pars_fragment', ['float shadow = 1.0;', 'unpackRGBAToDepth( texture2D( depths, uv ) )',
    'struct SpotLightShadow {', 'struct DirectionalLightShadow {', 'float getShadow( sampler2D shadowMap,']],
  ['shadowmask_pars_fragment', ['getShadow( spotShadowMap[ i ]', 'spotLight.shadowRadius']]
]) for (const anchor of anchors) if (!THREE.ShaderChunk[chunk].includes(anchor)) throw new Error('Shadow shader anchor missing: ' + anchor);
// Uniform structs must match in both stages, including ShaderMaterial/shadowmask users.
// A shared lamp's source has a size: its falloff 1 / (d^2 + 0.2^2), not 1 / max(d^2, 0.1^2): a surface within 20 cm of it takes a smoothly bounded light, so a wall at a sconce's
// glass is bright, not a clipped blob
THREE.ShaderChunk.lights_pars_begin = required(THREE.ShaderChunk.lights_pars_begin, 'max( pow( lightDistance, decayExponent ), 0.01 )', '( pow( lightDistance, decayExponent ) + 0.04 )');
for (const chunk of ['shadowmap_pars_vertex', 'shadowmap_pars_fragment']) {
  THREE.ShaderChunk[chunk] = required(THREE.ShaderChunk[chunk],
    'struct SpotLightShadow {', 'struct SpotLightShadow { float lampAtlasBlock; float lampGlow;');
  THREE.ShaderChunk[chunk] = required(THREE.ShaderChunk[chunk],
    'struct DirectionalLightShadow {', 'struct DirectionalLightShadow { float sunDepthPerMetre;');
}
// the lamps' matrices in the fragment stage too (getShadow's receiver plane: the normal turned into each lamp's space)
THREE.ShaderChunk.shadowmap_pars_fragment = required(THREE.ShaderChunk.shadowmap_pars_fragment, '\tvarying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];', '\tuniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];\n$&');

const LAMP_ATLAS =[4608, 3456], LAMP_NEAR = .5; // the lamps' shadow atlas: nine blocks of 1536 x 1152 (lights.js); a lamp view's near plane
// The sun's near map (sky.js): NEAR_T texels square over NEAR_M metres of ground round the feet, faded into the sky's own map over the last FADE_M.
// Its uniforms are shared by every program as an array and a plain object (three's uniform cloning copies those by reference; a render target's texture it drops)
const NEAR_T = 4096, NEAR_M = 16, FADE_M = 1;
const sunNearDepth = Object.assign(new THREE.DepthTexture(NEAR_T, NEAR_T), { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); // raw hardware depth (no compareFunction), so contact shadows can read .r directly
const sunNear = { map: null, depth: sunNearDepth, at: { x: 0, y: 0, z: -1, w: -1 }, max: { x: 1, y: 1 } }; // map allocated in sky.js via depthTarget; at: its uv = far * xy + zw; max: drawn extent in uv (off: never inside)

// Anything outside a light's shadow frustum counts as shadowed instead of lit. The sun's shadow map then only has to
// cover the one hall it shines into; every enclosed zone is dark to it for free.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('float shadow = 1.0;', 'float shadow = 0.0;')
  .replace('unpackRGBAToDepth( texture2D( depths, uv ) )', 'textureLod( depths, uv, 0.0 ).r'); // depth-only maps, no mips: the same texel, and no gradient, so the lookup can sit in a real branch
// The sun's soft lookup: 6 x 6 raw taps of hardware depth weighted as a 5-texel box (the end taps by the fraction inside it, so a tap enters and
// leaves the window at weight 0: no steps). Of a texel staircase along an edge it keeps nothing of period 5 and 0.47 of period 8, where the Gaussian
// before it (sigma 1 texel) kept 0.75 of 8: with the near map's 4 mm texels (sky.js) the edge is clean and still sharp.
// Raw taps, not the hardware's compare, for the contact rule below. Lamps: getShadow( sampler2DShadow ) further down.
{ const a = THREE.ShaderChunk.shadowmap_pars_fragment, i = a.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), j = a.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
  if (i < 0 || j < i) throw new Error("three's shadowmap_pars_fragment changed");
  // the 36 taps and the sums written out, no loop and no indexed write: with a mat4 filled in a loop the driver took two minutes to compile the scene's programs
  const R = [0, 1, 2, 3, 4, 5], Y = r => (r - 2).toFixed(1), WY = r => r < 3 ? `wya.${'xyz'[r]}` : `wyb.${'xyz'[r - 3]}`, DY = r => r < 3 ? `ay.${'xyz'[r]}` : `by.${'xyz'[r - 3]}`;
  const fetch = S => `{ ${R.map(r => `da${r} = vec3( SHADOW_TAP( ${S}, -2.0, ${Y(r)} ), SHADOW_TAP( ${S}, -1.0, ${Y(r)} ), SHADOW_TAP( ${S}, 0.0, ${Y(r)} ) ); db${r} = vec3( SHADOW_TAP( ${S}, 1.0, ${Y(r)} ), SHADOW_TAP( ${S}, 2.0, ${Y(r)} ), SHADOW_TAP( ${S}, 3.0, ${Y(r)} ) );`).join('\n      ')} }`;
  const P = a.slice(0, i) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 texelSize = vec2( 1.0 ) / shadowMapSize, f = fract( shadowCoord.xy * shadowMapSize + 0.5 ), uv = shadowCoord.xy - f * texelSize;
      vec3 ax = vec3( -2.0, -1.0, 0.0 ) - f.x, bx = vec3( 1.0, 2.0, 3.0 ) - f.x, ay = vec3( -2.0, -1.0, 0.0 ) - f.y, by = vec3( 1.0, 2.0, 3.0 ) - f.y; // each tap's distance in texels
      vec3 wxa = vec3( 1.0 - f.x, 1.0, 1.0 ), wxb = vec3( 1.0, 1.0, f.x ), wya = vec3( 1.0 - f.y, 1.0, 1.0 ), wyb = vec3( 1.0, 1.0, f.y ); // a 5-texel box (weights sum to 5 each axis, 25 total)
      float z = shadowCoord.z;
      vec3 ${R.map(r => `da${r}, db${r}`).join(', ')};
      /*fetch*/${fetch('shadowMap')}
      ${R.map(r => `vec3 ra${r} = step( vec3( z ), da${r} ), rb${r} = step( vec3( z ), db${r} );`).join(' ')}
      /*contact*/
      shadow = ( ${R.map(r => `${WY(r)} * ( dot( wxa, ra${r} ) + dot( wxb, rb${r} ) )`).join(' + ')} ) * 0.04;
    ` + a.slice(j), k = P.indexOf('	float getShadow( sampler2D'), m = P.indexOf('	vec2 cubeToUV');
  if (k < 0 || m < k || !P.includes('uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];')) throw new Error("three's shadowmap_pars_fragment changed");
  // The sun's own copy of the lookup carries the contact rule (below). As one function with the lamps', each program's nine lamp lookups carried it too, and the scene compiled in twice the time
  if (!P.includes('uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];')) throw new Error("three's shadowmap_pars_fragment changed");
  THREE.ShaderChunk.shadowmap_pars_fragment = P.slice(0, k).replace('uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];', 'uniform sampler2DShadow lampShadowMap;')
    .replace('uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];', '$& uniform sampler2D sunNearMap[ 1 ]; uniform vec4 sunNearAt; uniform vec2 sunNearMax;') + `
  #define SHADOW_TAP( S, x, y ) textureLod( S, uv + vec2( x, y ) * texelSize, 0.0 ).r
  // how much of a row's taps, by their weights k, show a back face just in front of the receiver's plane (contact, below): each 1 within e, 0 by 2 e.
  // Summed, not the most sure tap: the max traced the texel staircase of a low blocker's footprint (jagged blocks of shade by a lounger's wheel and leg)
  float shadowNear( vec3 q, vec3 k, float e ) { return dot( k, clamp( 2.0 - mix( vec3( 1.0 ), q, vec3( greaterThan( q, vec3( 0.0 ) ) ) ) / e, 0.0, 1.0 ) ); }
` + P.slice(k, m) + `
  // A lamp's lookup. Its shadow is five views from the lamp, cube style, in its own 1536 x 1152 block of one atlas (lights.js lampViews):
  // shadowCoord is the point in the lamp's own space (z along its axis, negative ahead; w its reach), lampAtlasBlock the block's index.
  // The view is the point's dominant axis: ahead, a 768 x 768 cell; to a side, a 768 x 384 cell holding the half toward the axis (a cone is
  // at most 1.45 rad). 378 texels per unit of tangent (768 per 90 degrees, 0.26 cm a metre) with a 6-texel guard band past each seam, so the
  // kernel never reads a neighbour's cell. The one 166 degree 1024 map before stepped 5 cm a texel 3 m out: teeth on every lamp shadow's edge.
  // The kernel: the hardware's depth compare, bilinear, as 16 fetches over 8 x 8 texels weighted as a 7-texel box (of a texel staircase along
  // an edge it keeps nothing of period 7 or 3.5, 0.14 of 8; the 7-texel tent before it kept 0.58 of 8). Lamps are area sources: the soft band is right.
  // The receiver's own plane: lampN, its geometric normal in the lamp's space (set by the caller, inside the lamp's branch; 0: none). Along a plane
  // N.x = k, 1 / d is linear in a view's texels, so the stored depth is too. The compare is loosened by the plane's rise toward the lamp over the
  // kernel's 4 texels, at most 30 cm: a floor's own back face a centimetre under it (the courts' painted panels and lines, 1 cm boxes) read nearer
  // than the point in the taps toward the lamp at a grazing angle, and the court's flood lit its floor a fifth darker than its stand-in. Was tried:
  // the plane from screen derivatives for all nine lamps on every pixel (0.4 to 1.1 ms of the scene pass); per tap (no cheaper to compile than this)
  vec3 lampN = vec3( 0.0 );
  float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float lampAtlasBlock, vec4 shadowCoord ) {
    float shadow = 0.0;
    vec3 p = shadowCoord.xyz, a = abs( p ), N = lampN; float d; vec2 c, g; // d: distance along the view's axis; c: texels into the lamp's block; g: the plane's 1 / d a texel, times k
    if ( - p.z >= max( a.x, a.y ) ) { d = - p.z; c = 384.0 + 378.0 * p.xy / d; g = N.xy; }
    else if ( a.x >= a.y ) { d = a.x; c = vec2( 1152.0 + 378.0 * sign( p.x ) * p.y / d, ( p.x > 0.0 ? 0.0 : 384.0 ) - 378.0 * p.z / d ); g = vec2( sign( p.x ) * N.y, - N.z ); }
    else { d = a.y; c = vec2( ( p.y > 0.0 ? 384.0 : 1152.0 ) - 378.0 * sign( p.y ) * p.x / d, 768.0 - 378.0 * p.z / d ); g = vec2( - sign( p.y ) * N.x, - N.z ); }
    float f = shadowCoord.w, z = f * ( d - ${LAMP_NEAR.toFixed(2)} ) / ( ( f - ${LAMP_NEAR.toFixed(2)} ) * d ) + shadowBias; // the depth the view's camera stores there
    float A = ${LAMP_NEAR.toFixed(2)} * f / ( f - ${LAMP_NEAR.toFixed(2)} ), k = dot( N, p ), K = 0.3 * A / ( d * d ); // K: 30 cm of stored depth at d
    z -= abs( k ) > 1e-4 ? min( 4.0 * A * ( abs( g.x ) + abs( g.y ) ) / ( 378.0 * abs( k ) ), K ) : 0.0; // the plane's rise toward the lamp over the kernel's 4 texels
    if ( p.z < 0.0 && z <= 1.0 ) {
      float r = floor( lampAtlasBlock / 3.0 + 0.1 );
      vec2 t = vec2( 1.0 ) / vec2( ${LAMP_ATLAS.join('.0, ')}.0 ), q = vec2( lampAtlasBlock - 3.0 * r, r ) * vec2( 1536.0, 1152.0 ) + c + 0.5, b = floor( q ), s = q - b;
      vec2 w0 = 2.0 - s, w1 = vec2( 2.0 ), w2 = vec2( 2.0 ), w3 = 1.0 + s; // each axis's weights, summing to 7
      vec2 o0 = ( 1.0 / w0 - 3.0 ) * t, o1 = vec2( -0.5 ) * t, o2 = vec2( 1.5 ) * t, o3 = ( s / w3 + 3.0 ) * t; b = ( b - 0.5 ) * t;
      #define LAMP_TAP( x, y ) textureLod( shadowMap, vec3( b + vec2( x, y ), z ), 0.0 )
      #define LAMP_ROW( y ) ( w0.x * LAMP_TAP( o0.x, y ) + w1.x * LAMP_TAP( o1.x, y ) + w2.x * LAMP_TAP( o2.x, y ) + w3.x * LAMP_TAP( o3.x, y ) )
      shadow = ( w0.y * LAMP_ROW( o0.y ) + w1.y * LAMP_ROW( o1.y ) + w2.y * LAMP_ROW( o2.y ) + w3.y * LAMP_ROW( o3.y ) ) / 49.0;
      #undef LAMP_TAP
      #undef LAMP_ROW
    }
    return mix( 1.0, shadow, shadowIntensity );
  }
  vec2 shadowDz = vec2( 0.0 ); // stored depth per uv along the receiver's own plane, set before the sun's lookup in lights_fragment_begin
  vec2 shadowGrad( vec4 c ) { vec3 p = c.xyz / c.w, a = dFdx( p ), b = dFdy( p ); float d = a.x * b.y - b.x * a.y;
    return abs( d ) > 1e-20 ? vec2( b.y * a.z - a.y * b.z, a.x * b.z - b.x * a.z ) / d : vec2( 0.0 ); }
` + P.slice(k, m).replaceAll('shadowRadius', 'sunDepthPerMetre').replace('float getShadow( sampler2D shadowMap,', 'float getSunShadow( sampler2D shadowMap, sampler2D nearMap, bool nr,')
  // (SUN1, opt-in: the cenote's leaves) one raw tap, no filter and no contact rule: a leaf a few pixels across loses a shadow's edge in its own dapple
  .replace('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', '#elif defined( SHADOWMAP_TYPE_PCF_SOFT ) && defined( SUN1 )\n      shadow = step( shadowCoord.z, nr ? textureLod( nearMap, shadowCoord.xy, 0.0 ).r : textureLod( shadowMap, shadowCoord.xy, 0.0 ).r );\n    #elif defined( SHADOWMAP_TYPE_PCF_SOFT )').replace(`/*fetch*/${fetch('shadowMap')}`, `if ( nr ) ${fetch('nearMap')} else ${fetch('shadowMap')} // one copy of the lookup for both maps (sky.js near map): as two calls, inlined, the scene compiled a tenth slower`).replace('/*contact*/', `float e = 0.1 * sunDepthPerMetre / ( shadowCoord.w * shadowCoord.w ); vec2 dz = shadowDz * texelSize; vec3 pa = z + dz.x * ax, pb = z + dz.x * bx; // the receiver's plane at each tap of a row
      ${R.map(r => `vec3 qa${r} = pa + dz.y * ${DY(r)} - da${r}, qb${r} = pb + dz.y * ${DY(r)} - db${r};`).join(' ')}
      float c = clamp( 0.16 * ( ${R.map(r => `shadowNear( qa${r}, wxa * ${WY(r)}, e ) + shadowNear( qb${r}, wxb * ${WY(r)}, e )`).join(' + ')} ), 0.0, 1.0 ); // whole when a quarter of the window's weight (25) sees one
      ${R.map(r => `ra${r} *= 1.0 - c * clamp( 2.0 - ( da${r} - z ) / e, 0.0, 1.0 ); rb${r} *= 1.0 - c * clamp( 2.0 - ( db${r} - z ) / e, 0.0, 1.0 );`).join('\n      ')}`) + P.slice(m); }
// The lamps' shadows as one depth texture, read with the hardware's compare (getShadow above; lights.js draws every lamp's views into its own block of it):
// one texture unit for all nine. three's own spotShadowMap is no longer read, so it takes none. Every lit program's uniforms are cloned from a ShaderLib
// entry, or for a ShaderMaterial with lights merged from UniformsLib.lights (three throws on a lit one without it): both carry lampShadowMap from here.
const lampDepth = Object.assign(new THREE.DepthTexture(...LAMP_ATLAS), { compareFunction: THREE.LessEqualCompare, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
for (const u of [THREE.UniformsLib.lights, ...Object.values(THREE.ShaderLib).map(s => s.uniforms)]) if (u.spotShadowMap) Object.assign(u, { lampShadowMap: { value: lampDepth }, sunNearMap: { value: [sunNearDepth] }, sunNearAt: { value: sunNear.at }, sunNearMax: { value: sunNear.max } });
THREE.ShaderChunk.shadowmask_pars_fragment = THREE.ShaderChunk.shadowmask_pars_fragment.replace('getShadow( spotShadowMap[ i ]', 'getShadow( lampShadowMap').replace('spotLight.shadowRadius', 'spotLight.lampAtlasBlock');
// Contact. Casters draw their back faces, so inside a solid reads lit: where a floor meets a wall's shaded foot, the taps that fell inside the
// wall saw its back face just behind the floor and counted lit, a sawtooth of light along the joint (the lido loggia's end wall). A tap that
// sees a back face less than 10 cm behind the point (fading out by 20), while another tap sees one less than 10 cm in front of the receiver's
// own plane there, is inside that blocker and counts shade. In front of the plane, not of the point: a lit face's own back face (a thin wall,
// a slab, lit at a grazing angle) is parallel to it and never in front (measured against the point it striped every grazing lit wall).
// e: 10 cm of stored depth, from the current orthographic shadow camera's depth range at w = 1.
// The sun only (getSunShadow): no lamp place showed the leak, and beside a wall sconce the rule darkened the wall.

// A lamp's or the sun's shadow lookup only where that light adds anything: inside its cone and reach (three's ternary was
// flattened by the compiler, so every pixel paid all ten) and on the side the surface faces (RE_Direct adds nothing there). The same picture.
for (const [map, sh, coord, sun] of [['spotShadowMap', 'spotLightShadow', 'vSpotLightCoord'], ['directionalShadowMap', 'directionalLightShadow', 'vDirectionalShadowCoord', 1]]) {
  const from = `directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( ${map}[ i ], ${sh}.shadowMapSize, ${sh}.shadowIntensity, ${sh}.shadowBias, ${sh}.shadowRadius, ${coord}[ i ] ) : 1.0;`;
  if (!THREE.ShaderChunk.lights_fragment_begin.includes(from)) throw new Error("three's lights_fragment_begin changed");
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(from, `
    ${sun ? `shadowDz = shadowGrad( ${coord}[ i ] ); // screen derivatives here, outside the branch
    #ifdef SUNREACH
      sunR = sunReach();
    #endif` : ''}
    if ( directLight.visible && receiveShadow && ( dot( geometryNormal, directLight.direction ) > 0.0
    #ifdef USE_CLEARCOAT
      || dot( geometryClearcoatNormal, directLight.direction ) > 0.0
    #endif
    ) ) ${sun ? `{
      #ifdef SUNREACH
        if ( ! sunR ) directLight.color = vec3( 0.0 ); else
      #endif
      { // the near map inside its drawn box (sunNearMax) and the sky's own map's frustum (outside that, shade: enclosed zones stay dark), the far one past it, both across the fade
      vec4 c = ${coord}[ i ]; vec2 n = c.xy * sunNearAt.xy + sunNearAt.zw, q = min( n, sunNearMax - n );
      float m = c.x >= 0.0 && c.x <= 1.0 && c.y >= 0.0 && c.y <= 1.0 ? clamp( ${(NEAR_M / FADE_M).toFixed(1)} * min( q.x, q.y ) - ${(NEAR_M / FADE_M * 6 / NEAR_T).toFixed(4)}, 0.0, 1.0 ) : 0.0; // 0 within 6 texels of its drawn rim: the kernel's taps stay inside
      #ifdef SUN1
        m = step( 0.5, m ); // one map, not both across the fade
      #endif
      vec2 dz = shadowDz; float t = 0.0;
      for ( int j = 0; j < 2; j ++ ) { bool nr = j == 1; float w = nr ? m : 1.0 - m; if ( w > 0.0 ) { shadowDz = nr ? dz / sunNearAt.xy : dz;
        t += w * getSunShadow( ${map}[ i ], sunNearMap[ 0 ], nr, nr ? vec2( ${NEAR_T}.0 ) : ${sh}.shadowMapSize, ${sh}.shadowIntensity, ${sh}.shadowBias, ${sh}.sunDepthPerMetre, nr ? vec4( n, c.zw ) : c ); } }
      directLight.color *= t; } }` : `lampN = mat3( spotLightMatrix[ i ] ) * inverseTransformDirection( nonPerturbedNormal, viewMatrix ); directLight.color *= getShadow( lampShadowMap, ${sh}.shadowMapSize, ${sh}.shadowIntensity, ${sh}.shadowBias, ${sh}.lampAtlasBlock, ${coord}[ i ] );`}`);
}
// A lamp drawn with a glass (lights.js lampGlow: the glass's own luminance over the lamp's power, so it follows the lamp's fades) is never seen in
// a reflection brighter than that glass, as no mirror returns more than its source shows. As a point its GGX peak on a glossy face seen at a grazing
// angle ran a hundred times past the glass, and the bloom spread it over the whole picture (the lift's brass reveal flashed through every doorway).
// Only that peak is capped; the sheen below it, and every lamp without a glass given, are drawn exactly as before.
{ const L = THREE.ShaderChunk.lights_fragment_begin, a = '\tSpotLight spotLight;\n', r = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n\t}\n\t#pragma unroll_loop_end\n#endif\n#if ( NUM_DIR_LIGHTS > 0 )';
  // Ordinary surfaces receive no direct light from behind. Leaves and straw
  // transmit it, so retain their backlighting. Once the shadow is known, a
  // black light can also skip the full diffuse/specular evaluation.
  const spot = 'getSpotLightInfo( spotLight, geometryPosition, directLight );';
  if (!L.includes(a) || !L.includes(r) || !L.includes(spot)) throw new Error("three's lights_fragment_begin changed");
  THREE.ShaderChunk.lights_fragment_begin = L.replace(a, a + '\tvec3 lampS0;\n').replace(spot, spot + `
    #if defined( STANDARD ) && !defined( LEAF ) && !defined( STRAW )
    if ( directLight.visible && ( dot( geometryNormal, directLight.direction ) > 0.
      #ifdef USE_CLEARCOAT
        || dot( geometryClearcoatNormal, directLight.direction ) > 0.
      #endif
    ) ) {
    #endif
  `).replace(r, `#if defined( STANDARD ) && defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
\t\tif ( any( notEqual( directLight.color, vec3( 0. ) ) ) ) { lampS0 = reflectedLight.directSpecular;
\t\t#endif
\t\t${r.split('\n')[0]}
\t\t#if defined( STANDARD ) && defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
\t\tif ( spotLightShadow.lampGlow > 0.0 ) reflectedLight.directSpecular = lampS0 + min( reflectedLight.directSpecular - lampS0, spotLight.color * spotLightShadow.lampGlow ); }
    #endif
    #if defined( STANDARD ) && !defined( LEAF ) && !defined( STRAW )
    }
\t\t#endif
${r.slice(r.indexOf('\n') + 1)}`); }

// (SUNREACH, opt-in: the cenote) where the zone's map of the sun's reach says it never gets here, the sun's light is not worked out at all (mat.js
// sunReach). A leaf keeps its light through from behind as before (facing away, the sun was never shadowed there)
{ const L = THREE.ShaderChunk.lights_fragment_begin, i = L.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), R = 'RE_Direct( directLight, geometryPosition', j = L.indexOf(R, i);
  if (i < 0 || j < 0) throw new Error("three's lights_fragment_begin changed");
  THREE.ShaderChunk.lights_fragment_begin = L.slice(0, j) + '\n#if defined( SUNREACH ) && ! defined( LEAF )\nif ( sunR )\n#endif\n' + L.slice(j); }

export { sunNear, NEAR_M, lampDepth, LAMP_ATLAS, LAMP_NEAR };
