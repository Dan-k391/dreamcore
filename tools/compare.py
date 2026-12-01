"""Compare two folders of PNGs. python tools/compare.py <dirA> <dirB> [--top 5] [--out <dir>]
One line per name in both: mean abs difference per channel (0-255), % of pixels differing by > 24; largest first.
Side-by-side (A | B | difference x8) is written for the top N only. Always exits 0."""
import os, argparse
from PIL import Image, ImageChops, ImageStat
ap = argparse.ArgumentParser(); ap.add_argument('a'); ap.add_argument('b'); ap.add_argument('--top', type=int, default=5); ap.add_argument('--out')
o = ap.parse_args(); out = o.out or os.path.join(o.b, '_compare')
png = lambda d: {f for f in os.listdir(d) if f.lower().endswith('.png')}
A, B = png(o.a), png(o.b); rows = []

def images(name):
    with Image.open(os.path.join(o.a, name)) as before, Image.open(os.path.join(o.b, name)) as after:
        return before.convert('RGB'), after.convert('RGB')

for f in sorted(A & B):
    x, y = images(f)
    if x.size != y.size: print(f'{f}: size differs {x.size} vs {y.size}'); continue
    d = ImageChops.difference(x, y)
    n = x.width * x.height
    mean = sum(ImageStat.Stat(d).sum) / (3 * n)
    r, g, b = d.split()
    largest_channel = ImageChops.lighter(r, ImageChops.lighter(g, b))
    pct = 100 * sum(largest_channel.histogram()[25:]) / n
    rows.append((mean, pct, f))
rows.sort(key=lambda r: -r[0])
for m, p, f in rows: print(f'{f[:-4]}  {m:.2f}  {p:.2f}%')
if rows: os.makedirs(out, exist_ok=True)
for _, _, f in rows[:o.top]:
    x, y = images(f)
    d = ImageChops.difference(x, y)
    panel = Image.new('RGB', (x.width * 3, x.height))
    panel.paste(x, (0, 0))
    panel.paste(y, (x.width, 0))
    panel.paste(d.point(lambda v: min(255, v * 8)), (x.width * 2, 0))
    panel.save(os.path.join(out, f[:-4] + '.png'))
ms = [r[0] for r in rows]
print(f'max {max(ms, default=0):.2f}, mean {sum(ms) / len(ms) if ms else 0:.2f}, {len(rows)} compared, only in A: {sorted(f[:-4] for f in A - B) or "none"}, only in B: {sorted(f[:-4] for f in B - A) or "none"}')
