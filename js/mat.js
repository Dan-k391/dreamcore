// Materials more than one place uses, and the helpers places make their own with.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { scene, renderer, quadVS, uTime, uLod, V, WY, sunDir } from './core.js';
import { maxA, wn0, sets, LIB, libTex, detailTex } from './tex.js';
import { FIXTURE_BIN_AXIS, FIXTURE_BIN_WIDTH } from './fixture-bins.js';

// ---------- materials ----------
// Budget: 16 texture units. The lamps' shadow atlas + the sun's two maps (the sky's, the near one) leave 13: a library material uses 4 (its two maps, the shared detail, env; 5 with the fixture atlas,
// which also holds the indoor zones' ambient grids), pool tiles 5 (plus the pool's light picture; 6 with the atlas). Nothing may use more than 13.
const S = o => new THREE.MeshStandardMaterial(o);
// Geometric specular anti-aliasing (Kaplanyan 2016 / Tokuyoshi 2019), for every standard material: the pixel's spread of geometric normals,
// variance sigma^2 (.25) times the normal's screen derivatives squared, widens GGX alpha^2 (clamped to 1). A rounded edge narrower than the
// pixel then spreads and dims its highlight; a surface the pixel resolves (a wall, a wide curve, anything close) keeps its roughness. three's
// own term (the largest derivative added to the roughness itself) widened resolved curves too; clearcoat keeps it.
{ const P = THREE.ShaderChunk, old = 'material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;';
  if (!P.lights_physical_fragment.includes(old)) throw new Error("specular AA: three's lights_physical_fragment changed");
  P.lights_physical_fragment = P.lights_physical_fragment.replace(old, `{ vec3 nx = dFdx( nonPerturbedNormal ), ny = dFdy( nonPerturbedNormal );
    material.roughness = sqrt( sqrt( pow4( max( roughnessFactor, 0.0525 ) ) + min( .5 * ( dot( nx, nx ) + dot( ny, ny ) ), 1. ) ) ); }`); }

