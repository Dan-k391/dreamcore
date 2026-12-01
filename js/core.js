// Renderer, scene, camera, the constants and small helpers everything shares, and the zone registry every place registers into.
import * as THREE from 'three';

const LAMP_ATLAS = [4608, 3456], LAMP_NEAR = .5; // the lamps' shadow atlas: nine blocks of 1536 x 1152 (lights.js); a lamp view's near plane
// The sun's near map (sky.js): NEAR_T texels square over NEAR_M metres of ground round the feet, faded into the sky's own map over the last FADE_M.
// Its uniforms are shared by every program as an array and a plain object (three's uniform cloning copies those by reference; a render target's texture it drops)
const NEAR_T = 4096, NEAR_M = 16, FADE_M = 1;
const sunNear = { map: new THREE.WebGLRenderTarget(NEAR_T, NEAR_T, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), at: { x: 0, y: 0, z: -1, w: -1 } }; // at: its uv = the far map's * xy + zw (off: never inside)

// Anything outside a light's shadow frustum counts as shadowed instead of lit. The sun's shadow map then only has to
// cover the one hall it shines into; every enclosed zone is dark to it for free.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('float shadow = 1.0;', 'float shadow = 0.0;')
  .replace('unpackRGBAToDepth( texture2D( depths, uv ) )', 'unpackRGBAToDepth( textureLod( depths, uv, 0.0 ) )'); // no mips: the same texel, and no gradient, so the lookup can sit in a real branch
// The sun's soft lookup: 6 x 6 raw taps of RGBA-packed depth weighted as a 5-texel box (the end taps by the fraction inside it, so a tap enters and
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
      vec3 wxa = clamp( 3.0 - abs( ax ), 0.0, 1.0 ), wxb = clamp( 3.0 - abs( bx ), 0.0, 1.0 ), wya = clamp( 3.0 - abs( ay ), 0.0, 1.0 ), wyb = clamp( 3.0 - abs( by ), 0.0, 1.0 ); // a 5-texel box
      float z = shadowCoord.z;
      vec3 ${R.map(r => `da${r}, db${r}`).join(', ')};
      /*fetch*/${fetch('shadowMap')}
      ${R.map(r => `vec3 ra${r} = step( vec3( z ), da${r} ), rb${r} = step( vec3( z ), db${r} );`).join(' ')}
      /*contact*/
      shadow = ( ${R.map(r => `${WY(r)} * ( dot( wxa, ra${r} ) + dot( wxb, rb${r} ) )`).join(' + ')} ) / ( dot( wxa + wxb, vec3( 1.0 ) ) * dot( wya + wyb, vec3( 1.0 ) ) );
    ` + a.slice(j), k = P.indexOf('	float getShadow( sampler2D'), m = P.indexOf('	vec2 cubeToUV');
  if (k < 0 || m < k || !P.includes('uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];')) throw new Error("three's shadowmap_pars_fragment changed");
  // The sun's own copy of the lookup carries the contact rule (below). As one function with the lamps', each program's nine lamp lookups carried it too, and the scene compiled in twice the time
  if (!P.includes('uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];')) throw new Error("three's shadowmap_pars_fragment changed");
  THREE.ShaderChunk.shadowmap_pars_fragment = P.slice(0, k).replace('uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];', 'uniform sampler2DShadow lampShadowMap;')
    .replace('uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];', '$& uniform sampler2D sunNearMap[ 1 ]; uniform vec4 sunNearAt;') + `
  #define SHADOW_TAP( S, x, y ) unpackRGBAToDepth( textureLod( S, uv + vec2( x, y ) * texelSize, 0.0 ) )
  // how much of a row's taps, by their weights k, show a back face just in front of the receiver's plane (contact, below): each 1 within e, 0 by 2 e.
  // Summed, not the most sure tap: the max traced the texel staircase of a low blocker's footprint (jagged blocks of shade by a lounger's wheel and leg)
  float shadowNear( vec3 q, vec3 k, float e ) { return dot( k, clamp( 2.0 - mix( vec3( 1.0 ), q, vec3( greaterThan( q, vec3( 0.0 ) ) ) ) / e, 0.0, 1.0 ) ); }
