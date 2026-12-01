// Ultra-minimal self-contained single-file build of dreamcore:
// bundles js/ + vendored three.js, strips dev-only modules, prunes unused Three.js ShaderChunks / ShaderLibs /
// serialization / WebXR / Morphtargets, minifies GLSL + HTML/CSS, mangles JS via terser, compresses with Zopfli
// deflate-raw, and packs into valid UTF-8 Base122 with a ~474 B native DecompressionStream self-extractor.
//
//   node tools/bundle-ultra.mjs [out]    writes dreamcore-ultra.html at the repo root by default
//
// Build-time npm tools (esbuild, terser, @gfx/zopfli) are cached in the OS temp folder so the repo stays free of node_modules.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_HTML = process.argv[2] || join(ROOT, 'dreamcore-ultra.html');

// ---------------------------------------------------------------------------
// Load build-time dependencies from OS temp cache (keeps repo free of node_modules)
// ---------------------------------------------------------------------------
async function loadTools() {
  const cacheDir = join(tmpdir(), 'dreamcore-ultra-deps');
  const pkgPath = join(cacheDir, 'package.json');
  const need = ['esbuild', 'terser', '@gfx/zopfli'];
  const missing = () => need.some(p => !existsSync(join(cacheDir, 'node_modules', ...p.split('/'))));
  if (missing()) {
    mkdirSync(cacheDir, { recursive: true });
    if (!existsSync(pkgPath)) writeFileSync(pkgPath, '{"private":true}\n');
    console.log(`Installing build tools into ${cacheDir}...`);
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    execFileSync(npm, ['install', '--no-audit', '--no-fund', ...need], { cwd: cacheDir, stdio: 'inherit', shell: process.platform === 'win32' });
  }
  const req = createRequire(pkgPath);
  const esbuild = await import(pathToFileURL(req.resolve('esbuild')).href);
  const { minify: terserMinify } = await import(pathToFileURL(req.resolve('terser')).href);
  let zopfli = null;
  try { zopfli = req('@gfx/zopfli'); } catch {}
  return { esbuild, terserMinify, zopfli };
}

