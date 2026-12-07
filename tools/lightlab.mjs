// The light lab: each lamp fitting alone in a dark grey cell (js/zones/lightlab.js), its light measured against physics.
//   node tools/lightlab.mjs [--port 8200] [--out screenshots/lightlab] [--only bowlSconce,troffer] [--json reports/lightlab.json]
// For each fitting, from linear HDR renders (no tone mapping, no post) with its ambient off (dev.look light.ambient 0, so direct light only):
// luminance along the wall above / below and beside the fitting, across the floor and the ceiling (lines 0.4 m beside it, 0.9 m on the ceiling,
// clear of the fitting), then prints: up:dn (wall above : below at 0.3-1.2 m from the source; a ceiling or standing fitting: ceiling : floor
// within 1.5 m), reach (m along the wall, beside the source, and across the floor before the light has fallen to a tenth of its peak there),
// slope (ln L against ln distance on the floor line past its peak, and what a bare isotropic point at the same place gives: -3 far off),
// edge (cm between 80 % and 20 % of the peak on the sharpest side of the wall's lines: under ~15 a hard cone edge), K and sat (the lit
// wall's colour as a temperature, McCamy, and 1 - min / max of its rgb, display-encoded), clip and black (% of the photo at or over 250 / under 8 of 255,
// as the game shows it at the cell's fixed exposure), bounce (how much the zone's own ambient adds to the floor line's mean: x times the direct).
// Photos: square-on and oblique with direct light only, and square-on with the ambient on; a contact sheet of them (tools/sheet.py).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const port = arg('port', '8200'), out = resolve(arg('out', 'screenshots/lightlab')), only = arg('only')?.split(',');
mkdirSync(out, { recursive: true });