` + P.slice(k, m) + `
  // A lamp's lookup. Its shadow is five views from the lamp, cube style, in its own 1536 x 1152 block of one atlas (lights.js lampViews):
  // shadowCoord is the point in the lamp's own space (z along its axis, negative ahead; w its reach), shadowRadius the block's index.
  // The view is the point's dominant axis: ahead, a 768 x 768 cell; to a side, a 768 x 384 cell holding the half toward the axis (a cone is
  // at most 1.45 rad). 378 texels per unit of tangent (768 per 90 degrees, 0.26 cm a metre) with a 6-texel guard band past each seam, so the
  // kernel never reads a neighbour's cell. The one 166 degree 1024 map before stepped 5 cm a texel 3 m out: teeth on every lamp shadow's edge.
  // The kernel: the hardware's depth compare, bilinear, as 16 fetches over 8 x 8 texels weighted as a 7-texel box (of a texel staircase along
  // an edge it keeps nothing of period 7 or 3.5, 0.14 of 8; the 7-texel tent before it kept 0.58 of 8). Lamps are area sources: the soft band is right.
  float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    float shadow = 0.0;
    vec3 p = shadowCoord.xyz, a = abs( p ); float d; vec2 c; // d: distance along the view's axis; c: texels into the lamp's block
    if ( - p.z >= max( a.x, a.y ) ) { d = - p.z; c = 384.0 + 378.0 * p.xy / d; }
    else if ( a.x >= a.y ) { d = a.x; c = vec2( 1152.0 + 378.0 * sign( p.x ) * p.y / d, ( p.x > 0.0 ? 0.0 : 384.0 ) - 378.0 * p.z / d ); }
    else { d = a.y; c = vec2( ( p.y > 0.0 ? 384.0 : 1152.0 ) - 378.0 * sign( p.y ) * p.x / d, 768.0 - 378.0 * p.z / d ); }
    float f = shadowCoord.w, z = f * ( d - ${LAMP_NEAR.toFixed(2)} ) / ( ( f - ${LAMP_NEAR.toFixed(2)} ) * d ) + shadowBias; // the depth the view's camera stores there
    if ( p.z < 0.0 && z <= 1.0 ) {
      float r = floor( shadowRadius / 3.0 + 0.1 );
      vec2 t = vec2( 1.0 ) / vec2( ${LAMP_ATLAS.join('.0, ')}.0 ), q = vec2( shadowRadius - 3.0 * r, r ) * vec2( 1536.0, 1152.0 ) + c + 0.5, b = floor( q ), s = q - b;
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
` + P.slice(k, m).replace('float getShadow( sampler2D shadowMap,', 'float getSunShadow( sampler2D shadowMap, sampler2D nearMap, bool nr,').replace(`/*fetch*/${fetch('shadowMap')}`, `if ( nr ) ${fetch('nearMap')} else ${fetch('shadowMap')} // one copy of the lookup for both maps (sky.js near map): as two calls, inlined, the scene compiled a tenth slower`).replace('/*contact*/', `float e = 0.1 * shadowRadius / ( shadowCoord.w * shadowCoord.w ); vec2 dz = shadowDz * texelSize; vec3 pa = z + dz.x * ax, pb = z + dz.x * bx; // the receiver's plane at each tap of a row
      ${R.map(r => `vec3 qa${r} = pa + dz.y * ${DY(r)} - da${r}, qb${r} = pb + dz.y * ${DY(r)} - db${r};`).join(' ')}
      float c = clamp( 0.16 * ( ${R.map(r => `shadowNear( qa${r}, wxa * ${WY(r)}, e ) + shadowNear( qb${r}, wxb * ${WY(r)}, e )`).join(' + ')} ), 0.0, 1.0 ); // whole when a quarter of the window's weight (25) sees one
      ${R.map(r => `ra${r} *= 1.0 - c * clamp( 2.0 - ( da${r} - z ) / e, 0.0, 1.0 ); rb${r} *= 1.0 - c * clamp( 2.0 - ( db${r} - z ) / e, 0.0, 1.0 );`).join('\n      ')}`) + P.slice(m); }
// The lamps' shadows as one depth texture, read with the hardware's compare (getShadow above; lights.js draws every lamp's views into its own block of it):
// one texture unit for all nine. three's own spotShadowMap is no longer read, so it takes none. Every lit program's uniforms are cloned from a ShaderLib
// entry, or for a ShaderMaterial with lights merged from UniformsLib.lights (three throws on a lit one without it): both carry lampShadowMap from here.
const lampDepth = Object.assign(new THREE.DepthTexture(...LAMP_ATLAS), { compareFunction: THREE.LessEqualCompare, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
for (const u of [THREE.UniformsLib.lights, ...Object.values(THREE.ShaderLib).map(s => s.uniforms)]) if (u.spotShadowMap) Object.assign(u, { lampShadowMap: { value: lampDepth }, sunNearMap: { value: [sunNear.map.texture] }, sunNearAt: { value: sunNear.at } });
THREE.ShaderChunk.shadowmask_pars_fragment = THREE.ShaderChunk.shadowmask_pars_fragment.replace('getShadow( spotShadowMap[ i ]', 'getShadow( lampShadowMap');
// Contact. Casters draw their back faces, so inside a solid reads lit: where a floor meets a wall's shaded foot, the taps that fell inside the
// wall saw its back face just behind the floor and counted lit, a sawtooth of light along the joint (the lido loggia's end wall). A tap that
// sees a back face less than 10 cm behind the point (fading out by 20), while another tap sees one less than 10 cm in front of the receiver's
// own plane there, is inside that blocker and counts shade. In front of the plane, not of the point: a lit face's own back face (a thin wall,
// a slab, lit at a grazing angle) is parallel to it and never in front (measured against the point it striped every grazing lit wall).
// e: 10 cm of stored depth, from shadow.radius, which this lookup does not use as a radius: the depth per metre at w = 1 (sky.js aim).
// The sun only (getSunShadow): no lamp place showed the leak, and beside a wall sconce the rule darkened the wall.

// A lamp's or the sun's shadow lookup only where that light adds anything: inside its cone and reach (three's ternary was
// flattened by the compiler, so every pixel paid all ten) and on the side the surface faces (RE_Direct adds nothing there). The same picture.
for (const [map, sh, coord, sun] of [['spotShadowMap', 'spotLightShadow', 'vSpotLightCoord'], ['directionalShadowMap', 'directionalLightShadow', 'vDirectionalShadowCoord', 1]]) {
  const from = `directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( ${map}[ i ], ${sh}.shadowMapSize, ${sh}.shadowIntensity, ${sh}.shadowBias, ${sh}.shadowRadius, ${coord}[ i ] ) : 1.0;`;
  if (!THREE.ShaderChunk.lights_fragment_begin.includes(from)) throw new Error("three's lights_fragment_begin changed");
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(from, `
    ${sun ? `shadowDz = shadowGrad( ${coord}[ i ] ); // screen derivatives here, outside the branch` : ''}
    if ( directLight.visible && receiveShadow && ( dot( geometryNormal, directLight.direction ) > 0.0 || dot( geometryClearcoatNormal, directLight.direction ) > 0.0 ) ) ${sun ? `{
      // the near map inside its box and the sky's own map's frustum (outside that, shade: enclosed zones stay dark), the far one past it, both across the fade
      vec4 c = ${coord}[ i ]; vec2 n = c.xy * sunNearAt.xy + sunNearAt.zw, q = min( n, 1.0 - n );
      float m = c.x >= 0.0 && c.x <= 1.0 && c.y >= 0.0 && c.y <= 1.0 ? clamp( ${(NEAR_M / FADE_M).toFixed(1)} * min( q.x, q.y ) - ${(NEAR_M / FADE_M * 6 / NEAR_T).toFixed(4)}, 0.0, 1.0 ) : 0.0; // 0 within 6 texels of its rim: the kernel's taps stay inside
      vec2 dz = shadowDz; float t = 0.0;
      for ( int j = 0; j < 2; j ++ ) { bool nr = j == 1; float w = nr ? m : 1.0 - m; if ( w > 0.0 ) { shadowDz = nr ? dz / sunNearAt.xy : dz;
        t += w * getSunShadow( ${map}[ i ], sunNearMap[ 0 ], nr, nr ? vec2( ${NEAR_T}.0 ) : ${sh}.shadowMapSize, ${sh}.shadowIntensity, ${sh}.shadowBias, ${sh}.shadowRadius, nr ? vec4( n, c.zw ) : c ); } }
      directLight.color *= t; }` : `directLight.color *= getShadow( lampShadowMap, ${sh}.shadowMapSize, ${sh}.shadowIntensity, ${sh}.shadowBias, ${sh}.shadowRadius, ${coord}[ i ] );`}`);
}

const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // static level: a shadow map is re-rendered only when its light moves
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, 1, .08, 5000);
const spawn = location.hash.slice(1).split(',').map(Number), spawned = spawn.length > 1 && spawn.every(isFinite); // optional #x,z,yaw,pitch: start anywhere (used for stage photos)
camera.position.set(spawned ? spawn[0] : 1.9, 1.62, spawned ? spawn[1] : 20);
if (spawned) camera.rotation.set(spawn[3] || 0, spawn[2] || 0, 0, 'YXZ');
const uTime = { value: 0 }, V = (x, y, z) => new THREE.Vector3(x, y, z), sunDir = V(0, 1, 0);
const quadVS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
// The one clipping plane every program is built with: js/portals.js moves it onto a portal's far plane while drawing what is seen through
// it, and everywhere else it clips nothing. Set, and one render made, before anything compiles (compile() takes the clipping state of the
// last render), so no program is ever built twice for it. Clipped in hardware (gl_ClipDistance) where the GPU can: three's own clipping
// discards in the fragment shader, and a shader that may discard loses the early depth test, which tripled the scene pass everywhere.
// So every material takes the clip-distance extension (a getter on the prototype: ShaderMaterials set their own, the setter keeps it on)
// and the fragment test is gone; without the extension three's discard stays (correct, slower).
const clipHW = renderer.extensions.get('WEBGL_clip_cull_distance');
if (clipHW) {
  renderer.getContext().enable(clipHW.CLIP_DISTANCE0_WEBGL); // three writes gl_ClipDistance but never switches it on
  Object.defineProperty(THREE.Material.prototype, 'extensions', { configurable: true,
    get() { return this._ext ||= { clipCullDistance: true, multiDraw: false }; }, set(v) { this._ext = Object.assign(v, { clipCullDistance: true }); } });
  const C = THREE.ShaderChunk;
  C.clipping_planes_pars_vertex += `
#if NUM_CLIPPING_PLANES > 0 && defined( USE_CLIP_DISTANCE )
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`;
  C.clipping_planes_vertex += `
#if NUM_CLIPPING_PLANES > 0 && defined( USE_CLIP_DISTANCE )
	gl_ClipDistance[ 0 ] = clippingPlanes[ 0 ].w - dot( - mvPosition.xyz, clippingPlanes[ 0 ].xyz );
#endif`;
  C.clipping_planes_fragment = '';
}
const clip = new THREE.Plane(V(0, 1, 0), 1e6); renderer.clippingPlanes = [clip]; renderer.render(new THREE.Scene(), camera);
const H = 2.7, PH = 5, WY = -0.12; // backrooms ceiling, pool hall ceiling, water level (shared by every pool)