// ---------- the material library ----------
// The materials themselves (name: its texture set and these options) are made in the family files, js/tex/<family>.js.
// Options: detail: strength of the shared 10 cm micro normal; macro: albedo (and gloss) variation from the shared world-space
// field, several metres down to a few cm; grime: how much the low patches of that field darken the ambient light and the
// albedo (default .18: dust and handling that gathers unevenly); fine: metres of the set's finest pattern, which then fades to
// a blur of itself where the screen can no longer resolve it (no moire); larger structure stays; grid: metres from one line of the set's regular
// grid to the next (a tile and its joint), which fades to its even tone before a cell comes down to 3 pixels; dirt: grime where walls meet the floor and dust on tops
// (dirtCol multiplies); wear: lightening toward edgeCol on rounded convex edges; vary: break up the repeat (isotropic sets
// only); sheen: velvet-like grazing light; back: back-face albedo factor; emit: emissive colour and level (the set's pattern
// modulates it); everything else is a material property.
const libKeys = ['detail', 'dm', 'macro', 'grime', 'fine', 'grid', 'dirt', 'wear', 'dirtCol', 'edgeCol', 'vary', 'sheen', 'back', 'emit', 'tri', 'uv', 'swap', 'floor', 'roughness', 'shade', 'mesh', 'nook', 'fixR', 'crown', 'leaf', 'leafSoft', 'triSkip'];
// The shader every library material shares (one program, whatever the material): maps sampled by the geometry's UVs in metres
// (build.js box-projects them) or triplanar in world space, a micro detail, macro variation, dirt and edge wear from the geometry.
const libPars = `uniform sampler2D tLA, tLB, tLD; uniform vec4 uL0, uL1, uL2, uL3, uL4; uniform vec3 uLDirt, uLEdge; uniform float uLGrid, uLod; varying vec3 vLN; varying vec2 vLUv;
  // uL0: 1 / metres a set covers, triplanar?, 1 / detail metres, detail strength. uL1: wear, dirt, vary, sheen.
  // uL2: normal strength, floor height, metres per UV unit (u, v). uL3: emitter?, back-face albedo, macro amount, swap u and v?
  // uL4: grime, metres of the finest pattern (0: no fade)
  const mat2 lRot = mat2(.8, .6, -.6, .8);
  // A pattern finer than the pixel fades to its average instead of beating against the pixel grid: where the short axis of the
  // pixel's footprint comes near the finest pattern (uL4.y metres) the lookup is biased up to a footprint of twice it. A bias on
  // the hardware's own choice: it still filters anisotropically, and is never sharper than it, far or grazing.
  // A regular grid (uLGrid metres from line to line: tiles and their joints) cannot be shown at 2 to 3 pixels a cell: sampled by the pixel grid its lines
  // come out bolder every few cells, a coarser grid over the far floor that crawls as the eye moves. So from 5 pixels a cell down to 3.3 the lookup is
  // biased up to a footprint of half a cell, where a set that holds a power of two of cells has two texels a cell and no line left: the even tone of tile and joint.
  // uLod: js/taa.js's bias, negative while it runs: its jitter gathers the samples a finer mip needs (0 otherwise, the same picture)
  float lBias(vec2 t) {
    if (uL4.y <= 0. && uLGrid <= 0.) return uLod;
    float l = max(min(length(dFdx(t)), length(dFdy(t))), 1e-9), b = 0.;
    if (uL4.y > 0.) { float f = uL4.y * uL0.x; b = smoothstep(.3, .6, l / f) * log2(max(1., 2. * f / l)); } // up to a footprint of 2 f; none while the pattern spans 3 pixels or more
    if (uLGrid > 0.) { float p = uLGrid * uL0.x; b = max(b, smoothstep(.2, .3, l / p) * log2(max(1., .5 * p / l))); }
    return b + uLod; }
  void lTap(vec2 t, out vec4 a, out vec4 b) {
    float lb = lBias(t); a = texture(tLA, t, lb); b = texture(tLB, t, lb);
    if (uL1.z > 0.) { // break the repeat: a second, turned copy faded in and out by a slow field
      vec2 t2 = lRot * t + vec2(.371, .713); vec4 a2 = texture(tLA, t2, lb), b2 = texture(tLB, t2, lb);
      b2.xy = ((b2.xy * 2. - 1.) * lRot) * .5 + .5; // its normal turned back into this frame
      float w = smoothstep(.4, .6, texture2D(tLD, t * .23 + .5).a); a = mix(a, a2, w); b = mix(b, b2, w); } }
  mat3 lFrame(vec3 N, vec3 p, vec2 uv) { vec3 d1 = dFdx(p), d2 = dFdy(p); vec2 e1 = dFdx(uv), e2 = dFdy(uv); vec3 a = cross(d2, N), b = cross(N, d1);
    vec3 T = a * e1.x + b * e2.x, B = a * e1.y + b * e2.y; float s = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-24)); return mat3(T * s, B * s, N); }
  vec3 lNz(vec2 xy) { return vec3(xy, sqrt(max(1. - dot(xy, xy), 0.))); }
  // the macro field: the detail set's smooth channel at three scales (blobs of about 6 m, 1.5 m and 0.5 m, each with finer
  // octaves), turned and offset so their repeats never line up. World space, so it runs on across separate boxes.
  // x: all three scales, y: the two large ones only (for grime, which gathers in broad soft patches)
  vec2 lF(vec2 p) { float a = texture2D(tLD, p * .041 + .17).a * .55 + texture2D(tLD, lRot * p * .17 + .5).a * .45; return vec2(a * .8 + texture2D(tLD, p.yx * .53 + .29).a * .2, a); }
  vec2 lMacro(vec3 p, vec3 w) { vec2 a = w.y > .98 ? lF(p.xz) : w.x > .98 ? lF(p.zy) : w.z > .98 ? lF(p.xy) : lF(p.zy) * w.x + lF(p.xz) * w.y + lF(p.xy) * w.z;
    return clamp((a - .5) * 3., -1.5, 1.5); } // centred on 0, standard deviation about .4, smooth (no clamped plateaus)
`;
const libMain = `
  vec3 lN = normalize(vLN) * (gl_FrontFacing ? 1. : -1.); vec4 la, lb; vec2 lM, lT; vec3 lNW = lN;
  vec3 n2 = lN * lN; vec3 lW3 = n2 * n2; lW3 /= lW3.x + lW3.y + lW3.z;
  if (uL0.y < .5) { lM = vLUv * uL2.zw; if (uL3.w > .5) lM = lM.yx; lT = lM * uL0.x; lTap(lT, la, lb); }
  else { vec4 ax, bx, ay, by, az, bz; vec3 w = lW3;
    lTap(vEW.zy * uL0.x, ax, bx); lTap(vEW.xz * uL0.x, ay, by); lTap(vEW.xy * uL0.x, az, bz);
    la = ax * w.x + ay * w.y + az * w.z; lb = bx * w.x + by * w.y + bz * w.z;
    vec3 nx = lNz((bx.xy * 2. - 1.) * uL2.x), ny = lNz((by.xy * 2. - 1.) * uL2.x), nz = lNz((bz.xy * 2. - 1.) * uL2.x); // whiteout blend
    lNW = normalize(vec3(nx.xy + lN.zy, nx.z * lN.x).zyx * w.x + vec3(ny.xy + lN.xz, ny.z * lN.y).xzy * w.y + vec3(nz.xy + lN.xy, nz.z * lN.z) * w.z); }
  vec4 lD = vec4(.5);
  if (uL0.w > 0. || uL1.y > 0. || uL1.x > 0.) {
    if (uL0.y < .5) lD = texture2D(tLD, lM * uL0.z);
    else lD = texture2D(tLD, vEW.zy * uL0.z) * lW3.x + texture2D(tLD, vEW.xz * uL0.z) * lW3.y + texture2D(tLD, vEW.xy * uL0.z) * lW3.z; // blended: no seam where the dominant projection changes
  }
  vec2 lMa = lMacro(vEW, lW3); float lMac = lMa.x, lGr = uL4.x > 0. ? uL4.x * smoothstep(.6, -1.4, lMa.y) : 0.; // grime: the broad low patches of the field, edges kept wide (narrow ones read as smoke)
  vec3 lC = la.rgb * mix(vec3(1.), diffuse, uL3.x > .5 ? 1. : la.a) * max(.3, 1. + uL3.z * lMac) * (1. - .25 * lGr);
  float lDk = 1. - smoothstep(.015, .1, dot(lC, vec3(.3, .59, .11))); // a dark surface is read by its highlights: more variation in its gloss and relief
  float lR = clamp(lb.b * (1. + (.25 * uL3.z + .25 * lDk) * lMac) + (lD.b - .5) * uL0.w * (.4 + .6 * lDk), .02, 1.), lMet = lb.a;
  if (uL1.y > 0.) {
    float lH = vEW.y - uL2.y, lG = clamp(.45 + .6 * lMac + .6 * (lD.a - .5), 0., 1.);
    float lDirt = uL1.y * (1. - smoothstep(0., .45, lH)) * step(-.03, lH) * (1. - abs(lN.y)) * lG; // grime where it meets the floor
    lC = mix(lC, lC * uLDirt, lDirt); lR = mix(lR, 1., .4 * lDirt); lMet *= 1. - lDirt;
    float lDust = uL1.y * .3 * smoothstep(.7, .95, lN.y) * step(.25, lH) * lG; lC = mix(lC, vec3(.4, .38, .35), lDust * .5); lR = mix(lR, .9, lDust); // dust settles on tops
  }
  if (uL1.x > 0.) {
    float lE = uL1.x * smoothstep(6., 30., length(fwidth(lN)) / max(length(fwidth(vEW)), 1e-4)) * smoothstep(.35, .65, lD.a + .4 * lMac); // rounded convex edges wear
    lC = mix(lC, uLEdge, lE * .45); lR = mix(lR, .7, lE * .3);
  }
  lC = max(lC, vec3(.012)); // nothing so dark that it reads as a hole
  diffuseColor.rgb = lC * (gl_FrontFacing ? 1. : uL3.y);
`;
// (M's triSkip, the cenote's rock) a projection under 2% left out and its taps skipped: on a wall or floor two of the three. Its own text, made from
// libMain, so a material without the option compiles libMain byte for byte as before the option
const libMainSkip = [['lW3 /= lW3.x + lW3.y + lW3.z;\n', 'lW3 /= lW3.x + lW3.y + lW3.z; lW3 *= step(.02, lW3); lW3 /= lW3.x + lW3.y + lW3.z;\n'],
  ['    lTap(vEW.zy * uL0.x, ax, bx); lTap(vEW.xz * uL0.x, ay, by); lTap(vEW.xy * uL0.x, az, bz);', '    ax = bx = ay = by = az = bz = vec4(.5); if (w.x > 0.) lTap(vEW.zy * uL0.x, ax, bx); if (w.y > 0.) lTap(vEW.xz * uL0.x, ay, by); if (w.z > 0.) lTap(vEW.xy * uL0.x, az, bz);'],
  [/else lD = texture2D\(tLD, vEW\.zy[^\n]*/,'else { lD = vec4(0.); if (lW3.x > 0.) lD += texture2D(tLD, vEW.zy * uL0.z) * lW3.x; if (lW3.y > 0.) lD += texture2D(tLD, vEW.xz * uL0.z) * lW3.y; if (lW3.z > 0.) lD += texture2D(tLD, vEW.xy * uL0.z) * lW3.z; }']]
  .reduce((t, [a, b]) => { const u = t.replace(a, b); if (u === t) throw new Error('mat.js: libMain changed under triSkip'); return u; }, libMain);
// A zone's fixtures (build.js fixture(): cheap lights with no lamp of their own, up to 40 a zone): every material the zone lights
// computes them, tiles and props alike, each shadowed by its baked distance map (lights.js bakes them into one octahedral atlas,
// FT texels a side, FA to a row, once at load; loose things are left out of it, so a ball is lit but casts no fixture shadow).
// Every lit program carries the fixtures (built for NL, the most a zone may have, looping to uNL) and the ambient grid, whatever its zone has: a zone with
// neither sets uNL 0 and a grid far away (envBoxU), which gives the plain capture times exactly 1. A material kind is then one program, not one per
// fixture count and grid (37 lit programs were 19 kinds: the scene's compile at load is bounded by their sum).
const FT = 128, FA = 8, NL = 40;
const fixPars = `
  #define NL ${NL}
  #define AG 1
  #if defined(NL) || defined(AG)
    uniform sampler2D tFix;
  #endif
  #ifdef AG
    // the zone's ambient grid (lights.js ambientGrid): per cell, the coloured bounced light a surface facing each of the six axis directions
    // receives there, as a share of the room's mean, times how open that way is (the probe's own light where plain). Six RGBA tiles a layer
    // (+x -x +y -y +z -z), filtered in x and z by the hardware, in y here; alpha is 1 in an open cell, 0 (rgb too) in a solid one, so the taps are
    // weighted by openness and renormalised: a wall's cells lend nothing, nothing reaches through it. Two taps per axis the normal leans along
    // (a wall or floor: 2). uAG0: origin (a cell centre), 1 / cell. uAG1: cells x, y, z, tiles a row. uAG2: the grid's first texel, 1 / atlas size.
    // uAGk: how much of it (look.js light.bounce; 0 the plain capture)
    uniform vec4 uAG0, uAG1, uAG2; uniform float uAGk, uAGb; // uAGb 1: a bounce grid (a zone's bounce: true, agBounce)
    vec4 agTap(float t, vec2 c) { return texture2D(tFix, (uAG2.xy + vec2(mod(t, uAG1.w), floor(t / uAG1.w)) * uAG1.xz + c + .5) * uAG2.zw); }
    vec3 agLight(vec3 p, vec3 n) {
      vec3 g = (p + n * .3 - uAG0.xyz) * uAG0.w, c = clamp(g, vec3(0.), uAG1.xyz - 1.); // .3 m off the surface: the cells beside it, not in it
      float e = length(g - c); if (e > 2.) return vec3(1.); float k = floor(c.y), f = c.y - k, dk = 6. * (min(k + 1., uAG1.y - 1.) - k); // well past the edge: plain, no reads
      vec3 n2 = n * n; vec4 s = vec4(0.);
      for (int a = 0; a < 3; a++) if (n2[a] > 1e-3) { float t = 6. * k + float(2 * a) + (n[a] < 0. ? 1. : 0.); s += n2[a] * mix(agTap(t, c.xz), agTap(t + dk, c.xz), f); }
      vec3 r = s.a > .001 ? s.rgb / s.a : vec3(1.); // only solid cells around: the light they lend (lights.js agWork, at 1/32); none: plain
      return mix(mix(vec3(1.), r, uAGk), vec3(1.), clamp(e - 1., 0., 1.)); } // past the grid's edge: the plain capture
    // a bounce grid (lights.js bounceGrid): the same layout, but each cell holds the light itself, irradiance in the direct light's units in full colour
    // (bounced off the room's lit surfaces, from its lamps, fixtures, glow, sun and sky, and the sky through its openings): it replaces the probe's
    // diffuse light (the probe keeps the reflections). Returns the light and how much it counts (0 past the grid's edge: the probe's)
    vec4 agBounce(vec3 p, vec3 n) {
      vec3 g = (p + n * .3 - uAG0.xyz) * uAG0.w, c = clamp(g, vec3(0.), uAG1.xyz - 1.);
      float e = length(g - c); if (e > 2.) return vec4(0.); float k = floor(c.y), f = c.y - k, dk = 6. * (min(k + 1., uAG1.y - 1.) - k);
      vec3 n2 = n * n; vec4 s = vec4(0.);
      for (int a = 0; a < 3; a++) if (n2[a] > 1e-3) { float t = 6. * k + float(2 * a) + (n[a] < 0. ? 1. : 0.); s += n2[a] * mix(agTap(t, c.xz), agTap(t + dk, c.xz), f); }
      return s.a > .001 ? vec4(s.rgb / s.a * uAGk, 1. - clamp(e - 1., 0., 1.)) : vec4(0.); }
  #endif
  #ifdef NL
    uniform highp sampler2D tFixP; uniform vec3 uLampCol; uniform float uFixBase, uFixMin, uFixK; uniform int uNL;
    uniform int uNS, uSBase; // the lamps standing in (standMain): how many, their first row of tFixP
    #ifdef FIXPOINTS
      uniform highp vec4 uFixturePoints[FIXPOINTS];
    #endif
    #ifdef FIXBINS
      uniform highp usampler2D tFixtureBins;
      uniform vec3 uFixtureBinsAt;
      uniform ivec3 uFixtureBinsSize;
      uniform float uFixtureBinsMin, uFixtureBinsBase;
      uvec2 fixtureBits(vec3 p, vec3 n) {
        uvec2 allLights = uvec2(uNL >= 32 ? 0xffffffffu : (1u << uint(max(uNL, 0))) - 1u, (1u << uint(max(uNL - 32, 0))) - 1u);
        if (uNL != FIXBINS || uFixBase != uFixtureBinsBase || uFixK < 1. || uFixMin < uFixtureBinsMin) return allLights;
        ivec3 c = ivec3(floor(p - uFixtureBinsAt));
        if (any(lessThan(c, ivec3(0))) || any(greaterThanEqual(c, uFixtureBinsSize))) return allLights;
        int axis = 0;
        #ifndef USE_CLEARCOAT
          if (abs(n.x) >= ${FIXTURE_BIN_AXIS}) axis = n.x > 0. ? 1 : 2;
          else if (abs(n.y) >= ${FIXTURE_BIN_AXIS}) axis = n.y > 0. ? 3 : 4;
          else if (abs(n.z) >= ${FIXTURE_BIN_AXIS}) axis = n.z > 0. ? 5 : 6;
        #endif
        int at = ((c.z * uFixtureBinsSize.y + c.y) * uFixtureBinsSize.x + c.x) * 14 + (uFixK >= 4. ? 7 : 0) + axis;
        return texelFetch(tFixtureBins, ivec2(at % ${FIXTURE_BIN_WIDTH}, at / ${FIXTURE_BIN_WIDTH}), 0).rg;
      }
    #endif
    #ifndef FIXS
      #define FIXS 3. // a fixture's shadow looked up only where its light is over this many times its range's threshold (a zone may set its own: the cenote)
    #endif
    #ifdef FIXR
      uniform float uFixR; // (M's fixR) only the fixtures within this distance, squared: a leaf's crown takes its own lamps, not the whole zone's
    #endif
    // tFixP: every fixture's four texels in a row (lights.js), not uniform arrays a draw would upload
    // How much of the fixture reaches here (x), and of the glow through its own shade (y: blockers within .25 m of it, its shade, passed).
    // Its distance map read as four bilinear 2x2 compares spread r texels apart: r from 1 (the texel grid hidden) up to 3, growing with how far
    // behind its nearest blocker the point lies (a soft edge far from the caster, a sharp one at contact; the blocker: the nearest of 4 texels round, which,
    // all on one side of the point, skip the kernel).
    // The bias grows with the taps' spread and the light's slope across the surface (nd: the cosine there), so a grazed wall does not shadow itself.
    vec3 fixCompare(int x, int y, float dist, float bias) {
      float t = texelFetch(tFix, ivec2(x, y), 0).r, lit = step(dist, t + bias);
      return vec3(lit, max(lit, step(t, .25)), t < .25 ? 1. : lit); }
    vec3 fixRow(ivec4 x, int y, vec4 w, float dist, float bias) {
      return w.x * fixCompare(x.x, y, dist, bias) + w.y * fixCompare(x.y, y, dist, bias)
        + w.z * fixCompare(x.z, y, dist, bias) + w.w * fixCompare(x.w, y, dist, bias); }
    vec3 fixSharedRow(ivec4 x, int y, vec4 w, float dist, float bias) {
      return w.x * fixCompare(x.x, y, dist, bias) + (w.y + w.z) * fixCompare(x.y, y, dist, bias) + w.w * fixCompare(x.w, y, dist, bias); }
    vec2 fixVis(float tile, vec3 d, float dist, float nd) {
      vec3 n = d / (abs(d.x) + abs(d.y) + abs(d.z)); vec2 o = n.y >= 0. ? n.xz : (1. - abs(n.zx)) * vec2(n.x >= 0. ? 1. : -1., n.z >= 0. ? 1. : -1.);
      vec2 p = (o * .5 + .5) * ${FT}. - .5; ivec2 org = ivec2(int(mod(tile, ${FA}.)), int(tile / ${FA}.)) * ${FT};
      float sl = .03 * dist * min(sqrt(1. - nd * nd) / max(nd, .05), 8.), b = .04 + .02 * dist + 1.5 * sl;
      // the fitting's own body within .25 m (a lantern's cage posts, 13 cm off) is lit through by its glowing chimney or globe, which spans much of
      // it from here: its shadow is nearly all penumbra, magnified ten times and more onto a wall a metre or two away (a hard stripe stepped at the
      // texels). From .6 to 1.2 m on (where the magnification shows; nearer, the foot or block it stands on shadows its own surroundings as
      // before) it is left out of the compares (u) and dims by the share baked round each texel instead (lights.js bakeFixtures, green)
      float w = smoothstep(.6, 1.2, dist), gN = w > 0. ? textureLod(tFix, (vec2(org) + clamp(p, 0., ${FT - 1}.) + .5) / vec2(textureSize(tFix, 0)), 0.).g : 0., c = sl + .02;
      ivec2 ip = ivec2(floor(p));
      int y0 = org.y + clamp(ip.y - 1, 0, ${FT - 1}), y1 = org.y + clamp(ip.y + 2, 0, ${FT - 1});
      vec4 t;
      if (ip.x >= 0) {
        int x = org.x + ip.x;
        t = vec4(texelFetch(tFix, ivec2(x, y0), 0).ba, texelFetch(tFix, ivec2(x, y1), 0).ba);
      } else { // left of the first center, the second tap is one texel in, not two
        t = vec4(texelFetch(tFix, ivec2(org.x, y0), 0).r, texelFetch(tFix, ivec2(org.x + 1, y0), 0).r,
          texelFetch(tFix, ivec2(org.x, y1), 0).r, texelFetch(tFix, ivec2(org.x + 1, y1), 0).r);
      }
      vec4 u = mix(t, vec4(1e4), lessThan(t, vec4(.25)));
      vec2 tl = min(t.xy, t.zw), th = max(t.xy, t.zw), ul = min(u.xy, u.zw), uh = max(u.xy, u.zw);
      float t0 = min(tl.x, tl.y), t1 = max(th.x, th.y), u0 = min(ul.x, ul.y), u1 = max(uh.x, uh.y);
      // the texels 3 apart round it agree: wholly lit, or wholly shadowed where the light is not grazing (on grazed curves four corners missed the lit texels between them and drew a saw-tooth: the full filter there)
      bool lo = t0 + b > dist + c, so = nd > .5 && t1 + b + c < dist && t1 > .25, ln = u0 + b > dist + c, sn = nd > .5 && u1 + b + c < dist && u1 > .25;
      if ((lo || so || w >= 1.) && (ln || sn || w <= 0.)) return mix(lo ? vec2(1.) : vec2(0.), ln ? vec2(1. - gN, 1.) : vec2(0.), w);
      float r = clamp(2. * (dist - b - t0) / max(t0, .05), 1., 3.); b += .5 * (r - 1.) * sl;
      vec2 q0 = p - .5 * r, q1 = p + .5 * r, f0 = fract(q0), f1 = fract(q1);
      ivec2 i0 = ivec2(floor(q0)), i1 = ivec2(floor(q1));
      ivec4 x = org.x + clamp(ivec4(i0.x, i0.x + 1, i1.x, i1.x + 1), 0, ${FT - 1});
      ivec4 y = org.y + clamp(ivec4(i0.y, i0.y + 1, i1.y, i1.y + 1), 0, ${FT - 1});
      vec4 wx = vec4(1. - f0.x, f0.x, 1. - f1.x, f1.x), wy = vec4(1. - f0.y, f0.y, 1. - f1.y, f1.y);
      // The four bilinear taps form a separable kernel. Where both pairs overlap, their shared row and column need one compare per texel.
      vec3 s;
      if (x.y == x.z && y.y == y.z) {
        s = wy.x * fixSharedRow(x, y.x, wx, dist, b) + (wy.y + wy.z) * fixSharedRow(x, y.y, wx, dist, b)
          + wy.w * fixSharedRow(x, y.w, wx, dist, b);
      } else {
        s = wy.x * fixRow(x, y.x, wx, dist, b) + wy.y * fixRow(x, y.y, wx, dist, b)
          + wy.z * fixRow(x, y.z, wx, dist, b) + wy.w * fixRow(x, y.w, wx, dist, b);
      }
      return vec2(mix(s.x, s.z * (1. - gN), w), s.y) * .25; }
    // A lamp's stand-in's shadow (standMain): the same map, one bilinear 2 x 2 compare, not fixVis's kernel (a stand-in's shadow may be softer than its
    // live lamp's; a second copy of that kernel in every lit program cost most of a second of compile at load)
    // sz: the tile's side in FT (lights.js: 4 for a lamp reaching 40 m, a block of 4 x 4 tiles from its own)
    float standVis(float tile, float sz, vec3 d, float dist, float nd) {
      vec3 n = d / (abs(d.x) + abs(d.y) + abs(d.z)); vec2 o = n.y >= 0. ? n.xz : (1. - abs(n.zx)) * vec2(n.x >= 0. ? 1. : -1., n.z >= 0. ? 1. : -1.);
      int m = int(sz) * ${FT} - 1; vec2 p = (o * .5 + .5) * sz * ${FT}. - .5, f = fract(p); ivec2 org = ivec2(int(mod(tile, ${FA}.)), int(tile / ${FA}.)) * ${FT}, i0 = ivec2(floor(p));
      // a small bias, as the live lamp's (none, shadow-shaders.js): the tile holds what three's shadow pass draws (lights.js bakeFixtures: back faces, mostly),
      // not the lit face itself, so no slope term. It was fixVis's at its tightest, .045 m a metre times the slope: 1.5 m on a wall 15 m from the court's
      // flood, which lit the wall under the canopy past it
      float b = .04 + .005 * dist;
      vec2 low = texelFetch(tFix, org + clamp(i0, 0, m), 0).ba;
      vec2 high = texelFetch(tFix, org + clamp(i0 + ivec2(0, 1), 0, m), 0).ba;
      if (i0.x < 0) { low.y = low.x; high.y = high.x; }
      vec4 t = vec4(low, high);
      // where the four hold one surface (their spread under a tenth of the distance), its distance interpolated and compared, softened over that spread:
      // each texel's own compared was a staircase where a blocker is grazed (the court's porch roof's underside over the wall, teeth of light under the eaves)
      float lo = min(min(t.x, t.y), min(t.z, t.w)), sp = max(max(t.x, t.y), max(t.z, t.w)) - lo;
      if (sp < .1 * dist) return clamp((mix(mix(t.x, t.y, f.x), mix(t.z, t.w, f.x), f.y) + b - dist) / max(sp, .01) + .5, 0., 1.);
      vec4 l = step(vec4(dist), t + b); return mix(mix(l.x, l.y, f.x), mix(l.z, l.w, f.x), f.y); }
  #endif
`;
const agPars = fixPars.slice(fixPars.indexOf('    uniform vec4 uAG0'), fixPars.indexOf('  #endif\n  #ifdef NL')); // the bounce grid's lookups, for a vertex shader (AGV)
const fixMain = `
  #ifdef FIXB
    { float bl = dot(vFxC.rgb, vec3(.2126, .7152, .0722)); // the fixtures' light baked at the vertices (bakeFix, below): its colour, and its dominant way times how much of it comes that way (s)
      if (bl > 0.) { vec3 bD = (viewMatrix * vec4(vFxD, 0.)).xyz, bC = uLampCol * vFxC.rgb * (uFixK > 1. ? vFxC.a : 1.); float dl = length(bD), s = min(dl / bl, 1.); // (a: the share left where the pool's pictures raise every range, water.js)
        if (s > .001) { bD /= dl; IncidentLight fx; fx.direction = bD; fx.color = bC * s / max(dot(nonPerturbedNormal, bD), .05); fx.visible = true; // so the vertex's own plane gets exactly its share
          RE_Direct(fx, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }
        reflectedLight.directDiffuse += (1. - s) * bC * BRDF_Lambert(material.diffuseColor); } }
  #endif
  #if defined(NL) && !defined(NOFIX) // NOFIX (opt-in, the cenote's canopy): a material no fixture reaches skips the loop
    { vec3 nW = inverseTransformDirection(geometryNormal, viewMatrix); float fm = uFixMin * uFixK;
      #ifdef FIXBINS
        uvec2 left = fixtureBits(vEW, nW);
        for (int slot = 0; slot < NL; slot++) {
          int i;
          // An isolated bit is an exact float power of two. Its exponent is the fixture index.
          if (left.x != 0u) { uint low = left.x & (0u - left.x); left.x ^= low; i = int(floatBitsToUint(float(low)) >> 23u) - 127; }
          #if FIXBINS > 32
          else if (left.y != 0u) { uint low = left.y & (0u - left.y); left.y ^= low; i = 32 + int(floatBitsToUint(float(low)) >> 23u) - 127; }
          #endif
          else break;
      #else
        for (int i = 0; i < NL; i++) { if (i >= uNL) break;
      #endif
        #ifdef FIXPOINTS
          vec4 FP = uFixturePoints[i];
        #else
          int fi = int(uFixBase) + i; vec4 FP = texelFetch(tFixP, ivec2(0, fi), 0);
        #endif
        #ifdef AG
          vec3 wt = uAGb > .5 && (FP.y < ${WY}) != (vEW.y < ${WY}) ? vec3(.05, .18, .2) : vec3(1.); // a bounce zone (lights.js bnWork WT): a pool lamp's light through the water's surface, what passes it
        #else
          vec3 wt = vec3(1.);
        #endif
        float fw = fm / max(wt.g, wt.b); // its range for what passes the water: a pool lamp's light above the surface is mostly absorbed, so it reaches less far
        vec3 dW = vEW - FP.xyz;
        #ifdef FIXR
          if (dot(dW, dW) > uFixR) continue;
        #endif
        #ifdef FIXB
          if (dot(dW, dW) > 16.) continue; // (baked) past 4 m its light is in the vertices'; nearer, where it turns and falls off faster than they could hold, it fades in here
        #endif
        #if defined(FIXWHITE) || defined(FIX_POINT_ONLY)
          vec3 dL = dW;
        #else
          vec4 T = texelFetch(tFixP, ivec2(1, fi), 0); float a = dot(dW, T.xyz);
          vec3 dL = dW - T.xyz * clamp(a, -T.w, T.w); // from the nearest point of a line fixture (tFixP texel 1: its direction, half length); a point: dW
        #endif
        #ifdef USE_CLEARCOAT
          if (dot(nW, dL) >= 0. && dot(inverseTransformDirection(geometryClearcoatNormal, viewMatrix), dL) >= 0.) continue;
        #else
          if (dot(nW, dL) >= 0.) continue; // behind the surface: RE_Direct would add nothing, so skip distance math and shadow lookup
        #endif
        float k = FP.w / (dot(dL, dL) + .2); // exact for point fixtures, strict upper bound for line fixtures
        if (k < fw) continue; // past its range (lights.js uFixMin, times uFixK: what the eye can see at the zone's exposure)
        #ifdef FIXWHITE
          float ke = k;
        #else
        #ifndef FIX_POINT_ONLY
        if (T.w > 0.) { float h = sqrt(max(dot(dW, dW) - a * a, 0.) + .2); k = FP.w / (2. * T.w * h) * (atan((T.w - a) / h) + atan((T.w + a) / h)); if (k < fw) continue; } // its power spread evenly along it, so lines end to end make one even strip
        #endif
        // its emission profile (tFixP texel 2, build.js fixture shape): xyz its axis times the lobe's power p (0: all round); w packs the cosine where the lobe
        // ends, c0 (w's part below 2, less 1), and the share it glows all round through its shade (w's even part / 2000). Lobe ((c - c0) / (1 - c0))^p:
        // c0 0, p 1 a cosine hemisphere (an opening); c0 cos(a) a cone of half-angle a with a soft edge
        vec4 D = texelFetch(tFixP, ivec2(2, fi), 0); float pw = length(D.xyz), q = floor(D.w * .5), bk = q * .001, lobe = 1.;
        if (pw > 0.) { float c0 = D.w - 2. * q - 1.; lobe = pow(clamp((dot(D.xyz, dL) / (pw * max(length(dL), 1e-4)) - c0) / (1. - c0), 0., 1.), pw); }
        float la = (1. - bk) * lobe, ke = (la + bk) * k; if (ke < fw) continue;
        #endif
        k *= smoothstep(fw, 2. * fw, ke); // fading out over its range's last part: no edge
        #ifdef FIXB
          k *= 1. - smoothstep(2.5, 4., length(dW));
        #elif defined(FIXBAKE)
          k *= smoothstep(2.5, 4., length(dW));
        #endif
        float dLen = length(dW), nd = max(dot(nW, -dW) / max(dLen, 1e-4), 0.);
        vec3 dO = dW + nW * (.03 + .025 * dLen * (1. - nd)); vec2 vv = ke < max(.01, FIXS * fw) ? vec2(1.) : fixVis(uFixBase + float(i), dO, length(dO), nd); // a faint far one: its shadow would not show
        #ifdef FIXWHITE
          float vis = vv.x;
        #else
          float vis = la * vv.x + bk * vv.y;
        #endif
        if (vis <= 0.) continue;
        #ifdef FIXNICHES
          // Only underwater tile needs to measure the diffuse light from an underwater fixture.
          bool niche = vEW.y < ${WY} && FP.y < ${WY};
          vec3 priorDiffuse = niche ? reflectedLight.directDiffuse : vec3(0.);
        #endif
        #if defined(STANDARD) && !defined(FIXWHITE) && !defined(FIX_POINT_ONLY)
          if (T.w > 0.) { // a line: diffuse from its nearest point, the highlight from its point nearest the reflected ray (a streak, not a dot per line)
            vec3 c = uLampCol * texelFetch(tFixP, ivec2(3, fi), 0).rgb * wt * k * vis, Td = (viewMatrix * vec4(T.xyz, 0.)).xyz, L0 = (viewMatrix * vec4(-dW, 0.)).xyz - Td * T.w, Ld = Td * (2. * T.w), r = reflect(-geometryViewDir, geometryNormal);
            float rd = dot(r, Ld); vec3 Ls = L0 + Ld * clamp((dot(r, L0) * rd - dot(L0, Ld)) / max(dot(Ld, Ld) - rd * rd, 1e-6), 0., 1.), Lp = normalize((viewMatrix * vec4(-dL, 0.)).xyz);
            reflectedLight.directDiffuse += saturate(dot(geometryNormal, Lp)) * c * BRDF_Lambert(material.diffuseColor);
            float a2 = pow2(material.roughness), nz = a2 / saturate(a2 + T.w / length(Ls)); Ls = normalize(Ls); // the streak's energy spread along the line (Karis 2013)
            reflectedLight.directSpecular += nz * saturate(dot(geometryNormal, Ls)) * c * BRDF_GGX(Ls, geometryViewDir, geometryNormal, material); } // (no clearcoat or sheen from lines)
          else
        #endif
        {
          #ifdef FIXWHITE
            IncidentLight fx; fx.direction = normalize((viewMatrix * vec4(-dL, 0.)).xyz); fx.color = uLampCol * wt * k * vis; fx.visible = true;
            RE_Direct(fx, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
          #else
            IncidentLight fx; fx.direction = normalize((viewMatrix * vec4(-dL, 0.)).xyz); fx.color = uLampCol * texelFetch(tFixP, ivec2(3, fi), 0).rgb * wt * k * vis; fx.visible = true;
            RE_Direct(fx, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
          #endif
        }
        #ifdef FIXNICHES
          if (niche) causLamp += reflectedLight.directDiffuse - priorDiffuse;
        #endif
      } }
  #endif
`;
// A shared lamp's stand-in (lights.js standIns): a lamp not lit by a live one, or fading, lights every material here with what the live lamp leaves
// (1 - k^2 of its power), so the two always sum to the lamp; each material's list holds the lamps that reach its meshes, of the zones in view. Three's spot as the live one draws it (shadow-shaders.js: 1 / (d^2 + .04), cut off
// toward its distance, a cone of penumbra 1, the glass's cap on its highlight); its shadow from a map baked at load (the fixtures' atlas, standVis).
// tFixP rows from uSBase, three texels: position, and atlas tile + distance / 64; axis and the cone's cosine; colour times power times its share, and glow / power.
const SNL = 256; // the most lamps standing in that a material takes at once (lights.js standIns); the loop stops at its list's count
const standMain = `
  #ifdef NL
    { vec3 nW = inverseTransformDirection(geometryNormal, viewMatrix); float fm = uFixMin * uFixK;
      for (int j = 0; j < ${SNL}; j++) { if (j >= uNS) break; int si = uSBase + j;
        vec4 A = texelFetch(tFixP, ivec2(0, si), 0); vec3 dW = vEW - A.xyz; float d2 = dot(dW, dW), aw = abs(A.w), tile = floor(aw), dist = (aw - tile) * 64.; // A.w < 0: a tile 4 times as fine
        if (d2 >= dist * dist) continue; // past its distance
        float d = sqrt(d2);
        #if defined(USE_CLEARCOAT)
          if (dot(nW, dW) >= 0. && dot(inverseTransformDirection(geometryClearcoatNormal, viewMatrix), dW) >= 0.) continue;
        #elif !defined(LEAF) // a leaf card takes the light from behind too (its glow through, mat.js LEAF)
          if (dot(nW, dW) >= 0.) continue;
        #endif
        vec4 B = texelFetch(tFixP, ivec2(1, si), 0); float sa = smoothstep(abs(B.w), 1., dot(dW, B.xyz) / d); // B.w < 0: carried through a link (lights.js cems), its turn and far end in the row's fourth texel
        if (sa <= 0.) continue;
        vec4 C = texelFetch(tFixP, ivec2(2, si), 0); float k = sa * pow2(saturate(1. - pow4(d / dist))) / (d2 + .04), ke = k * max(C.r, max(C.g, C.b));
        if (ke < fm) continue; // past what shows at the zone's exposure (uFixMin, as a fixture's range), fading in over its last part
        k *= smoothstep(fm, 2. * fm, ke);
        float nd = max(-dot(nW, dW) / d, 0.); vec3 dO = dW + nW * (.03 + .01 * d * sqrt(1. - nd * nd)); // off its plane, a little more as the light grazes
        vec4 D = vec4(1., 0., 0., 0.); if (B.w < 0.) { D = texelFetch(tFixP, ivec2(3, si), 0); if (dot(vec2(sin(D.z), cos(D.z)), dW.xz) < D.w) continue; } // carried: only in front of its far end
        float vis = 1.; // a faint one: its shadow would not show
        if (ke >= FIXS * fm) { vec2 cs = D.xy; // the turn of the link it shines through (lights.js cems; else none): its map looked up from the point taken back
          vis = standVis(tile, A.w < 0. ? 4. : 1., vec3(cs.x * dO.x - cs.y * dO.z, dO.y, cs.y * dO.x + cs.x * dO.z), length(dO), nd); if (vis <= 0.) continue; }
        IncidentLight sl; sl.direction = normalize((viewMatrix * vec4(-dW, 0.)).xyz); sl.color = C.rgb * (k * vis); sl.visible = true;
        #ifdef STANDARD
          vec3 s0 = reflectedLight.directSpecular;
        #endif
        RE_Direct(sl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
        #ifdef STANDARD
          if (C.w > 0.) reflectedLight.directSpecular = s0 + min(reflectedLight.directSpecular - s0, C.rgb * C.w);
        #endif
      } }
  #endif
`;
// Box-projected (parallax-corrected) reflections: the zone's probe is a picture of the room from one point, so a reflected ray is
// followed from the shaded point to the zone's box (zone.env) and the probe looked up toward where it lands, not along the ray.
// A light on the ceiling then shows in the floor where a mirror puts it, from anywhere in the room. No box (outdoors): the plain lookup.
// lights.js's bake fills the uniforms from the zone. Every material a zone lights runs this (library ones inside libCompile).
const uFixK = { value: 1 }; // every fixture's range threshold times this, one for all: water.js raises it for the pools' mirror and underwater pictures, where faint light does not show
const envBoxU = () => ({ uEMin: { value: V(1, 1, 1) }, uEMax: { value: V(-1, -1, -1) }, uEP: { value: V(0, 0, 0) }, // min > max: no box
  uNL: { value: 0 }, uNS: { value: 0 }, uSBase: { value: 0 }, uFixMin: { value: .01 }, uFixK, tFixP: { value: null }, uLampCol: { value: new THREE.Color() }, uFixBase: { value: 0 }, tFix: { value: null }, // no fixtures, no grid (agLight returns 1 two cells past its edge), until lights.js gives the zone's
  uAG0: { value: new THREE.Vector4(1e6, 1e6, 1e6, 1) }, uAG1: { value: new THREE.Vector4(1, 1, 1, 1) }, uAG2: { value: new THREE.Vector4() }, uAGk: { value: 1 }, uAGb: { value: 0 } });
// A library material made with a shade offset (M's option shade: [x, y, z]) is lit as if it stood that far back: every lookup by world
// position (the sun's and lamps' shadows, the lamps, fixtures, ambient grid, reflection box, and the library's world-space pattern) takes
// the point minus uShade. The far copy of a door on a portal with no turn, and the floor just past it, are then lit as the near end is.
function envBox(s, u) {
  Object.assign(s.uniforms, u);
  const sh = u.uShade ? 'uniform vec3 uShade;\n' : '', LB = THREE.ShaderChunk.lights_fragment_begin, at = 'vec3 geometryPosition = - vViewPosition;';
  if (sh && !LB.includes(at)) throw new Error("shade: three's lights_fragment_begin changed");
  const begin = sh ? LB.replace(at, 'vec3 geometryPosition = - vViewPosition - (viewMatrix * vec4(uShade, 0.)).xyz;') : '#include <lights_fragment_begin>';
  s.vertexShader = sh + 'varying vec3 vEW;\n#ifdef FIXB\n  attribute vec4 fxC, fxD; varying vec4 vFxC; varying vec3 vFxD;\n#endif\n' + s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n' + (sh && 'worldPosition.xyz -= uShade;\n') + 'vEW = worldPosition.xyz;\n#ifdef FIXB\n  vFxC = fxC; vFxD = fxD.xyz;\n#endif');
  s.fragmentShader = sh + `varying vec3 vEW; uniform vec3 uEMin, uEMax, uEP;
    #ifdef FIXB
      varying vec4 vFxC; varying vec3 vFxD;
    #endif
    #ifdef SUNREACH
      // (opt-in, a zone's sunReach: the cenote) a map of the lines along the sun by where they cross y = 0, each the height its roof's sun caster
      // starts at (less a margin, the least of a metre round): below that the sun never reaches, so shadow-shaders.js skips its lookups and light
      uniform sampler2D tSunR; uniform vec4 uSunR0; uniform vec2 uSunR1; bool sunR = true;
      bool sunReach() { return vEW.y > textureLod(tSunR, vEW.xz * uSunR1 + vEW.y * uSunR0.xy + uSunR0.zw, 0.).r; }
    #endif
    vec3 eBox(vec3 d) { if (uEMax.x < uEMin.x) return d; vec3 m = max((uEMax - vEW) / d, (uEMin - vEW) / d); float t = min(min(m.x, m.y), m.z);
      return t > 0. ? vEW + d * t - uEP : d; } // a point outside the box (a shop behind its glass): the plain lookup
  ${fixPars}` + s.fragmentShader.replace('#include <lights_fragment_begin>', begin + fixMain + standMain).replace('#include <lights_fragment_end>', `#if defined(AG) && defined(STANDARD)
      if (uAGb > .5) { vec4 ag = agBounce(vEW, inverseTransformDirection(normal, viewMatrix)); iblIrradiance = mix(iblIrradiance, ag.rgb, ag.a); } // a bounce grid: the room's indirect light, for the probe's diffuse
    #endif
    #include <lights_fragment_end>
    #ifdef AG
      if (uAGb < .5) reflectedLight.indirectDiffuse *= agLight(vEW, inverseTransformDirection(normal, viewMatrix)); // the room's bounced light where it falls, in its colours (reflections untouched)
    #endif`).replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
    'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', 'reflectVec = eBox( inverseTransformDirection( reflectVec, viewMatrix ) );'));
}
function envCompile(s) { envBox(s, this.userData.envU); } // a plain standard material (P): one shared function, so one program per kind as before
// Sharing a vertex changes gl_VertexID. Accept only the built-in hook and our known vertex-index-independent hooks.
const indexSafeCompiles = new WeakSet([THREE.Material.prototype.onBeforeCompile, envCompile, libCompile]);
const canIndex = m => m.vertexShader === undefined && !m.isShaderMaterial && !m.isRawShaderMaterial && indexSafeCompiles.has(m.onBeforeCompile);
function libCompile(s) {
  Object.assign(s.uniforms, this.userData.libU); envBox(s, this.userData.envU);
  s.vertexShader = 'varying vec3 vLN; varying vec2 vLUv;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    { vec3 ln = objectNormal;
    #ifdef USE_INSTANCING
      ln = mat3(instanceMatrix) * ln;
    #endif
    vLN = normalize(mat3(modelMatrix) * ln); vLUv = uv; }`);
  if (this.defines?.LEAF !== undefined) s.fragmentShader = 'float lLeaf = 0.;\n' + s.fragmentShader // a leaf card: the set's t is its cut-out, its metalness how thin it is: light from behind comes through, warmed
    .replace('#include <alphatest_fragment>', 'diffuseColor.a = la.a * (1. + .3 * max(0., log2(max(length(dFdx(lT)), length(dFdy(lT))) * float(textureSize(tLA, 0).x)))); lLeaf = lb.a; lMet = 0.;\n#include <alphatest_fragment>')
    .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color;\nreflectedLight.directDiffuse += LEAF * lLeaf * saturate(-dot(geometryNormal, directLight.direction)) * directLight.color * material.diffuseColor * vec3(1., 1.12, .7);'));
  if (this.defines?.MESH !== undefined) s.fragmentShader = meshGLSL + s.fragmentShader // the wires' share is the alpha; their round section bends the normal
    .replace('#include <alphatest_fragment>', `vec2 mQ = vLUv * uL2.zw; vec3 mC = meshCov(mQ, uL4.z, uL4.w, 1.5); diffuseColor.a = mC.x;`)
    .replace('#include <clearcoat_normal_fragment_begin>', `{ vec2 r = meshR(mQ, uL4.z), o = (fract(r) - .5) / (.5 * mC.z); bool ax = abs(o.x) < abs(o.y); float sx = clamp(ax ? o.x : o.y, -1., 1.), rr = ax ? r.x : r.y;
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), g = cross(py, normal) * dFdx(rr) + cross(normal, px) * dFdy(rr); float det = dot(px, cross(py, normal));
        if (abs(det) > 1e-12 && dot(g, g) > 0.) { g = normalize(g / det); normal = normalize(mix(normal, normal * sqrt(1. - sx * sx) + g * sx, 1. - smoothstep(.15, .4, mC.y))); } }
      #include <clearcoat_normal_fragment_begin>`);
  s.fragmentShader = libPars + s.fragmentShader
    .replace('#include <map_fragment>', this.defines?.TRISKIP !== undefined ? libMainSkip : libMain)
    .replace('#include <normal_fragment_maps>', '#ifdef CROWN\n  normal = normalize(vNormal); nonPerturbedNormal = normal; // (M\'s crown) both faces keep the vertex normal: a leaf seen from behind is lit as its crown, not turned into it\n#endif\n#include <normal_fragment_maps>')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= lR;')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= lMet;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uL0.y < .5) { vec2 xy = (lb.xy * 2. - 1.) * uL2.x + (lD.xy * 2. - 1.) * uL0.w * (1. + lDk); xy *= min(1., .98 / max(length(xy), 1e-4));
        normal = normalize(lFrame(normal, -vViewPosition, lT) * lNz(xy));
      } else normal = normalize((viewMatrix * vec4(lNW, 0.)).xyz);`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (uL3.x > .5) totalEmissiveRadiance *= la.a;')
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float lAO = 1. - lGr; reflectedLight.indirectDiffuse *= lAO; reflectedLight.indirectSpecular *= mix(1., lAO, .6); } // grime holds back the room's ambient light
      if (uL1.w > 0.) { // pile seen end-on is darker, seen along its length (the rim) lighter: a lobe as bright for a dark yarn as for a
        // light one (scaled by 1 / sqrt(albedo), the same as before at albedo .3), so a black velvet still glows at its rim
        vec3 sh = uL1.w * (.88 * pow(1. - saturate(dot(normal, geometryViewDir)), 2.5) * inversesqrt(max(diffuseColor.rgb, vec3(.012))) - .3);
        reflectedLight.directDiffuse *= 1. + sh; reflectedLight.indirectDiffuse *= 1. + sh; }`);
  const d = this.defines || {}, rep = (t, x, y) => { const u = t.replace(x, y); if (u === t) throw new Error('mat.js: a leaf\'s cheaper light no longer matches ' + x); return u; };
  // (opt-in defines, the cenote's leaves, cave.js) light that costs what a leaf a few pixels across is worth. AGV: the bounce grid read at the vertices
  // (both faces' ways; a crown's one), not per pixel
  if (d.AGV !== undefined) {
    s.vertexShader = 'uniform sampler2D tFix;\n' + agPars + 'varying vec4 vAGf, vAGb;\n' + rep(s.vertexShader, '#include <fog_vertex>', '#include <fog_vertex>\nvAGf = agBounce(vEW, normalize(vLN));\n#ifndef CROWN\n  vAGb = agBounce(vEW, -normalize(vLN));\n#endif');
    s.fragmentShader = 'varying vec4 vAGf, vAGb;\n' + rep(s.fragmentShader, 'vec4 ag = agBounce(vEW, inverseTransformDirection(normal, viewMatrix));', '\n#ifdef CROWN\n  vec4 ag = vAGf;\n#else\n  vec4 ag = gl_FrontFacing ? vAGf : vAGb;\n#endif\n'); }
  // IBLR: the probe's reflection taken as its diffuse light over pi (a rough leaf's is nearly that), not looked up along the reflected ray
  if (d.IBLR !== undefined) s.fragmentShader = rep(s.fragmentShader, '#include <lights_fragment_maps>', rep(THREE.ShaderChunk.lights_fragment_maps, 'radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', 'radiance += iblIrradiance * RECIPROCAL_PI;'));
  // FLATN: the vertex normal, no fine relief
  if (d.FLATN !== undefined) s.fragmentShader = rep(s.fragmentShader, /if \(uL0\.y < \.5\) \{ vec2 xy[\s\S]*?\} else normal = normalize\(\(viewMatrix \* vec4\(lNW, 0\.\)\)\.xyz\);/, '');
}
// A wire mesh (the option mesh: [pitch, wire diameter], pitch < 0 for a square mesh, else diamonds): no texture, the wires are
// worked out per pixel from the geometry's own UVs in metres, box-filtered over the pixel's footprint (a little wider, so no moire),
// and their share of the pixel is the alpha (blended). Far, the share eases to
// the mesh's mean density: a steady veil, never a crawl. Close, the wire's round section bends the normal (a highlight along it).
const meshGLSL = `
  vec2 meshI(vec2 t, float w) { return floor(t) * w + clamp(fract(t) - (.5 - .5 * w), 0., w); } // the integral of the wire train (wires at fract .5)
  vec2 meshR(vec2 q, float p) { return (p < 0. ? q : vec2(q.x + q.y, q.x - q.y) * .70711) / abs(p); }
  vec3 meshCov(vec2 q, float p, float d, float k) { vec2 r = meshR(q, p); float w = d / abs(p); vec2 f = max(fwidth(r) * k, vec2(1e-4));
    vec2 c = mix((meshI(r + .5 * f, w) - meshI(r - .5 * f, w)) / f, vec2(w), smoothstep(.12, .42, f)); return vec3(1. - (1. - c.x) * (1. - c.y), max(f.x, f.y), w); }
`;
const col3 = c => new THREE.Vector3(...c);
// A library material, not registered with any zone (M does that). o: the LIB entry's options overridden by the caller's.
// Own options: tri (triplanar), uv: [u, v] metres per UV unit of the geometry's own UVs (1, 1 for build.js's box projection), swap,
// floor (the height its dirt gathers at, 0 if not given), and roughness: the mean roughness wanted (the set's own if not given).
function libMat(name, o = {}) {
  const [setName, def] = LIB[name] || [name, {}], s = sets[setName], t = libTex(setName);
  o = { detail: 0, dm: .1, macro: 0, grime: .18, fine: 0, grid: 0, dirt: 0, wear: 0, dirtCol: [.6, .58, .54], edgeCol: [.8, .8, .8], vary: 0, sheen: 0, back: 1, uv: [1, 1], floor: 0, ...def, ...o };
  const props = {};
  for (const k in o) {
    if (libKeys.includes(k)) continue;
    // a library material's maps are its own: another map would take one of the texture units left and be ignored or overwritten
    if (/map$/i.test(k)) throw new Error(`library material ${name}: no ${k} (the library packs its own maps)`);
    props[k] = o[k];
  }
  const m = S({ roughness: o.roughness == null ? 1 : o.roughness / s.r0, metalness: 1, ...props });
  if (o.emit) { m.emissive.set(o.emit[0]); m.emissiveIntensity = o.emit[1]; noCast.add(m); }
  m.userData.libU = { uLod, tLA: { value: t.A.texture }, tLB: { value: t.B.texture }, tLD: { value: detailTex },
    uL0: { value: new THREE.Vector4(1 / s.m, o.tri ? 1 : 0, 1 / o.dm, o.detail) }, uL1: { value: new THREE.Vector4(o.wear, o.dirt, o.vary, o.sheen) },
    uL2: { value: new THREE.Vector4(1, o.floor, o.uv[0], o.uv[1]) }, uL3: { value: new THREE.Vector4(o.emit ? 1 : 0, o.back, o.macro, o.swap ? 1 : 0) },
    uL4: { value: new THREE.Vector4(o.grime, o.fine, o.mesh ? o.mesh[0] : 0, o.mesh ? o.mesh[1] : 0) }, uLDirt: { value: col3(o.dirtCol) }, uLEdge: { value: col3(o.edgeCol) }, uLGrid: { value: o.grid } };
  m.onBeforeCompile = libCompile; m.userData.lib = name; m.userData.envU = envBoxU();
  if (o.shade) { m.userData.envU.uShade = { value: V(...o.shade) }; m.defines = { SHADE: '' }; }
  if (o.fixR) { m.userData.envU.uFixR = { value: o.fixR * o.fixR }; m.defines = { ...m.defines, FIXR: '' }; }
  // leaf: its alpha scaled up with the mip level (in all three pictures), so the averaged mips keep a crown's density far off instead of thinning its leaflets to threads
  if (o.leaf) { m.defines = { ...m.defines, LEAF: o.leaf.toFixed(3) }; m.alphaTest = .3; m.alphaToCoverage = true; m.side = THREE.DoubleSide; m.transparent = true; m.blending = THREE.NoBlending; // transparent only so the water's depth pre-pass (and the lamps' shadow atlas) leave it out: they draw it whole, uncut (dark boxes in the pool's mirror); unblended, so the same picture
    t.cutout = true; // the albedo's alpha is also used by raw shadow traversals on other room layers
    // leaf: the light let through (1 about as much as a thin leaf)
    const d = m.userData.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); // its shadow cut out as it is (three gives a custom depth material no map)
    d.onBeforeCompile = s => { s.uniforms.tCut = { value: t.A.texture }; s.vertexShader = 'varying vec2 vCut;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut = uv;');
      s.fragmentShader = 'varying vec2 vCut; uniform sampler2D tCut;\n' + s.fragmentShader.replace('#include <alphatest_fragment>', o.leafSoft
        // leafSoft (opt-in, the cenote's canopy): the cut-out blurred by leafSoft mip levels and kept by a 4 x 4 ordered dither, so the sun's filter
        // casts each spray as a soft-edged part shadow (the penumbra of leaves metres up), not a hard-cut silhouette in texel squares
        ? `{ ivec2 b = ivec2(gl_FragCoord.xy) & 3; const float BY[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
            if (min(1., 1.25 * texture(tCut, vCut, ${o.leafSoft.toFixed(2)}).a) <= (BY[b.x + 4 * b.y] + .5) / 16.) discard; }`
        : 'if (texture2D(tCut, vCut).a * (1. + .3 * max(0., log2(max(length(dFdx(vCut)), length(dFdy(vCut))) * float(textureSize(tCut, 0).x)))) < .3) discard;'); };
    d.customProgramCacheKey = () => o.leafSoft ? 'leafDepthSoft' + o.leafSoft : 'leafDepth';
    // and its picture in the AO pass's normals and depth, cut out the same way (post.js draws it there), so the fog, AO and temporal pass use its own depth
    const n = m.userData.normal = new THREE.MeshNormalMaterial({ blending: THREE.NoBlending, side: THREE.DoubleSide });
    n.onBeforeCompile = s => { s.uniforms.tCut = { value: t.A.texture }; s.vertexShader = 'varying vec2 vCut;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut = uv;');
      s.fragmentShader = 'varying vec2 vCut; uniform sampler2D tCut;\n' + s.fragmentShader.replace('#include <logdepthbuf_fragment>', 'if (texture2D(tCut, vCut).a * (1. + .3 * max(0., log2(max(length(dFdx(vCut)), length(dFdy(vCut))) * float(textureSize(tCut, 0).x)))) < .3) discard;\n#include <logdepthbuf_fragment>'); };
    n.customProgramCacheKey = () => 'leafNormal'; }
  if (o.triSkip) m.defines = { ...m.defines, TRISKIP: '' }; // its own program and text (libMainSkip; the cenote's rock)
  if (o.crown) m.defines = { ...m.defines, CROWN: '' }; // its own program: only the fixtures within fixR metres (a crown of thousands of small leaves ran all forty) // its own program (three keys programs by defines)
  if (o.mesh) { m.defines = { ...m.defines, MESH: '' }; m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; // one more program, for every wire mesh; blended, not by coverage (its 4 steps beat against the wires in arcs)
    // its shadow: the same wires at the shadow map's own footprint, the share of each 4 x 4 block of texels set by an ordered dither, so a
    // map too coarse for the wires (most of them) casts an even part shadow through its filter, and one fine enough casts the diamonds.
    // three reads it from the mesh: give each mesh in this material mesh.customDepthMaterial = m.userData.depth (else it casts solid)
    const d = m.userData.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), u = m.userData.libU;
    d.onBeforeCompile = s => { s.uniforms.uL2 = u.uL2; s.uniforms.uL4 = u.uL4;
      s.vertexShader = 'varying vec2 vMU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMU = uv;');
      s.fragmentShader = 'varying vec2 vMU; uniform vec4 uL2, uL4;\n' + meshGLSL + s.fragmentShader.replace('#include <alphatest_fragment>', `{ ivec2 b = ivec2(gl_FragCoord.xy) & 3;
        int a = b.x ^ b.y; float t = float((a & 1) << 3 | (b.y & 1) << 2 | (a & 2) | (b.y & 2) >> 1) / 16.; // 4 x 4 Bayer
        if (meshCov(vMU * uL2.zw, uL4.z, uL4.w, 1.).x <= t + 1. / 32.) discard; }`); };
    d.customProgramCacheKey = () => 'meshDepth'; }
  return m;
}
// noLamps(z) (opt-in, the cenote): a place no lamp can reach (none within its reach of the place's box; its light is fixtures and sun) drops the
// lamps' unrolled loop from its materials: the nine spot lights' info, cone tests and shadow code and their nine light-space varyings were
// carried by every pixel (a fifth of the cenote's scene pass) for nothing. Called last in the place's file: the chunks that name them inlined,
// every count of spot lights read as 0. Each program keyed apart from the same material elsewhere.
const SPOT = /NUM_SPOT_LIGHT(S|_MAPS|_COORDS|_SHADOWS_WITH_MAPS|_SHADOWS)\b/g, spotChunks = ['lights_pars_begin', 'lights_fragment_begin', 'shadowmap_pars_fragment', 'shadowmap_pars_vertex', 'shadowmap_vertex', 'shadowmask_pars_fragment', 'worldpos_vertex'];
function noLamps(z) {
  for (const m of z.mats) { if (!m.userData.envU || m.userData.noLamps) continue; const f = m.onBeforeCompile, k = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey.bind(m) : () => f.toString();
    m.userData.noLamps = true; m.customProgramCacheKey = () => 'noLamps|' + k();
    m.onBeforeCompile = function (s, r) { f.call(this, s, r); for (const t of ['vertexShader', 'fragmentShader']) { let c = s[t]; for (const n of spotChunks) c = c.replaceAll(`#include <${n}>`, THREE.ShaderChunk[n]); s[t] = c.replace(SPOT, '0'); } }; }
}
// bakeFix(z, mats) (opt-in, the cenote; the material carries the define FIXB from the start, so its program is made at load): nothing a zone's fixtures light
// on these materials moves, so their light is worked out once per vertex, after lights.js has baked the fixtures' shadow maps, by the same
// code as the live loop (fixMain, its light summed instead of shaded): the colour (before uLampCol, which stays live) and the dominant way
// times how directional it is, both in world space, as two half-float attributes (the colour's fourth: the share of it left in the
// pool's pictures, which raise every fixture's range threshold fourfold, uFixK). The shader (fixMain, FIXB) shades the directional share
// as one light from that way (the surface's own relief and its highlight answer to it) and the rest as even diffuse light. A fixture's light
// within 4 m stays live (fading over 2.5-4 m, the bake's share the rest): there it turns and falls off faster than the vertices could hold.
const bakeMain = [['{ vec3 nW = inverseTransformDirection(geometryNormal, viewMatrix);', '{ vec3 nW = vBN;'],
  [/IncidentLight fx; fx\.direction = normalize\(\(viewMatrix \* vec4\(-dL, 0\.\)\)\.xyz\); fx\.color = uLampCol \* (texelFetch\(tFixP, ivec2\(3, fi\), 0\)\.rgb \* wt \* k \* vis); fx\.visible = true;\s*RE_Direct\([^;]*;/,
    'vec3 fd = normalize(-dL), fc = $1 * max(dot(nW, fd), 0.); bC += fc; float fl = dot(fc, vec3(.2126, .7152, .0722)); bD += fd * fl; bS += ke < 4. * fw ? 0. : fl * smoothstep(4. * fw, 8. * fw, ke) / max(smoothstep(fw, 2. * fw, ke), 1e-6);']]
  .reduce((t, [a, b]) => { const u = t.replace(a, b); if (u === t) throw new Error('mat.js: fixMain changed under bakeFix'); return u; }, fixMain);
function bakeFix(z, mats) {
  const t0 = performance.now(), W = 4096, geos = new Set(); scene.traverse(o => { if (!o.isMesh || !mats.includes(o.material)) return; if (!o.matrixWorld.equals(new THREE.Matrix4())) throw new Error('bakeFix: meshes in world space'); geos.add(o.geometry); });
  const u = { ...mats[0].userData.envU, uLampCol: { value: new THREE.Color(1, 1, 1) }, uW: { value: W } };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, defines: { FIXBAKE: '', ...(mats[0].defines?.FIXS ? { FIXS: mats[0].defines.FIXS } : {}) }, blending: THREE.NoBlending, depthTest: false, depthWrite: false,
    vertexShader: `uniform int uW, uH; out vec3 vEW, vBN; void main() { vEW = position; vBN = normalize(normal); int i = gl_VertexID;
      gl_Position = vec4((vec2(i % uW, i / uW) + .5) / vec2(uW, uH) * 2. - 1., 0., 1.); gl_PointSize = 1.; }`,
    fragmentShader: `#include <common>\n${fixPars}\n in vec3 vEW, vBN; layout(location = 0) out highp uvec4 bOut;
      void main() { vec3 bC = vec3(0.), bD = vec3(0.); float bS = 0.; ${bakeMain} bOut = uvec4(packHalf2x16(bC.rg), packHalf2x16(vec2(bC.b, bS / max(dot(bC, vec3(.2126, .7152, .0722)), 1e-9))), packHalf2x16(bD.xy), packHalf2x16(vec2(bD.z, 0.))); }` });
  const sc = new THREE.Scene(), cam = new THREE.Camera(), gl = renderer.getContext(), was = renderer.getRenderTarget(), sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; // (a draw with shadows on would take a sun map's pending redraw)
  for (const g of geos) { const n = g.attributes.position.count, H = Math.ceil(n / W), rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedIntType, format: THREE.RGBAIntegerFormat, internalFormat: 'RGBA32UI', depthBuffer: false });
    if (!g.attributes.normal) throw new Error('bakeFix: a geometry with normals (the vertex is its texel)');
    u.uH = { value: H }; const p = new THREE.Points(g, m); p.frustumCulled = false; sc.add(p); renderer.setRenderTarget(rt);
    const index = g.index; g.setIndex(null); // gl_VertexID writes each unique vertex to its own texel
    try { renderer.render(sc, cam); } finally { g.setIndex(index); sc.remove(p); }
    const px = new Uint32Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA_INTEGER, gl.UNSIGNED_INT, px); rt.dispose();
    const c = new Uint32Array(2 * n), d = new Uint32Array(2 * n); for (let i = 0; i < n; i++) { c[2 * i] = px[4 * i]; c[2 * i + 1] = px[4 * i + 1]; d[2 * i] = px[4 * i + 2]; d[2 * i + 1] = px[4 * i + 3]; }
    for (const [k, a] of [['fxC', c], ['fxD', d]]) g.setAttribute(k, new THREE.Float16BufferAttribute(new Uint16Array(a.buffer), 4).onUpload(function () { this.array = null; })); }
  renderer.resetState(); renderer.setRenderTarget(was); renderer.shadowMap.enabled = sm; m.dispose(); performance.measure('load: fixtures baked at the vertices', { start: t0 });
}
const libCache = new Map();
// M(zone, name, options): the library material `name` (see LIB) for that zone, which then takes the zone's baked light and
// reflections. The same call returns the same material. zone null: a material no zone lights (emitters).
function M(z, name, o = {}) {
  const key = (z ? z.id : '') + '|' + name + '|' + JSON.stringify(o);
  let m = libCache.get(key);
  if (!m) { m = libMat(name, o); libCache.set(key, m); if (z) z.mats.push(m); if (o.nook) z.nook.mats.push(m); } // nook: its own material, reflecting the zone's roofed corner (lights.js)
  return m;
}
// The pools' light: what the tiles and the water share to look up the light picture each sheet traces forward through the simulation's
// ripples (water.js). An undisturbed pool is still: its picture is flat.
const causticsGLSL = `
  vec3 causticPath(vec3 position) { // -> the surface point whose undisturbed light ray reaches this point under water (the light picture's coordinates), and the ray's length
    float depth = max(0., ${WY} - position.y);
    vec3 lightRay = refract(-normalize(uCausDir), vec3(0., 1., 0.), .75);
    float travel = depth / max(.35, -lightRay.y);
    return vec3(position.xz - lightRay.xz * travel, travel);
  }
  float causStrength() { return uCausDir.y < .999 ? sqrt(uCaus) : min(1., 4. * uCaus); } // sun: the whole traced light; a lamp pool's: up to all of it (straight down, the surface bends it two or three times less than the low sun's, so it is fainter already); caus .25 (the gallery) takes it all; 0 while the plan is drawn
`;
const glow = S({ color: 0, emissive: 0xffedc0, emissiveIntensity: 14 }); // frosted windows and light wells
const seaMat = S({ color: 0x0f4652, roughness: .05, normalMap: wn0, normalScale: new THREE.Vector2(.5, .5) });
seaMat.onBeforeCompile = envCompile; seaMat.userData.envU = envBoxU(); // no box (the open sea): the plain lookup, but the same program as P()'s water
const noCast = new Set([glow, seaMat]); // materials whose meshes cast no shadow (library emitters add themselves)
const bakingU = { value: 0 }; // 1 while lights.js bakes the rooms' light
const lampOn = M(null, 'troffer'), lampOff = libMat('trofferOff', { roughness: .35 }); // the ceiling panel lit, and dead (bA bakes its light)