async function page(o) {
  const THREE = await import('three'), { LAB } = await import('/js/zones/lightlab.js'), { emitters } = await import('/js/build.js');
  const { renderer: r, scene, camera: cam, zones } = dev, V = (x, y, z) => new THREE.Vector3(x, y, z);
  dev.hold = true;
  const lum = (a, i) => .2126 * a[i] + .7152 * a[i + 1] + .0722 * a[i + 2];
  function grab(W, H, pos, yaw, pitch, fov) { // a linear HDR render from pos; returns a sampler of world points
    const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType }), p = cam.position.clone(), q = cam.quaternion.clone(), f0 = cam.fov, a0 = cam.aspect;
    cam.position.copy(pos); cam.rotation.set(pitch, yaw, 0, 'YXZ'); cam.fov = fov; cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    r.setRenderTarget(rt); r.render(scene, cam); const a = new Float32Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, a); r.setRenderTarget(null); rt.dispose();
    const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    cam.position.copy(p); cam.quaternion.copy(q); cam.fov = f0; cam.aspect = a0; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    return P => { const v = new THREE.Vector4(P.x, P.y, P.z, 1).applyMatrix4(vp); if (v.w <= 0) return null; const x = Math.round((v.x / v.w * .5 + .5) * W - .5), y = Math.round((v.y / v.w * .5 + .5) * H - .5);
      if (x < 1 || y < 1 || x > W - 2 || y > H - 2) return null; const s = [0, 0, 0, 0];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = ((y + dy) * W + x + dx) * 4; s[0] += lum(a, i) / 9; s[1] += a[i] / 9; s[2] += a[i + 1] / 9; s[3] += a[i + 2] / 9; }
      return s; };
  }
  const photo = (x, y, z, yaw, pitch, fov) => { const f0 = cam.fov; cam.fov = fov; cam.updateProjectionMatrix(); dev.view(x, y, z, yaw, pitch);
    const c = r.domElement, url = c.toDataURL('image/png'), g = document.createElement('canvas'); g.width = c.width; g.height = c.height; const x2 = g.getContext('2d'); x2.drawImage(c, 0, 0);
    const d = x2.getImageData(0, 0, g.width, g.height).data; let clip = 0, black = 0; for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 1], d[i + 2]); if (m >= 250) clip++; if (m < 8) black++; }
    cam.fov = f0; cam.updateProjectionMatrix(); return { url, clip: 400 * clip / d.length, black: 400 * black / d.length }; };
  const res = [];
  for (const c of LAB.cells) { if (o.only && !o.only.includes(c.name)) continue;
    const z = zones[c.id], h = c.h, Z = c.z, em = emitters.filter(e => e.zone === z), fx = z.fix || [];
    const src = em.length ? em.reduce((s, e) => s.add(e.p), V(0, 0, 0)).divideScalar(em.length) : fx.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(fx.length);
    const kind = em.length ? `spot x${em.length} cone ${(em[0].angle * 180 / Math.PI).toFixed(0)}deg reach ${em[0].dist}m` : fx[0].seg ? `fixture line ${(2 * Math.hypot(...fx[0].seg)).toFixed(1)}m` : 'fixture point';
    dev.reset(c.x, Z + 4.5, 0, 0); dev.look.set({ all: { 'light.ambient': 0 } }); dev.step(40);
    const measure = () => {
      const wall = grab(800, 500, V(c.x, h / 2, Z + 5.9), 0, 0, 2 * Math.atan((h / 2 + .05) / 5.9) * 180 / Math.PI);
      const fov = 2 * Math.atan(3.05 / (h / 2)) * 180 / Math.PI, down = grab(512, 512, V(c.x, h / 2, Z + 3), 0, -Math.PI / 2, fov), up = grab(512, 512, V(c.x, h / 2, Z + 3), 0, Math.PI / 2, fov);
      const line = (g, n, f) => { const o = []; for (let i = 0; i <= n; i++) { const [t, P] = f(i / n), s = g(P); if (s) o.push([+t.toFixed(3), ...s]); } return o; };
      return { wallV: line(wall, 68, u => { const y = .05 + u * (h - .1); return [y, V(c.x - .4, y, Z + .002)]; }),
        wallH: line(wall, 116, u => { const x = c.a + .05 + u * (c.b - c.a - .1); return [x - c.x, V(x, Math.min(src.y, h - .3), Z + .002)]; }),
        floor: line(down, 116, u => { const zz = Z + .05 + u * 5.9; return [zz - Z, V(c.x - .4, .001, zz)]; }),
        ceil: line(up, 116, u => { const zz = Z + .05 + u * 5.9; return [zz - Z, V(c.x - .9, h - .001, zz)]; }) }; };
    const D = measure();
    const mean = (l, f) => { const s = l.filter(f); return s.length ? s.reduce((a, p) => a + p[1], 0) / s.length : 0; };
    const ys = src.y, dz = src.z - Z;
    const d0 = .15, d1 = Math.max(.25, Math.min(1.2, ys - .05, h - .05 - ys)); // the same distances above and below (a low fitting: what fits under it)
    const above = mean(D.wallV, p => p[0] > ys + d0 && p[0] < ys + d1), below = mean(D.wallV, p => p[0] < ys - d0 && p[0] > ys - d1);
    const ceilN = mean(D.ceil, p => Math.abs(p[0] - dz) < 1.5), floorN = mean(D.floor, p => Math.abs(p[0] - dz) < 1.5);
    const peakOf = l => l.reduce((m, p) => p[1] > m[1] ? p : m, [0, 0]);
    const reach = (l, at) => { const pk = peakOf(l), i0 = l.indexOf(pk), d = []; // from the source's place to the first tenth of the peak, each way from the peak; their mean (null: never that dim on the line)
      for (const dir of [-1, 1]) for (let i = i0; i >= 0 && i < l.length; i += dir) if (l[i][1] < .1 * pk[1]) { d.push(Math.abs(l[i][0] - at)); break; }
      return d.length ? d.reduce((a, b) => a + b) / d.length : null; };
    const edge = l => { const pk = peakOf(l), i0 = l.indexOf(pk); let best = null;
      for (const dir of [-1, 1]) { let a = null, b = null; for (let i = i0; i >= 0 && i < l.length; i += dir) { if (a == null && l[i][1] < .8 * pk[1]) a = l[i][0]; if (l[i][1] < .2 * pk[1]) { b = l[i][0]; break; } }
        if (a != null && b != null) { const w = Math.abs(b - a) * 100; if (best == null || w < best) best = w; } } return best; };
    const fl = D.floor.filter(p => p[1] > 0), pkF = peakOf(fl), tail = fl.filter(p => Math.abs(p[0] - dz) > Math.abs(pkF[0] - dz) + .2 && p[1] > pkF[1] * .02);
    const slope = (pts, f) => { if (pts.length < 4) return null; const X = pts.map(p => Math.log(Math.hypot(p[0] - dz, ys, .4))), Y = pts.map(f), mx = X.reduce((a, b) => a + b) / X.length, my = Y.reduce((a, b) => a + b) / Y.length;
      let n = 0, d = 0; X.forEach((x, i) => { n += (x - mx) * (Y[i] - my); d += (x - mx) ** 2; }); return d ? n / d : null; };
    const lit = D.wallV.concat(D.wallH), pkW = Math.max(...lit.map(p => p[1])), col = [0, 0, 0]; let cn = 0;
    for (const p of lit) if (p[1] > .3 * pkW) { col[0] += p[2]; col[1] += p[3]; col[2] += p[4]; cn++; }
    const enc = v => v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055, [R, G, B] = col.map(v => v / Math.max(cn, 1)), X = .4124 * R + .3576 * G + .1805 * B, Y = .2126 * R + .7152 * G + .0722 * B, Zc = .0193 * R + .1192 * G + .9505 * B;
    const cx = X / (X + Y + Zc), cy = Y / (X + Y + Zc), n = (cx - .332) / (.1858 - cy), K = 449 * n ** 3 + 3525 * n ** 2 + 6823.3 * n + 5520.33;
    const f = 2 * Math.atan(1.9 / 3.4) * 180 / Math.PI, front = photo(c.x, h / 2, Z + 5.9, 0, 0, Math.max(f, 2 * Math.atan((h / 2) / 5.9) * 180 / Math.PI + 4));
    const obl = photo(c.b - .4, 1.6, Z + 4, Math.atan2(c.b - .4 - c.x, 4 - dz), (Math.min(src.y, h - .5) - 1.6) / 6, 70);
    dev.look.set({}); dev.step(2); const amb = photo(c.x, h / 2, Z + 5.9, 0, 0, Math.max(f, 2 * Math.atan((h / 2) / 5.9) * 180 / Math.PI + 4)), DA = measure();
    const fm = l => l.reduce((a, p) => a + p[1], 0) / Math.max(1, l.length);
    res.push({ name: c.name, mount: c.mount, kind, src: [src.x - c.x, src.y, dz].map(v => +v.toFixed(2)),
      upDn: c.mount === 'wall' ? +(above / Math.max(below, 1e-6)).toFixed(2) : +(ceilN / Math.max(floorN, 1e-6)).toFixed(2),
      wallUpDn: +(above / Math.max(below, 1e-6)).toFixed(2), ceilFloor: +(ceilN / Math.max(floorN, 1e-6)).toFixed(2),
      reachWall: reach(D.wallH, 0), reachFloor: reach(fl, dz), slope: slope(tail, p => Math.log(p[1])), slopeIdeal: slope(tail, p => Math.log(ys / Math.hypot(p[0] - dz, ys, .4) ** 3)),
      edge: Math.min(edge(D.wallV) ?? 1e9, edge(D.wallH) ?? 1e9), K: Math.round(K), sat: +(1 - enc(Math.min(R, G, B) / Math.max(R, G, B, 1e-9))).toFixed(2), rgb: [R, G, B].map(v => +(v / Math.max(R, G, B, 1e-9)).toFixed(3)),
      peak: { wall: +pkW.toFixed(3), floor: +pkF[1].toFixed(3), ceil: +peakOf(D.ceil)[1].toFixed(3) }, clip: +front.clip.toFixed(2), black: +front.black.toFixed(1),
      ceilFloorAmb: +(mean(DA.ceil, p => Math.abs(p[0] - dz) < 1.5) / Math.max(mean(DA.floor, p => Math.abs(p[0] - dz) < 1.5), 1e-6)).toFixed(3), bounce: +(fm(DA.floor) / Math.max(fm(D.floor), 1e-6)).toFixed(2), bounceWall: +(fm(DA.wallV) / Math.max(fm(D.wallV), 1e-6)).toFixed(2), lines: D, photos: [front.url, obl.url, amb.url] });
  }
  return res;
}

