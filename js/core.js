// Renderer, scene, camera, the constants and small helpers everything shares, and the zone registry every place registers into.
import * as THREE from 'three';

// Anything outside a light's shadow frustum counts as shadowed instead of lit. The sun's shadow map then only has to
// cover the one hall it shines into; every enclosed zone is dark to it for free.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('float shadow = 1.0;', 'float shadow = 0.0;')
  .replace('unpackRGBAToDepth( texture2D( depths, uv ) )', 'unpackRGBAToDepth( textureLod( depths, uv, 0.0 ) )'); // no mips: the same texel, and no gradient, so the lookup can sit in a real branch
// The sun's soft lookup: 6 x 6 raw taps of RGBA-packed depth weighted by a Gaussian of standard deviation 1 texel, less its value 3 texels out
// (so a tap enters and leaves the window at weight 0: no steps), sigma 0.96 overall. The 16-tap cubic B-spline before it (sigma 0.58) kept two thirds
// of a texel staircase of period 4 along an edge (scalloped lounger shadows on the lido paving); this keeps 0.3, and nothing of periods 2 and 3.
// Raw taps, not the hardware's compare, for the contact rule below. Lamps: getShadow( sampler2DShadow ) further down.
{ const a = THREE.ShaderChunk.shadowmap_pars_fragment, i = a.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), j = a.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
  if (i < 0 || j < i) throw new Error("three's shadowmap_pars_fragment changed");
  // the 36 taps and the sums written out, no loop and no indexed write: with a mat4 filled in a loop the driver took two minutes to compile the scene's programs
  const R = [0, 1, 2, 3, 4, 5], Y = r => (r - 2).toFixed(1), WY = r => r < 3 ? `wya.${'xyz'[r]}` : `wyb.${'xyz'[r - 3]}`, DY = r => r < 3 ? `ay.${'xyz'[r]}` : `by.${'xyz'[r - 3]}`;
  const P = a.slice(0, i) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 texelSize = vec2( 1.0 ) / shadowMapSize, f = fract( shadowCoord.xy * shadowMapSize + 0.5 ), uv = shadowCoord.xy - f * texelSize;
      vec3 ax = vec3( -2.0, -1.0, 0.0 ) - f.x, bx = vec3( 1.0, 2.0, 3.0 ) - f.x, ay = vec3( -2.0, -1.0, 0.0 ) - f.y, by = vec3( 1.0, 2.0, 3.0 ) - f.y; // each tap's distance in texels
      vec3 wxa = exp( -0.5 * ax * ax ) - 0.011109, wxb = exp( -0.5 * bx * bx ) - 0.011109, wya = exp( -0.5 * ay * ay ) - 0.011109, wyb = exp( -0.5 * by * by ) - 0.011109; // exp( -4.5 )
      float z = shadowCoord.z;
      ${R.map(r => `vec3 da${r} = vec3( SHADOW_TAP( -2.0, ${Y(r)} ), SHADOW_TAP( -1.0, ${Y(r)} ), SHADOW_TAP( 0.0, ${Y(r)} ) ), db${r} = vec3( SHADOW_TAP( 1.0, ${Y(r)} ), SHADOW_TAP( 2.0, ${Y(r)} ), SHADOW_TAP( 3.0, ${Y(r)} ) );
      vec3 ra${r} = step( vec3( z ), da${r} ), rb${r} = step( vec3( z ), db${r} );`).join('\n      ')}
      /*contact*/
      shadow = ( ${R.map(r => `${WY(r)} * ( dot( wxa, ra${r} ) + dot( wxb, rb${r} ) )`).join(' + ')} ) / ( dot( wxa + wxb, vec3( 1.0 ) ) * dot( wya + wyb, vec3( 1.0 ) ) );
    ` + a.slice(j), k = P.indexOf('	float getShadow( sampler2D'), m = P.indexOf('	vec2 cubeToUV');
  if (k < 0 || m < k || !P.includes('uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];')) throw new Error("three's shadowmap_pars_fragment changed");
  // The sun's own copy of the lookup carries the contact rule (below). As one function with the lamps', each program's nine lamp lookups carried it too, and the scene compiled in twice the time
  THREE.ShaderChunk.shadowmap_pars_fragment = P.slice(0, k).replace('uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];', 'uniform sampler2DShadow lampShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];') + `
  #define SHADOW_TAP( x, y ) unpackRGBAToDepth( textureLod( shadowMap, uv + vec2( x, y ) * texelSize, 0.0 ) )
  // how surely a row's taps show a back face just in front of the receiver's plane (contact, below): 1 within e, 0 by 2 e, times the tap's own weight k, so a tap
  // entering the window counts for nothing at first (taken whole, the rule switched on a texel at a time: hard square blocks of shade beside a lounger's wheel)
  float shadowNear( vec3 q, vec3 k, float e ) { vec3 s = min( k, vec3( 1.0 ) ) * clamp( 2.0 - mix( vec3( 1.0 ), q, vec3( greaterThan( q, vec3( 0.0 ) ) ) ) / e, 0.0, 1.0 ); return max( s.x, max( s.y, s.z ) ); }
