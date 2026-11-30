// Renderer, scene, camera, the constants and small helpers everything shares, and the zone registry every place registers into.
import * as THREE from 'three';

// Anything outside a light's shadow frustum counts as shadowed instead of lit. The sun's shadow map then only has to
// cover the one hall it shines into; every enclosed zone is dark to it for free.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('float shadow = 1.0;', 'float shadow = 0.0;')
  .replace('unpackRGBAToDepth( texture2D( depths, uv ) )', 'unpackRGBAToDepth( textureLod( depths, uv, 0.0 ) )'); // no mips: the same texel, and no gradient, so the lookup can sit in a real branch
// The soft lookup's 16 taps weighted by a cubic B-spline instead of three's 3-texel box: the box's piecewise-linear ramp drew the texel grid as stair steps
// and spread an edge over 3 texels (where the low sun grazes the pool floor, a texel is 2.4 times longer, so a ring's shadow was a blurred staircase); the spline is smooth and about 1.4 times narrower, at the same 16 taps
{ const a = THREE.ShaderChunk.shadowmap_pars_fragment, i = a.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), j = a.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
  if (i < 0 || j < i) throw new Error("three's shadowmap_pars_fragment changed");
  // the 16 taps and the sums written out, no loop and no indexed write: with a mat4 filled in a loop the driver took two minutes to compile the scene's programs
  const P = a.slice(0, i) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 texelSize = vec2( 1.0 ) / shadowMapSize, f = fract( shadowCoord.xy * shadowMapSize + 0.5 ), uv = shadowCoord.xy - f * texelSize, g = 1.0 - f;
      vec4 wx = vec4( g.x * g.x * g.x, 4.0 + f.x * f.x * ( 3.0 * f.x - 6.0 ), 1.0 + 3.0 * f.x * ( 1.0 + f.x * g.x ), f.x * f.x * f.x ) / 6.0;
      vec4 wy = vec4( g.y * g.y * g.y, 4.0 + f.y * f.y * ( 3.0 * f.y - 6.0 ), 1.0 + 3.0 * f.y * ( 1.0 + f.y * g.y ), f.y * f.y * f.y ) / 6.0;
      float z = shadowCoord.z; vec4 d0 = SHADOW_ROW( -1.0 ), d1 = SHADOW_ROW( 0.0 ), d2 = SHADOW_ROW( 1.0 ), d3 = SHADOW_ROW( 2.0 );
      vec4 r0 = step( vec4( z ), d0 ), r1 = step( vec4( z ), d1 ), r2 = step( vec4( z ), d2 ), r3 = step( vec4( z ), d3 );
      /*contact*/
      shadow = wy.x * dot( wx, r0 ) + wy.y * dot( wx, r1 ) + wy.z * dot( wx, r2 ) + wy.w * dot( wx, r3 );
    ` + a.slice(j), k = P.indexOf('	float getShadow( sampler2D'), m = P.indexOf('	vec2 cubeToUV');
  if (k < 0 || m < k) throw new Error("three's shadowmap_pars_fragment changed");
  // The sun's own copy of the lookup carries the contact rule (below). As one function with the lamps', each program's nine lamp lookups carried it too, and the scene compiled in twice the time
  THREE.ShaderChunk.shadowmap_pars_fragment = P.slice(0, k) + `
  #define SHADOW_TAP( x, y ) unpackRGBAToDepth( textureLod( shadowMap, uv + vec2( x, y ) * texelSize, 0.0 ) )
  #define SHADOW_ROW( y ) vec4( SHADOW_TAP( -1.0, y ), SHADOW_TAP( 0.0, y ), SHADOW_TAP( 1.0, y ), SHADOW_TAP( 2.0, y ) )
  #define SHADOW_GAP( q ) min( min( q.x > 0.0 ? q.x : 1.0, q.y > 0.0 ? q.y : 1.0 ), min( q.z > 0.0 ? q.z : 1.0, q.w > 0.0 ? q.w : 1.0 ) )
