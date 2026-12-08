// The cenote's see-through check: from 30 eye points over its walkable floor, 9 views each, the place's own opaque meshes drawn black on a
// marker sky; every marker pixel not reached from the opening whose ray the rock's field says does hit rock is a crack in the shell.
// node tools/browse.mjs --url "http://127.0.0.1:<port>/?dev&bare#-2000,2000,0,0" --eval-file tools/seethrough.js
(async () => { const T = dev.THREE, z = dev.zones.cP, { Fg, sandAt } = z.field, X0 = -2000, Z0 = 2000, WY = (await import(location.origin + '/js/core.js')).WY, HX = 3, HZ = 15.5, HR = 6.5, TOP = 13, YB = .4;
  const floorAt = (x, zc) => { const onWood = (x > -3.85 && x < 2 && zc > -3.7 && zc < 14.1) || (x > -6.5 && x < -.3 && zc > 13.9 && zc < 19.1); return onWood ? YB : Math.max(sandAt(x, zc), WY - .3); };
  const pts = []; for (let zc = -3; zc < 32.5; zc += 1) for (let x = -15; x < 15.5; x += 1) { const f = floorAt(x, zc); if (Fg(x, f + .3, zc) < -.35 && Fg(x, f + 1.6, zc) < -.4) pts.push([x, f + 1.6, zc]); }
  const keep = new Map(); dev.scene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { keep.set(o, o.visible); const m = o.material; o.visible = o.visible && z.mats.includes(m) && !(m.alphaTest > 0) && !m.transparent && m.colorWrite !== false; } });
  const fog = dev.scene.fog, bg = dev.scene.background, ov = dev.scene.overrideMaterial, W = 320, H = 180, rt = new T.WebGLRenderTarget(W, H), buf = new Uint8Array(W * H * 4), cam = new T.PerspectiveCamera(90, W / H, .05, 200);
  dev.scene.fog = null; dev.scene.background = new T.Color(1, 0, 1); dev.scene.overrideMaterial = new T.MeshBasicMaterial({ color: 0 });
  const sel = [], st = Math.max(1, Math.floor(pts.length / 30)); for (let i = 0; i < pts.length && sel.length < 30; i += st) sel.push(pts[i]);
  let bad = 0, sky = 0; const where = [], r = dev.renderer, d = new T.Vector3();
  for (const [x, y, zc] of sel) for (let v = 0; v < 9; v++) { cam.position.set(X0 + x, y, Z0 + zc); cam.rotation.set(v < 8 ? 0 : 1.45, v < 8 ? v * Math.PI / 4 : 0, 0, 'YXZ'); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    r.setRenderTarget(rt); r.clear(); r.render(dev.scene, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, buf); let nb = 0;
    const mk = new Uint8Array(W * H), stk = []; for (let i = 0; i < W * H; i++) mk[i] = buf[4 * i] > 180 && buf[4 * i + 1] < 80 && buf[4 * i + 2] > 180 ? 1 : 0; // 1 marker, 2 reached from the opening
    for (let i = 0; i < W * H; i++) { if (mk[i] !== 1) continue; const px = i % W, py = (i - px) / W; d.set((px + .5) / W * 2 - 1, (py + .5) / H * 2 - 1, .5).unproject(cam).sub(cam.position).normalize();
      if (d.y > .02) { const t = (TOP - y) / d.y; if (Math.hypot(x + d.x * t - HX, zc + d.z * t - HZ) < HR + 1.5) { mk[i] = 2; stk.push(i); } } }
    while (stk.length) { const i = stk.pop(), px = i % W, py = (i - px) / W; for (const j of [px > 0 ? i - 1 : -1, px < W - 1 ? i + 1 : -1, py > 0 ? i - W : -1, py < H - 1 ? i + W : -1]) if (j >= 0 && mk[j] === 1) { mk[j] = 2; stk.push(j); } }
    for (let i = 0; i < W * H; i++) { if (!mk[i]) continue; sky++; if (mk[i] === 2) continue; const px = i % W, py = (i - px) / W; d.set((px + .5) / W * 2 - 1, (py + .5) / H * 2 - 1, .5).unproject(cam).sub(cam.position).normalize();
      let hit = false; for (let t = .1; t < 60 && !hit; t += .04) { const qy = y + d.y * t; if (qy > 19) break; hit = Fg(x + d.x * t, qy, zc + d.z * t) > .2; } if (hit) nb++; } // no rock on the ray: it leaves through the opening
    if (nb) { bad += nb; if (where.length < 12) where.push([x, +y.toFixed(1), zc, v, nb]); } }
  r.setRenderTarget(null); dev.scene.fog = fog; dev.scene.background = bg; dev.scene.overrideMaterial = ov; for (const [o, vis] of keep) o.visible = vis; rt.dispose();
  return { eyes: pts.length, views: sel.length * 9, skyPx: sky, seeThroughPx: bad, where, skin: z.skin }; })()