// ---------- zones: each has its own materials, ambient probe, exposure, fog, grade and room tone ----------
const warm = { grp: 'b', k: 1.2, exp: .36, fog: [.55, .45, .2, .002], tint: [1.02, 1, .96], sat: 1, bloom: .3, shaft: 0, hum: 1, water: 0, wet: .15 };
const dark = { step: 'tile', grp: 'd', k: .6, fog: [.006, .02, .018, .004], tint: [1, 1, .98], sat: 1, shaft: 0, hum: 0, water: 1, band: 1.15, bandCol: [.05, .3, .28] };
const dry = { step: 'tile', hum: 0, water: 0, shaft: 0, sat: 1, tint: [1, 1, 1] };
// beyond the backrooms and pools. step: footstep sound; sky: which sky and sun it lives under (see skies); wade: a floor below 0 slows you, as water does
const zones = {}; // id -> zone, in the order the places register them (see level.js)
const defZone = (id, z) => zones[id] = Object.assign(z, { id, mats: [], fog: new THREE.Vector4(...z.fog), tint: V(...z.tint), probe: V(...(z.probe || [(z.box[0] + z.box[2]) / 2, 1.4, (z.box[1] + z.box[3]) / 2])) });
const inR = (x, z, x1, z1, x2, z2) => x > x1 && x < x2 && z > z1 && z < z2;

export { sunNear, NEAR_M, lampDepth, LAMP_ATLAS, LAMP_NEAR, clip, renderer, scene, camera, uTime, V, sunDir, quadVS, H, PH, WY, warm, dark, dry, zones, defZone, inR };