` + P.slice(k, m) + `
  // A lamp's lookup: the hardware's depth compare, bilinear (lampDepth, below), in Castano's 16-fetch tent over 8 x 8 texels (a 7-texel tent;
  // sigma 1.32 texels; of a texel staircase along an edge it keeps nothing of period 2 or 3, 0.09 of 4, 0.23 of 5, 0.58 of 8): the 16 raw taps
  // before it (sigma 0.58: 0.66 of period 4) drew a lamp's 1024 map (5 cm a texel 3 m out) as a sawtooth on the walls. Lamps are area sources:
  // the soft band is right for them. A staircase of long period (an edge nearly along the map's axes) stays as a gentle wave a texel across.
  // 9 fetches (the 5-texel tent, sigma 1.15) left that wave plainly on the backrooms wall under a lamp's post.
  float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    float shadow = 0.0;
    shadowCoord.xyz /= shadowCoord.w; shadowCoord.z += shadowBias;
    if ( shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0 && shadowCoord.z <= 1.0 ) {
      vec2 t = vec2( 1.0 ) / shadowMapSize, p = shadowCoord.xy * shadowMapSize + 0.5, b = floor( p ), s = p - b;
      vec2 w0 = 6.0 - 5.0 * s, w1 = 28.0 - 11.0 * s, w2 = 17.0 + 11.0 * s, w3 = 1.0 + 5.0 * s; // each axis's weights, summing to 52
      vec2 o0 = ( ( 5.0 - 4.0 * s ) / w0 - 3.0 ) * t, o1 = ( ( 16.0 - 4.0 * s ) / w1 - 1.0 ) * t, o2 = ( ( 5.0 + 7.0 * s ) / w2 + 1.0 ) * t, o3 = ( s / w3 + 3.0 ) * t; b = ( b - 0.5 ) * t;
      #define LAMP_TAP( x, y ) textureLod( shadowMap, vec3( b + vec2( x, y ), shadowCoord.z ), 0.0 )
      #define LAMP_ROW( y ) ( w0.x * LAMP_TAP( o0.x, y ) + w1.x * LAMP_TAP( o1.x, y ) + w2.x * LAMP_TAP( o2.x, y ) + w3.x * LAMP_TAP( o3.x, y ) )
      shadow = ( w0.y * LAMP_ROW( o0.y ) + w1.y * LAMP_ROW( o1.y ) + w2.y * LAMP_ROW( o2.y ) + w3.y * LAMP_ROW( o3.y ) ) / 2704.0;
      #undef LAMP_TAP
      #undef LAMP_ROW
    }
    return mix( 1.0, shadow, shadowIntensity );
  }
  vec2 shadowDz = vec2( 0.0 ); // stored depth per uv along the receiver's own plane, set before the sun's lookup in lights_fragment_begin
  vec2 shadowGrad( vec4 c ) { vec3 p = c.xyz / c.w, a = dFdx( p ), b = dFdy( p ); float d = a.x * b.y - b.x * a.y;
    return abs( d ) > 1e-20 ? vec2( b.y * a.z - a.y * b.z, a.x * b.z - b.x * a.z ) / d : vec2( 0.0 ); }
` + P.slice(k, m).replace('float getShadow(', 'float getSunShadow(').replace('/*contact*/', `float e = 0.1 * shadowRadius / ( shadowCoord.w * shadowCoord.w ); vec2 dz = shadowDz * texelSize; vec3 pa = z + dz.x * ax, pb = z + dz.x * bx; // the receiver's plane at each tap of a row
      ${R.map(r => `vec3 qa${r} = pa + dz.y * ${DY(r)} - da${r}, qb${r} = pb + dz.y * ${DY(r)} - db${r};`).join(' ')}
      float c = ${R.map(r => `max( shadowNear( qa${r}, 8.0 * wxa * ${WY(r)}, e ), shadowNear( qb${r}, 8.0 * wxb * ${WY(r)}, e ) )`).reduce((x, y) => `max( ${x}, ${y} )`)};
      ${R.map(r => `ra${r} *= 1.0 - c * clamp( 2.0 - ( da${r} - z ) / e, 0.0, 1.0 ); rb${r} *= 1.0 - c * clamp( 2.0 - ( db${r} - z ) / e, 0.0, 1.0 );`).join('\n      ')}`) + P.slice(m); }
// The lamps' maps as depth textures, read with the hardware's compare (getShadow above; lights.js attaches one to each lamp's shadow target, in the
// order of its lamps, which is the order three gives their shadow coordinates: all nine are shadowed spot lights on layer 0, added in that order).
// three's own spotShadowMap is no longer read, so it takes no texture unit. Every lit program's uniforms are cloned from a ShaderLib entry, or for a
// ShaderMaterial with lights merged from UniformsLib.lights (three throws on a lit one without it): both carry lampShadowMap from here.
const lampDepth = Array.from({ length: 9 }, () => Object.assign(new THREE.DepthTexture(1024, 1024), { compareFunction: THREE.LessEqualCompare, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
for (const u of [THREE.UniformsLib.lights, ...Object.values(THREE.ShaderLib).map(s => s.uniforms)]) if (u.spotShadowMap) u.lampShadowMap = { value: lampDepth };
THREE.ShaderChunk.shadowmask_pars_fragment = THREE.ShaderChunk.shadowmask_pars_fragment.replace('getShadow( spotShadowMap[ i ]', 'getShadow( lampShadowMap[ i ]');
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
    if ( directLight.visible && receiveShadow && ( dot( geometryNormal, directLight.direction ) > 0.0 || dot( geometryClearcoatNormal, directLight.direction ) > 0.0 ) ) directLight.color *= ${sun ? 'getSunShadow' : 'getShadow'}( ${sun ? map : 'lampShadowMap'}[ i ], ${sh}.shadowMapSize, ${sh}.shadowIntensity, ${sh}.shadowBias, ${sh}.shadowRadius, ${coord}[ i ] );`);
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

export { lampDepth, clip, renderer, scene, camera, uTime, V, sunDir, quadVS, H, PH, WY, warm, dark, dry, zones, defZone, inR };
