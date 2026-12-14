#!/usr/bin/env python3
"""Generate the static homepage hero figure (_includes/hero-figure.svg).

Solves a steady advection–diffusion problem

    -kappa * Laplace(c) + u . grad(c) = f      in Omega
                                    c = 0      on the inflow / lateral boundary

with a divergence-free velocity u = (psi_y, -psi_x) built from a uniform
drift plus a few Gaussian vortices ("urban" recirculation), and f a sum of
narrow Gaussian point sources. The figure draws:

  * streamlines  = level sets of the stream function psi
  * a sparse quiver of u
  * level sets of the concentration c
  * the source locations

All colours are CSS classes, so the SVG follows the site theme.
Placeholder for the Phase 2 interactive simulation.

Usage:  python3 scripts/generate_hero_figure.py
"""
from pathlib import Path

import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as spla

OUT = Path(__file__).resolve().parent.parent / "_includes" / "hero-figure.svg"

# ---------------------------------------------------------------- geometry
W, H = 600, 520                      # SVG viewBox (px)
LX, LY = 1.5, 1.3                    # visible physical domain
PAD_X = 0.45                         # extra domain downstream (outflow buffer)
NX, NY = 330, 230
dx = (LX + PAD_X) / (NX - 1)
dy = LY / (NY - 1)
x = np.linspace(0, LX + PAD_X, NX)
y = np.linspace(0, LY, NY)
X, Y = np.meshgrid(x, y)             # shape (NY, NX)

# ------------------------------------------------------------- velocity
U = 1.0
vortices = [  # (x, y, strength, radius)
    (0.62, 0.50, +0.24, 0.18),
    (1.02, 0.80, -0.21, 0.17),
    (1.34, 0.36, +0.18, 0.16),
]
psi = U * (Y - LY / 2) + 0.05 * np.sin(2.1 * np.pi * X / LX) * np.sin(np.pi * Y / LY)
for vx, vy, g, r in vortices:
    psi += g * np.exp(-((X - vx) ** 2 + (Y - vy) ** 2) / r**2)
u = np.gradient(psi, dy, axis=0)
v = -np.gradient(psi, dx, axis=1)

# -------------------------------------------------------------- sources
sources = [(0.16, 0.80), (0.24, 0.36), (0.62, 1.06)]
s = 0.012
f = sum(np.exp(-((X - sx) ** 2 + (Y - sy) ** 2) / (2 * s**2)) for sx, sy in sources)

# ------------------------------------------------- assemble & solve (upwind FD)
kappa = 0.005
N = NX * NY
idx = np.arange(N).reshape(NY, NX)
rows, cols, vals = [], [], []
b = np.zeros(N)
for j in range(NY):
    for i in range(NX):
        k = idx[j, i]
        if i == 0 or j == 0 or j == NY - 1:
            rows.append(k); cols.append(k); vals.append(1.0)
            continue
        if i == NX - 1:  # outflow: zero normal derivative
            rows += [k, k]; cols += [k, idx[j, i - 1]]; vals += [1.0, -1.0]
            continue
        uu, vv = u[j, i], v[j, i]
        diag = 2 * kappa / dx**2 + 2 * kappa / dy**2 + abs(uu) / dx + abs(vv) / dy
        rows.append(k); cols.append(k); vals.append(diag)
        # x-neighbours
        rows.append(k); cols.append(idx[j, i - 1]); vals.append(-kappa / dx**2 - max(uu, 0) / dx)
        rows.append(k); cols.append(idx[j, i + 1]); vals.append(-kappa / dx**2 + min(uu, 0) / dx)
        # y-neighbours
        rows.append(k); cols.append(idx[j - 1, i]); vals.append(-kappa / dy**2 - max(vv, 0) / dy)
        rows.append(k); cols.append(idx[j + 1, i]); vals.append(-kappa / dy**2 + min(vv, 0) / dy)
        b[k] = f[j, i]
A = sp.csr_matrix((vals, (rows, cols)), shape=(N, N))
c = spla.spsolve(A, b).reshape(NY, NX)
c /= c.max()


# ------------------------------------------------------- marching squares
def contour(field, level):
    """Return polylines (lists of (i, j) float grid coords) for field == level."""
    segs = []
    F = field
    for j in range(F.shape[0] - 1):
        for i in range(F.shape[1] - 1):
            a, b_, c_, d = F[j, i], F[j, i + 1], F[j + 1, i + 1], F[j + 1, i]
            code = (a > level) | ((b_ > level) << 1) | ((c_ > level) << 2) | ((d > level) << 3)
            if code in (0, 15):
                continue

            def lerp(p, q, fp, fq):
                t = (level - fp) / (fq - fp)
                return (p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]))

            edges = {
                0: ((i, j), (i + 1, j), a, b_),
                1: ((i + 1, j), (i + 1, j + 1), b_, c_),
                2: ((i, j + 1), (i + 1, j + 1), d, c_),
                3: ((i, j), (i, j + 1), a, d),
            }
            table = {
                1: [(3, 0)], 2: [(0, 1)], 3: [(3, 1)], 4: [(1, 2)], 5: [(3, 0), (1, 2)],
                6: [(0, 2)], 7: [(3, 2)], 8: [(2, 3)], 9: [(0, 2)], 10: [(0, 1), (2, 3)],
                11: [(1, 2)], 12: [(1, 3)], 13: [(0, 1)], 14: [(3, 0)],
            }
            for p, q in table[code]:
                segs.append((lerp(*edges[p]), lerp(*edges[q])))
    # join segments into polylines
    key = lambda p: (round(p[0], 6), round(p[1], 6))
    adj = {}
    for n, (p, q) in enumerate(segs):
        adj.setdefault(key(p), []).append(n)
        adj.setdefault(key(q), []).append(n)
    used = [False] * len(segs)
    lines = []
    for n in range(len(segs)):
        if used[n]:
            continue
        used[n] = True
        line = [segs[n][0], segs[n][1]]
        for direction in (1, 0):
            while True:
                end = line[-1] if direction else line[0]
                nxt = None
                for m in adj.get(key(end), []):
                    if not used[m]:
                        nxt = m
                        break
                if nxt is None:
                    break
                used[nxt] = True
                p, q = segs[nxt]
                new = q if key(p) == key(end) else p
                if direction:
                    line.append(new)
                else:
                    line.insert(0, new)
        lines.append(line)
    return lines


