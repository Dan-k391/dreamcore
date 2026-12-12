// Conservative world-cell lists for the static fixture loop. The existing shader evaluates the surviving lights in the same order.
const WIDTH = 512, PAD = .008, AXIS = .95, SIN = Math.sqrt(1 - AXIS * AXIS);

function fixtureBins(zone, packed, base, minimum, maxSize) {
  const count = zone.fix.length;
  if (!zone.env || count > 40 || minimum <= 0 || maxSize < WIDTH) return null;
  const origin = zone.env[0].map(v => Math.floor(v - 1)), size = zone.env[1].map((v, i) => Math.ceil(v + 1 - origin[i]));
  const [nx, ny, nz] = size, height = Math.ceil(14 * nx * ny * nz / WIDTH);
  if (height > maxSize || height < 1) return null;
  const words = count > 32 ? 2 : 1;
  const data = new Uint32Array(WIDTH * height * words), main = Math.fround(minimum) * .9999, capture = 4 * main;

  // Read the same float32 positions, line segments and emission profile the GPU sees in tFixP.
  for (let i = 0; i < count; i++) {
    const p = (base + i) * 16, lx = packed[p], ly = packed[p + 1], lz = packed[p + 2], power = packed[p + 3];
    const half = packed[p + 7], ex = Math.abs(packed[p + 4] * half) + 2 * PAD;
    const ey = Math.abs(packed[p + 5] * half) + 2 * PAD, ez = Math.abs(packed[p + 6] * half) + 2 * PAD;
    const dx = packed[p + 8], dy = packed[p + 9], dz = packed[p + 10], code = packed[p + 11];
    const exponent = Math.hypot(dx, dy, dz), shade = Math.floor(.5 * code);
    const cosine = code - 2 * shade - 1, back = shade * .001, shaped = exponent > 0 && cosine < .9999;
    const word = i >>> 5, bit = 1 << (i & 31);
    for (let z = 0; z < nz; z++) {
      const z0 = lz - (origin[2] + z + 1) - ez, z1 = lz - (origin[2] + z) + ez;
      const nz0 = Math.max(z0, -z1, 0) ** 2, nz1 = Math.max(Math.abs(z0), Math.abs(z1)) ** 2;
      for (let y = 0; y < ny; y++) {
        const y0 = ly - (origin[1] + y + 1) - ey, y1 = ly - (origin[1] + y) + ey;
        const ny0 = Math.max(y0, -y1, 0) ** 2, ny1 = Math.max(Math.abs(y0), Math.abs(y1)) ** 2;
        for (let x = 0; x < nx; x++) {
          const x0 = lx - (origin[0] + x + 1) - ex, x1 = lx - (origin[0] + x) + ex;
          const nx0 = Math.max(x0, -x1, 0) ** 2, nx1 = Math.max(Math.abs(x0), Math.abs(x1)) ** 2;
          const ds = nx0 + ny0 + nz0;
          let upper = power / (ds + .2); // the nearest the point or any part of its line could be to the cell
          if (upper < main) continue;
          if (shaped) {
            // Bound the fixture's from-light cosine as well. Use the farthest distance if the dot product is negative.
            const dMax = Math.max(-dx * x0, -dx * x1) + Math.max(-dy * y0, -dy * y1) + Math.max(-dz * z0, -dz * z1);
            const d = Math.max(Math.sqrt(dMax >= 0 ? ds : nx1 + ny1 + nz1), 1e-4);
            const lobe = Math.min(1, Math.max(0, (dMax / (exponent * d) - cosine + 1e-4) / (1 - cosine))) ** exponent;
            upper *= back + (1 - back) * lobe;
            if (upper < main) continue;
          }
          // If the *actual* normal is near an axis, a light may be behind every normal in that cone.
          const px = Math.sqrt(ny1 + nz1) * SIN, py = Math.sqrt(nx1 + nz1) * SIN, pz = Math.sqrt(nx1 + ny1) * SIN;
          const dst = ((z * ny + y) * nx + x) * 14 * words + word, end = dst + (upper >= capture ? 14 : 7) * words;
          for (let at = dst; at < end; at += 7 * words) {
            data[at] |= bit;
            if (x1 * AXIS + px >= -PAD) data[at + words] |= bit;
            if (-x0 * AXIS + px >= -PAD) data[at + 2 * words] |= bit;
            if (y1 * AXIS + py >= -PAD) data[at + 3 * words] |= bit;
            if (-y0 * AXIS + py >= -PAD) data[at + 4 * words] |= bit;
            if (z1 * AXIS + pz >= -PAD) data[at + 5 * words] |= bit;
            if (-z0 * AXIS + pz >= -PAD) data[at + 6 * words] |= bit;
          }
        }
      }
    }
  }
  return { data, origin, size, width: WIDTH, height, words };
}

export { fixtureBins, AXIS as FIXTURE_BIN_AXIS, WIDTH as FIXTURE_BIN_WIDTH };