// Tile shader extras: caustics under water, rippling reflected light on walls above it, a coloured tile band below a
// given height (box-projected reflections come with the library shader underneath).
function tileFX(m, z) {
  const u = z.tileU = { uTime, uBaking: bakingU, uBand: { value: z.band }, uBandCol: { value: new THREE.Color(...z.bandCol) }, uShimmer: { value: z.shimmer },
              uLight: { value: null }, uPond: { value: new THREE.Vector4(0, 0, 1, 1) }, // this zone's pool's light picture, filled in when the pool is made
              uCaus: { value: z.caus || .45 }, uCausDir: { value: z.caus >= .9 ? sunDir : V(0, 1, 0) } }; // caustic strength: full only where the sun reaches
  m.userData.tileU = u; // water.js: the meshes its light falls on
  const lib = m.onBeforeCompile; // a library material underneath: its shader first
  m.onBeforeCompile = function (s, r) {
    lib.call(this, s, r);
    const LB = THREE.ShaderChunk.lights_fragment_begin, DM = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', i = LB.indexOf(DM), j = LB.indexOf('#endif', LB.indexOf('#pragma unroll_loop_end', i)) + 6;
    if (i < 0 || !s.fragmentShader.includes('#include <lights_fragment_begin>')) throw new Error("pool tiles: three's lights_fragment_begin changed"); // the sun's own share of direct light, taken round its loop
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', (LB.slice(0, i) + 'vec3 causSun0 = reflectedLight.directDiffuse;\n' + LB.slice(i, j) + '\ncausSun = reflectedLight.directDiffuse - causSun0;\n' + LB.slice(j)))
    Object.assign(s.uniforms, u);
    s.fragmentShader = `float causShare = 0.; vec3 causSun = vec3(0.), causLamp = vec3(0.); uniform float uTime, uBand, uShimmer, uCaus, uBaking; uniform vec3 uBandCol, uCausDir; uniform sampler2D uLight; uniform vec4 uPond;
      ${causticsGLSL}
    ` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vEW.y < uBand) diffuseColor.rgb *= uBandCol;
        float wet = 1. - smoothstep(0., .06, abs(vEW.y + ${-WY})); diffuseColor.rgb *= 1. - .3 * wet; // the waterline leaves a wet band`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= 1. - .6 * wet;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (uCaus == 0.) gl_FragColor.a = causShare; // drawing the plan (caustics off): its alpha carries the share of diffuse light that is direct, for the water to put the net on')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (vEW.y < ${WY}) { // light focused by the surface (traced forward through it, water.js), from the pool's light picture at the surface point it comes through
          vec3 path = causticPath(vEW);
          float c = (texture2D(uLight, (path.xy - uPond.xy) / (uPond.zw - uPond.xy)).r - 1.) * causStrength(); // none while the plan is drawn
          vec3 lit = reflectedLight.directDiffuse - causLamp; // the direct light that came down through the surface (not the lamps in the water)
          if (uCausDir.y < .999 && (uBaking == 0. || uCaus == 0.)) lit -= 0.4845 * causSun; // the sun's own light reaches the floor at .5 in all (the art director's call: coloured tile between the lines, both references); other direct light as before. Not while the rooms' light is baked (the bounce off the floor stays as it was), but in the plan
          lit *= (1. + c) * (uCausDir.y < .999 ? .97 * exp(-vec3(.42, .085, .06) * path.z) : vec3(1.)); // direct light only, so each light's own shadow cuts the net; sunlight also loses what the surface reflects and the water absorbs on its way down
          reflectedLight.directDiffuse = lit + causLamp;
          causShare = dot(lit, vec3(.3, .6, .1)) / max(dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(.3, .6, .1)), 1e-6); }
        else if (uShimmer > 0.) reflectedLight.indirectDiffuse *= 1. + uShimmer * (texture2D(uLight, clamp((vEW.xz - uPond.xy) / (uPond.zw - uPond.xy), 0., 1.), 2.).r - 1.) * smoothstep(.2, 1.2, vEW.y - ${WY}) * exp((${WY} - vEW.y) * .3); // the nearest water's light, blurred`);
  };
  if (indexSafeCompiles.has(lib)) indexSafeCompiles.add(m.onBeforeCompile);
  return m;
}
const poolMats = z => { z.tile = tileFX(libMat('poolTile'), z); z.mats.push(z.tile); z.metal = M(z, 'chrome'); }; // a pool room's tiles and metal fittings: each pool place calls this
const P = (z, o) => { // a plain material that takes the zone's ambient light
  const m = S(o); m.onBeforeCompile = envCompile; m.userData.envU = envBoxU(); z.mats.push(m); return m; };