const browse = fileURLToPath(new URL('./browse.mjs', import.meta.url)), src = `(${page})(${JSON.stringify({ only })})`;
let res;
try { res = JSON.parse(execFileSync(process.execPath, [browse, '--url', `http://127.0.0.1:${port}/?dev&bare&lab#-896.85,-895.5,0,0`, '--size', '960x600', '--wait', '600000', '--eval', src], { encoding: 'utf8', maxBuffer: 1 << 29 })); }
catch (e) { try { res = JSON.parse(e.stdout); } catch { console.log(String(e.stderr || e.message).slice(0, 2000)); process.exit(2); } }
if (res.errors?.length || !res.result?.length) { console.error((res.errors || ['no result']).slice(0, 3).join('\n').slice(0, 2000)); process.exit(2); }
const R = res.result, files = [];
R.forEach((f, i) => f.photos.forEach((u, k) => { const p = join(out, `${String(i).padStart(2, '0')}-${f.name}-${['direct', 'oblique', 'ambient'][k]}.png`); writeFileSync(p, Buffer.from(u.split(',')[1], 'base64')); files.push(p); }));
for (const f of R) delete f.photos;
if (arg('json')) writeFileSync(arg('json'), JSON.stringify(R, null, 1));
const fmt = (v, d = 2) => v == null ? '-' : typeof v === 'number' ? (Math.abs(v) >= 100 ? Math.round(v) : +v.toFixed(d)) : v;
console.log('fitting      mount    light                         up:dn  reachW reachF slope(ideal)  edge  K     sat  clip%  black% bounce c:f(amb)');
for (const f of R) console.log(`${f.name.padEnd(12)} ${f.mount.padEnd(8)} ${f.kind.padEnd(29)} ${String(fmt(f.upDn)).padStart(6)} ${String(f.reachWall == null ? '>3' : fmt(f.reachWall)).padStart(6)} ${String(f.reachFloor == null ? '>3' : fmt(f.reachFloor)).padStart(6)} ${String(fmt(f.slope)).padStart(5)}(${fmt(f.slopeIdeal)}) ${String(f.edge > 1e8 ? '-' : fmt(f.edge, 0)).padStart(5)} ${String(f.K).padStart(5)} ${String(f.sat).padStart(4)} ${String(f.clip).padStart(5)} ${String(f.black).padStart(6)} ${f.bounce}x  ${f.ceilFloorAmb}`);
try { execFileSync('python', [fileURLToPath(new URL('./sheet.py', import.meta.url)), join(out, 'sheet.png'), ...files, '--cols', '3', '--width', '2880'], { stdio: 'ignore' }); console.log('sheet: ' + join(out, 'sheet.png')); } catch { console.log('(no sheet: python tools/sheet.py failed)'); }