` + P.slice(k, m) + `
  vec2 shadowDz = vec2( 0.0 ); // stored depth per uv along the receiver's own plane, set before the sun's lookup in lights_fragment_begin
  vec2 shadowGrad( vec4 c ) { vec3 p = c.xyz / c.w, a = dFdx( p ), b = dFdy( p ); float d = a.x * b.y - b.x * a.y;
    return abs( d ) > 1e-20 ? vec2( b.y * a.z - a.y * b.z, a.x * b.z - b.x * a.z ) / d : vec2( 0.0 ); }
` + P.slice(k, m).replace('float getShadow(', 'float getSunShadow(').replace('/*contact*/', `float e = 0.1 * shadowRadius / ( shadowCoord.w * shadowCoord.w ), py = shadowDz.y * texelSize.y; vec4 px = z + shadowDz.x * texelSize.x * ( vec4( -1.0, 0.0, 1.0, 2.0 ) - f.x ); // the receiver's plane at each tap of a row
      vec4 q0 = px + py * ( -1.0 - f.y ) - d0, q1 = px - py * f.y - d1, q2 = px + py * ( 1.0 - f.y ) - d2, q3 = px + py * ( 2.0 - f.y ) - d3;
      float c = clamp( 2.0 - min( min( SHADOW_GAP( q0 ), SHADOW_GAP( q1 ) ), min( SHADOW_GAP( q2 ), SHADOW_GAP( q3 ) ) ) / e, 0.0, 1.0 );
      r0 *= 1.0 - c * clamp( 2.0 - ( d0 - z ) / e, 0.0, 1.0 ); r1 *= 1.0 - c * clamp( 2.0 - ( d1 - z ) / e, 0.0, 1.0 ); r2 *= 1.0 - c * clamp( 2.0 - ( d2 - z ) / e, 0.0, 1.0 ); r3 *= 1.0 - c * clamp( 2.0 - ( d3 - z ) / e, 0.0, 1.0 );`) + P.slice(m); }
// Contact. Casters draw their back faces, so inside a solid reads lit: where a floor meets a wall's shaded foot, the taps that fell inside the
// wall saw its back face just behind the floor and counted lit, a sawtooth of light along the joint (the lido loggia's end wall). A tap that
// sees a back face less than 10 cm behind the point (fading out by 20), while another tap sees one less than 10 cm in front of the receiver's
// own plane there, is inside that blocker and counts shade. In front of the plane, not of the point: a lit face's own back face (a thin wall,
// a slab, lit at a grazing angle) is parallel to it and never in front (measured against the point it striped every grazing lit wall).
// e: 10 cm of stored depth, from shadow.radius, which this lookup does not use as a radius: the depth per metre at w = 1 (sky.js aim).
// The sun only (getSunShadow): no lamp place showed the leak, and beside a wall sconce the rule darkened the wall.

// A lamp's or the sun's 16-tap shadow lookup only where that light adds anything: inside its cone and reach (three's ternary was
// flattened by the compiler, so every pixel paid all ten) and on the side the surface faces (RE_Direct adds nothing there). The same picture.
for (const [map, sh, coord, sun] of [['spotShadowMap', 'spotLightShadow', 'vSpotLightCoord'], ['directionalShadowMap', 'directionalLightShadow', 'vDirectionalShadowCoord', 1]]) {
  const from = `directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( ${map}[ i ], ${sh}.shadowMapSize, ${sh}.shadowIntensity, ${sh}.shadowBias, ${sh}.shadowRadius, ${coord}[ i ] ) : 1.0;`;
  if (!THREE.ShaderChunk.lights_fragment_begin.includes(from)) throw new Error("three's lights_fragment_begin changed");
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(from, `
    ${sun ? `shadowDz = shadowGrad( ${coord}[ i ] ); // screen derivatives here, outside the branch` : ''}
    if ( directLight.visible && receiveShadow && ( dot( geometryNormal, directLight.direction ) > 0.0 || dot( geometryClearcoatNormal, directLight.direction ) > 0.0 ) ) directLight.color *= ${sun ? 'getSunShadow' : 'getShadow'}( ${map}[ i ], ${sh}.shadowMapSize, ${sh}.shadowIntensity, ${sh}.shadowBias, ${sh}.shadowRadius, ${coord}[ i ] );`);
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

export { clip, renderer, scene, camera, uTime, V, sunDir, quadVS, H, PH, WY, warm, dark, dry, zones, defZone, inR };