const neonCache = new Map();
const neon = (c, k = 6) => { const key = c + '|' + k; let m = neonCache.get(key); if (!m) { m = S({ color: 0, emissive: c, emissiveIntensity: k }); noCast.add(m); neonCache.set(key, m); } return m; };
const voidMat = S({ color: 0x040404, roughness: 1 });
const labelCache = new Map();
const label = (text, w, h, color = '#fff', bg = '#000', k = 3) => { // glowing lettering on a plate
  const key = `${text}|${w}|${h}|${color}|${bg}|${k}`;
  let mat = labelCache.get(key);
  if (!mat) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(256 * w / h); c.height = 256;
    g.fillStyle = bg; g.fillRect(0, 0, c.width, 256); g.fillStyle = color; g.font = '600 150px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const t0 = performance.now(); g.fillText(text, c.width / 2, 136, c.width * .86);
    label.first ||= performance.measure('load: first sign', { start: t0 }); // its font's start-up stalled the load for seconds before index.html drew it first (tools/test.mjs)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxA;
    mat = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k, k, k) });
    labelCache.set(key, mat);
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
};
const sign = (text, x, y, z, ry, w, h, ...style) => { const m = label(text, w, h, ...style); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };
// A ball painted by direction: paint(x, y, z) of a unit vector -> colour, one colour per face so the edges between colours are crisp.
// Its own mesh, casting and taking shadows, in a material that takes the zone's ambient light.
function paintedBall(z, r, paint, o) {
  const g = new THREE.SphereGeometry(r, 48, 32).toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) { c.set(paint(...[0, 1, 2].map(k => (p.getComponent(i, k) + p.getComponent(i + 1, k) + p.getComponent(i + 2, k)) / (3 * r)))); for (let j = 0; j < 3; j++) c.toArray(col, (i + j) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, P(z, { vertexColors: true, ...o })); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
const beachBall = z => paintedBall(z, .25, (x, y, zc) => Math.abs(y) > .93 ? 0xf4f0e6 : [0xe8402e, 0xf4f0e6, 0xf6c22b, 0xf4f0e6, 0x2f7fd8, 0xf4f0e6][Math.floor((Math.atan2(zc, x) / Math.PI + 1) * 3) % 6], { roughness: .28 }); // six vinyl gores, white caps
const wallMat = (z, color, o) => M(z, 'plaster', { color, ...o }); // painted plaster in any colour

export { FT, FA, NL, SNL, uFixK, S, M, libMat, LIB, causticsGLSL, bakingU, lampOn, lampOff, glow, seaMat, noCast, tileFX, poolMats, noLamps, bakeFix, P, neon, voidMat, label, sign, wallMat, paintedBall, beachBall, canIndex };