def to_svg(pt):
    i, j = pt
    return (i * dx / LX * W, H - j * dy / LY * H)


def simplify(pts, tol):
    """Ramer–Douglas–Peucker polyline simplification (tolerance in px)."""
    pts = np.asarray(pts)
    keep = np.zeros(len(pts), bool)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b_ = stack.pop()
        if b_ <= a + 1:
            continue
        seg = pts[b_] - pts[a]
        norm = np.hypot(*seg) or 1e-12
        rel = pts[a + 1:b_] - pts[a]
        dist = np.abs(seg[0] * rel[:, 1] - seg[1] * rel[:, 0]) / norm
        m = int(np.argmax(dist))
        if dist[m] > tol:
            keep[a + 1 + m] = True
            stack += [(a, a + 1 + m), (a + 1 + m, b_)]
    return pts[keep]


def path_d(line, tol=0.35):
    pts = [to_svg(p) for p in line]
    pts = [p for p in pts if -2 <= p[0] <= W + 2]
    if len(pts) < 4:
        return ""
    pts = simplify(pts, tol)
    d = f"M{pts[0][0]:.1f} {pts[0][1]:.1f}"
    d += "".join(f"L{px:.1f} {py:.1f}" for px, py in pts[1:])
    return d


# --------------------------------------------------------------- build SVG
out = []
out.append(
    f'<svg class="hero-figure__svg" viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" '
    'role="img" aria-labelledby="hf-title hf-desc" preserveAspectRatio="xMidYMid slice">'
)
out.append('<title id="hf-title">Advection–diffusion of a passive scalar</title>')
out.append(
    '<desc id="hf-desc">Streamlines of a divergence-free flow with three recirculation zones, '
    "and level sets of the concentration released by three point sources.</desc>"
)

# grid
g = ['<g class="hf-grid">']
for gx in range(0, W + 1, 40):
    g.append(f'<line x1="{gx}" y1="0" x2="{gx}" y2="{H}"/>')
for gy in range(0, H + 1, 40):
    g.append(f'<line x1="0" y1="{gy}" x2="{W}" y2="{gy}"/>')
g.append("</g>")
out += g

# streamlines (level sets of psi)
crop = (slice(None), slice(None))
levels = list(np.linspace(psi.min(), psi.max(), 22)[1:-1])
out.append('<g class="hf-stream">')
for lv in levels:
    for line in contour(psi, lv):
        d = path_d(line, tol=0.5)
        if d:
            out.append(f'<path d="{d}"/>')
out.append("</g>")

# quiver
out.append('<g class="hf-quiver">')
for gi in np.linspace(14, int(NX * LX / (LX + PAD_X)) - 14, 9).astype(int):
    for gj in np.linspace(14, NY - 14, 7).astype(int):
        x0, y0 = to_svg((gi, gj))
        uu, vv = u[gj, gi], v[gj, gi]
        mag = np.hypot(uu, vv)
        L = 9 + 4 * min(mag, 1.6)
        ux, uy = uu / mag, -vv / mag
        x1, y1 = x0 + L * ux, y0 + L * uy
        hx, hy = -ux * 3.2, -uy * 3.2
        px, py = -uy * 2.2, ux * 2.2
        out.append(
            f'<path d="M{x0:.1f} {y0:.1f}L{x1:.1f} {y1:.1f}'
            f'M{x1 + hx + px:.1f} {y1 + hy + py:.1f}L{x1:.1f} {y1:.1f}L{x1 + hx - px:.1f} {y1 + hy - py:.1f}"/>'
        )
out.append("</g>")

# concentration level sets
c_levels = [0.02, 0.045, 0.09, 0.16, 0.27, 0.42, 0.62]
out.append('<g class="hf-contours">')
for n, lv in enumerate(c_levels):
    for line in contour(c, lv):
        d = path_d(line, tol=0.3)
        if d:
            out.append(f'<path class="hf-c{n}" d="{d}"/>')
out.append("</g>")

# sources
out.append('<g class="hf-sources">')
for sx, sy in sources:
    px_, py_ = sx / LX * W, H - sy / LY * H
    out.append(f'<circle class="hf-halo" cx="{px_:.1f}" cy="{py_:.1f}" r="11"/>')
    out.append(f'<circle class="hf-src" cx="{px_:.1f}" cy="{py_:.1f}" r="3.5"/>')
out.append("</g>")
out.append("</svg>")

OUT.write_text("\n".join(out) + "\n", encoding="utf-8")
print(f"wrote {OUT} ({OUT.stat().st_size / 1024:.1f} KB)")