// ---------------------------------------------------------------------------
// Safe GLSL minifier
// Preserves all preprocessor lines (#...) on their own lines, strips comments,
// collapses whitespace without breaking tokens or GLSL syntax.
// ---------------------------------------------------------------------------
function minifyGLSL(src, preserveAnchors = []) {
  const out = src.replace(/\/\*[\s\S]*?\*\//g, '');
  const lines = out.split(/\r?\n/);
  const result = [];
  for (const raw of lines) {
    if (preserveAnchors.some(a => raw.includes(a))) {
      result.push(raw);
      continue;
    }
    let line = raw.replace(/\/\/.*$/, '').trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      result.push(line.replace(/[ \t]+/g, ' '));
    } else {
      line = line.replace(/[ \t]+/g, ' ');
      line = line
        .replace(/ ?([,;{}()[\]?:]) ?/g, '$1')
        .replace(/ ?([=<>!/*%&|^]=?|<<=?|>>=?) ?/g, '$1')
        .replace(/ ?\+= ?/g, '+=')
        .replace(/ ?-= ?/g, '-=')
        .replace(/ ?&& ?/g, '&&')
        .replace(/ ?\|\| ?/g, '||');
      line = line.replace(/([^+\s]) \+ ([^+\s_])/g, '$1+$2');
      line = line.replace(/([^-\s]) - ([^-\s_])/g, '$1-$2');
      if (result.length && !result[result.length - 1].startsWith('#') && !preserveAnchors.some(a => result[result.length - 1].includes(a))) {
        const prev = result[result.length - 1];
        const needSpace = /[A-Za-z0-9_]$/.test(prev) && /^[A-Za-z0-9_]/.test(line);
        result[result.length - 1] = prev + (needSpace ? ' ' : '') + line;
      } else {
        result.push(line);
      }
    }
  }
  let joined = result.join('\n');
  if (result.length && result[0].startsWith('#')) joined = '\n' + joined;
  if (result.length && result[result.length - 1].startsWith('#')) joined += '\n';
  return joined;
}

// ---------------------------------------------------------------------------
// Balanced-brace method stripper (for Three.js r170 class methods)
// ---------------------------------------------------------------------------
function stripBalancedMethods(src, regex) {
  let out = '', last = 0, removed = 0, count = 0;
  for (const m of src.matchAll(regex)) {
    const start = m.index;
    let i = start + m[0].length - 1;
    let depth = 0, inStr = null, esc = false, inLineCmt = false, inBlkCmt = false;
    for (; i < src.length; i++) {
      const ch = src[i], nx = src[i + 1];
      if (inLineCmt) { if (ch === '\n') inLineCmt = false; continue; }
      if (inBlkCmt) { if (ch === '*' && nx === '/') { inBlkCmt = false; i++; } continue; }
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === inStr) inStr = null;
        continue;
      }
      if (ch === '/' && nx === '/') { inLineCmt = true; i++; continue; }
      if (ch === '/' && nx === '*') { inBlkCmt = true; i++; continue; }
      if (ch === "'" || ch === '"' || ch === '`') { inStr = ch; continue; }
      if (ch === '{') depth++;
      else if (ch === '}') { depth--; if (depth === 0) break; }
    }
    if (depth === 0) {
      out += src.slice(last, start);
      removed += i - start + 1;
      count++;
      last = i + 1;
    }
  }
  out += src.slice(last);
  return { code: out, removed, count };
}

// ---------------------------------------------------------------------------
// Three.js dead-code & shader pruning (preserving every splice anchor used by the game)
// ---------------------------------------------------------------------------
const THREE_ANCHORS = [
  'struct SpotLightShadow {',
  'struct DirectionalLightShadow {',
  'float shadow = 1.0;',
  'unpackRGBAToDepth( texture2D( depths, uv ) )',
  'float getShadow( sampler2D shadowMap,',
  '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )',
  '#elif defined( SHADOWMAP_TYPE_VSM )',
  '\tfloat getShadow( sampler2D',
  '\tvec2 cubeToUV',
  'uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];',
  'uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];',
  'getShadow( spotShadowMap[ i ]',
  'spotLight.shadowRadius',
  'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow(',
  'vec3 geometryPosition = - vViewPosition;',
  '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )',
  '#pragma unroll_loop_end',
  'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );',
];

function optimizeThreeSource(src, extraChunkRefs) {
  const scIdx = src.indexOf('const ShaderChunk = {');
  const scEnd = src.indexOf('};', scIdx) + 2;
  const scBlock = src.slice(scIdx, scEnd);

  const chunkEntries = [];
  for (const m of scBlock.matchAll(/^\t([A-Za-z0-9_]+):\s*([A-Za-z0-9_$]+),?$/gm)) {
    chunkEntries.push([m[1], m[2]]);
  }

  const SKIP_MINIFY_CHUNKS = new Set([
    'shadowmap_pars_vertex',
    'shadowmap_pars_fragment',
    'shadowmask_pars_fragment',
    'lights_fragment_begin',
    'envmap_physical_pars_fragment',
  ]);

  const varToKey = new Map(chunkEntries.map(([k, v]) => [v, k]));
  const regionStart = src.indexOf('var alphahash_fragment =');
  if (regionStart < 0 || scIdx < 0) throw new Error('Could not locate ShaderChunk region in three.module.js');

  const prefix = src.slice(0, regionStart);
  let region = src.slice(regionStart, scIdx);
  let suffix = src.slice(scIdx);

  const keyValues = new Map();
  for (const m of region.matchAll(/^(?:var|const) ([A-Za-z0-9_$]+) = ("(?:[^"\\]|\\.)*");$/gm)) {
    const k = varToKey.get(m[1]);
    if (k) keyValues.set(k, JSON.parse(m[2]));
  }

  const roots = new Set([
    'meshbasic_vert', 'meshbasic_frag',
    'meshphysical_vert', 'meshphysical_frag',
    'depth_vert', 'depth_frag',
    'meshnormal_vert', 'meshnormal_frag',
    'background_vert', 'background_frag',
    'backgroundCube_vert', 'backgroundCube_frag',
    'cube_vert', 'cube_frag',
    'equirect_vert', 'equirect_frag',
    'shadow_vert', 'shadow_frag',
    'distanceRGBA_vert', 'distanceRGBA_frag',
    'vsm_vert', 'vsm_frag',
    'shadowmap_pars_vertex', 'shadowmap_pars_fragment', 'shadowmask_pars_fragment',
    'lights_fragment_begin', 'envmap_physical_pars_fragment',
    'clipping_planes_pars_vertex', 'clipping_planes_vertex', 'clipping_planes_fragment',
    'tonemapping_pars_fragment', 'colorspace_pars_fragment',
    ...extraChunkRefs,
  ]);

  const reachable = new Set();
  const queue = [...roots];
  while (queue.length) {
    const k = queue.shift();
    if (reachable.has(k)) continue;
    reachable.add(k);
    const val = keyValues.get(k);
    if (!val) continue;
    for (const inc of val.matchAll(/#include\s*<([A-Za-z0-9_]+)>/g)) {
      if (!reachable.has(inc[1])) queue.push(inc[1]);
    }
  }

  region = region.replace(/^((?:var|const) ([A-Za-z0-9_$]+) = )("(?:[^"\\]|\\.)*");$/gm, (full, decl, varName, strLit) => {
    const chunkKey = varToKey.get(varName);
    if (!chunkKey) return full;
    const val = JSON.parse(strLit);
    if (!reachable.has(chunkKey)) return decl + '"";';
    if (!SKIP_MINIFY_CHUNKS.has(chunkKey)) return decl + JSON.stringify(minifyGLSL(val, THREE_ANCHORS)) + ';';
    return full;
  });

  // Prune unused ShaderLib entries
  for (const name of ['lambert', 'phong', 'toon', 'matcap', 'points', 'dashed', 'sprite']) {
    const m = suffix.match(new RegExp(`\\n\\t${name}:\\s*\\{`));
    if (!m) continue;
    const start = m.index;
    let i = start + m[0].length - 1, depth = 0;
    for (; i < suffix.length; i++) {
      if (suffix[i] === '{') depth++;
      else if (suffix[i] === '}') { depth--; if (depth === 0) break; }
    }
    if (suffix[i + 1] === ',') i++;
    suffix = suffix.slice(0, start) + suffix.slice(i + 1);
  }

  let combined = prefix + region + suffix;

  // Stub unused subsystems (WebXRManager, WebGLMorphtargets)
  combined = combined.replace(
    'const xr = new WebXRManager( _this, _gl );',
    'const xr = { enabled: false, isPresenting: false, cameraAutoUpdate: false, addEventListener() {}, removeEventListener() {}, dispose() {}, getCamera() {}, updateCamera() {}, setAnimationLoop() {}, getEnvironmentBlendMode() {}, hasDepthSensing() { return false; }, getDepthSensingMesh() {} };'
  );
  combined = combined.replace(
    'morphtargets = new WebGLMorphtargets( _gl, capabilities, textures );',
    'morphtargets = { update() {} };'
  );

  // Strip unused serialization methods and non-fatal console.warn calls
  combined = stripBalancedMethods(combined, /\n\ttoJSON\([^)]*\)\s*\{/g).code;
  combined = stripBalancedMethods(combined, /\n\tstatic fromJSON\([^)]*\)\s*\{/g).code;
  combined = combined.replace(/console\.warn\((?:[^()\n]|\([^()\n]*\))*\)/g, 'void 0');

  return combined;
}

// ---------------------------------------------------------------------------
// Game JS GLSL minification (safe for template literals containing GLSL)
// ---------------------------------------------------------------------------
function minifyGameShaders(src) {
  return src.replace(/`([^`]*?)`/g, (full, inner) => {
    if (inner.includes('onmessage') || inner.includes('agWork')) return full;
    if (inner.includes('/*fetch*/') || inner.includes('/*contact*/')) return full;
    const isGlsl = /\b(vec2|vec3|vec4|mat3|mat4|gl_Position|gl_FragColor|uniform\s+\w+|varying\s+\w+|#include\s*<|void\s+main\s*\()/.test(inner);
    if (!isGlsl) return full;
    const exprs = [];
    const masked = inner.replace(/\$\{[^}]*\}/g, m => {
      const id = `__EXPR_${exprs.length}__`;
      exprs.push(m);
      return id;
    });
    if (masked.includes('${')) return full;
    const min = minifyGLSL(masked, ['#include <']);
    const restored = min.replace(/__EXPR_(\d+)__/g, (_, i) => exprs[+i]);
    return '`' + restored + '`';
  });
}

// ---------------------------------------------------------------------------
// Base122 encoder & round-trip verifier
// 7 bits per UTF-8 byte (~14.29% overhead vs Base64's 33.33%), 100% valid UTF-8
// Escapes [0, 10, 13, 34, 60, 92] into 2-byte UTF-8 U+0100..U+04FF
// ---------------------------------------------------------------------------
const ILLEGAL = [0, 10, 13, 34, 60, 92];
const ILLEGAL_IDX = new Int8Array(128).fill(-1);
ILLEGAL.forEach((b, i) => { ILLEGAL_IDX[b] = i; });

function encodeBase122(buf) {
  let bitPos = 0;
  const totalBits = buf.length * 8;
  const get7 = () => {
    if (bitPos >= totalBits) return -1;
    const byteIdx = bitPos >> 3, bitOff = bitPos & 7;
    let val = (buf[byteIdx] << bitOff) & 0xff;
    if (bitOff > 1 && byteIdx + 1 < buf.length) val |= buf[byteIdx + 1] >> (8 - bitOff);
    bitPos += 7;
    return val >> 1;
  };
  const out = [];
  for (;;) {
    const b1 = get7();
    if (b1 < 0) break;
    const k = ILLEGAL_IDX[b1];
    if (k < 0) {
      out.push(String.fromCharCode(b1));
    } else {
      const b2 = get7();
      if (b2 < 0) out.push(String.fromCharCode(0x100 + (7 << 7) + b1));
      else out.push(String.fromCharCode(0x100 + (k << 7) + b2));
    }
  }
  return out.join('');
}

function verifyBase122(str, expected) {
  const I = ILLEGAL, o = [];
  let c = 0, b = 0;
  const p = v => { c = (c << 7) | v; b += 7; if (b >= 8) { b -= 8; o.push((c >> b) & 255); } };
  for (let i = 0; i < str.length; i++) {
    let x = str.charCodeAt(i);
    if (x < 128) p(x);
    else { x -= 256; const k = x >> 7; if (k < 7) p(I[k]); p(x & 127); }
  }
  if (o.length !== expected.length) throw new Error(`Base122 length mismatch: ${o.length} vs ${expected.length}`);
  for (let i = 0; i < expected.length; i++) if (o[i] !== expected[i]) throw new Error(`Base122 mismatch at byte ${i}`);
}

// ---------------------------------------------------------------------------
// Minify HTML + CSS
// ---------------------------------------------------------------------------
function minifyHTML(html) {
  const css = html.match(/<style>([\s\S]*?)<\/style>/)[1]
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>~])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();

  const body = html.match(/<body>([\s\S]*?)<\/body>/)[1]
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script type="module" src="js\/main\.js"><\/script>/, '')
    .replace(/<script>[\s\S]*?<\/script>/, '')
    .replace(/>\s*\n\s*</g, '><')
    .trim();

  return `<style>${css}</style>${body}`;
}

async function main() {
  const { esbuild, terserMinify, zopfli } = await loadTools();

  const extraChunkRefs = new Set();
  const scanIncludes = dir => {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, ent.name);
      if (ent.isDirectory()) scanIncludes(p);
      else if (ent.name.endsWith('.js')) {
        const s = readFileSync(p, 'utf8');
        for (const m of s.matchAll(/#include\s*<([A-Za-z0-9_]+)>/g)) extraChunkRefs.add(m[1]);
      }
    }
  };
  scanIncludes(join(ROOT, 'js'));
  scanIncludes(join(ROOT, 'vendor/three/examples/jsm'));

  const built = await esbuild.build({
    entryPoints: [join(ROOT, 'js/main.js')],
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    treeShaking: true,
    legalComments: 'none',
    plugins: [{
      name: 'dreamcore-ultra',
      setup(build) {
        build.onResolve({ filter: /^three$/ }, () => ({
          path: join(ROOT, 'vendor/three/build/three.module.js'),
        }));
        build.onResolve({ filter: /^three\/addons\// }, args => ({
          path: join(ROOT, 'vendor/three/examples/jsm', args.path.slice(13)),
        }));
        build.onResolve({ filter: /^\.\/(dev|zones\/(showroom|yard|prismroom))\.js$/ }, args => ({
          path: args.path,
          namespace: 'stub',
        }));
        build.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents: 'export {};',
          loader: 'js',
        }));
        build.onLoad({ filter: /three\.module\.js$/ }, args => ({
          contents: optimizeThreeSource(readFileSync(args.path, 'utf8'), extraChunkRefs),
          loader: 'js',
        }));
        build.onLoad({ filter: /[\\/]js[\\/].*\.js$/ }, args => {
          let src = readFileSync(args.path, 'utf8');
          if (args.path.endsWith('level.js')) {
            src = src.replace(/const q = new URLSearchParams[\s\S]*?prismroom\.js'\);/, '');
          }
          return { contents: minifyGameShaders(src), loader: 'js' };
        });
      },
    }],
  });

  const bundled = built.outputFiles[0].text;
  const { code: jsMin } = await terserMinify(bundled, {
    module: true,
    ecma: 2022,
    compress: {
      passes: 3,
      ecma: 2022,
      toplevel: true,
      unsafe_arrows: false, // Three.js calls functions with `new`
      unsafe_math: true,
      unsafe_methods: false,
      booleans_as_integers: false,
      drop_console: false,
      pure_getters: false,
    },
    mangle: { toplevel: true },
    format: { comments: false, ecma: 2022 },
  });

  const htmlMin = minifyHTML(readFileSync(join(ROOT, 'index.html'), 'utf8'));
  const fontWarm = `{const g=document.createElement("canvas").getContext("2d");g.font="600 150px Georgia, serif";g.fillText("EXIT",0,0);}`;
  const payloadBuf = Buffer.from(htmlMin + '\0' + fontWarm + jsMin, 'utf8');

  const deflated = zopfli
    ? Buffer.from(await zopfli.deflateAsync(payloadBuf, { numiterations: 50 }))
    : deflateRawSync(payloadBuf, { level: 9 });

  const b122 = encodeBase122(deflated);
  verifyBase122(b122, deflated);

  const finalHtml = `<!doctype html><!-- three.js r170 MIT --><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>dreamcore</title><link rel=icon href=data:,><body><script>(async s=>{let I=[0,10,13,34,60,92],o=[],c=0,b=0,p=v=>{c=c<<7|v;b+=7;if(b>=8)o.push(c>>(b-=8)&255)},i=0,x;for(;i<s.length;)x=s.charCodeAt(i++),x<128?p(x):(x-=256,x>>7<7&&p(I[x>>7]),p(x&127));let[h,j]=(await new Response(new Blob([new Uint8Array(o)]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text()).split("\\0"),e=document.createElement("script");document.body.innerHTML=h;e.type="module";e.textContent=j;document.body.append(e)})("${b122}")</script>`;

  mkdirSync(dirname(OUT_HTML), { recursive: true });
  writeFileSync(OUT_HTML, finalHtml, 'utf8');
  const bytes = Buffer.byteLength(finalHtml, 'utf8');
  console.log(`${OUT_HTML}: ${(bytes / 1024).toFixed(2)} KB (${bytes.toLocaleString()} B; payload ${(payloadBuf.length / 1024).toFixed(1)} KB -> ${(deflated.length / 1024).toFixed(1)} KB ${zopfli ? 'zopfli' : 'zlib'})`);
}

main().catch(e => { console.error(e); process.exit(1); });
