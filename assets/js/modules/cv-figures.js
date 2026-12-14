/* ==========================================================================
   CV page figures: small, mathematically faithful animations.

   <div data-module="cv-figures" data-figure="NAME"> where NAME is one of
     optimization   heavy-ball gradient descent on a Rosenbrock-type function
     mesh           newest-vertex bisection towards the re-entrant corner of
                    an L-shaped domain (conforming at every step)
     paths          Brownian sample paths with the ±2√t band
     code           a short MATLAB finite-difference solve, typed out
     pde-opt        conjugate gradients for a 1D optimal control problem
                    with adjoint-based gradients
     burgers        exact entropy solution of inviscid Burgers' equation,
                    u0 = sin 2πx: characteristics, breaking at t* = 1/2π,
                    stationary shock at x = 1/2

   Every canvas figure is a pure function of an animation clock, so it can
   pause off-screen and draw a single still frame for reduced motion.
   ========================================================================== */

export default function init(el, { reduceMotion }) {
  const kind = el.getAttribute("data-figure");
  if (kind === "code") return typeCode(el, reduceMotion);
  const make = FIGURES[kind];
  if (!make) return;

  const canvas = document.createElement("canvas");
  canvas.className = "cv-fig__canvas";
  canvas.setAttribute("aria-hidden", "true");
  el.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  const fig = make();

  let W = 0, H = 0, dpr = 1, col = readColours(el);
  const resize = () => {
    const r = el.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    draw();
  };

  let clock = reduceMotion ? fig.still : 0;
  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    fig.draw(ctx, W, H, clock, col);
  };

  document.addEventListener("cm:themechange", () => { col = readColours(el); draw(); });
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(el);
  resize();
  el.classList.add("is-live");
  if (reduceMotion) return;

  let visible = false, raf = 0, last = 0;
  const tick = (now) => {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    clock += dt;
    draw();
    raf = requestAnimationFrame(tick);
  };
  const kick = () => {
    if (visible && !document.hidden && !raf) { last = 0; raf = requestAnimationFrame(tick); }
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); }).observe(el);
  document.addEventListener("visibilitychange", kick);
}

/* ------------------------------------------------------------- helpers */
function readColours(el) {
  const cs = getComputedStyle(el);
  const get = (n, f) => (cs.getPropertyValue(n).trim() || f);
  return {
    accent: get("--accent", "#38BDF8"),
    amber: get("--amber", "#F5B942"),
    text: get("--text", "#F1F5F9"),
    text2: get("--text-2", "#94A3B8"),
    text3: get("--text-3", "#7C8BA1"),
    line: get("--line-strong", "rgba(148,163,184,.28)"),
    faint: get("--line", "rgba(148,163,184,.14)"),
    mono: get("--font-mono", "monospace"),
  };
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x) => 1 - Math.pow(1 - x, 3);

function withAlpha(ctx, a, fn) { const g = ctx.globalAlpha; ctx.globalAlpha = g * a; fn(); ctx.globalAlpha = g; }

function label(ctx, text, x, y, col, align = "left", colour) {
  ctx.font = `500 10px ${col.mono}`;
  ctx.fillStyle = colour || col.text3;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, y);
}

/* Seeded RNG (mulberry32) and standard normals (Box–Muller). */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function normal(r) {
  const u = Math.max(r(), 1e-12), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/* Marching squares: line segments of {f = level} on a regular grid. */
function contour(F, nx, ny, x0, x1, y0, y1, level) {
  const segs = [];
  const dx = (x1 - x0) / (nx - 1), dy = (y1 - y0) / (ny - 1);
  const lerp = (a, b, fa, fb) => a + ((level - fa) / (fb - fa)) * (b - a);
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const f00 = F[j * nx + i], f10 = F[j * nx + i + 1], f01 = F[(j + 1) * nx + i], f11 = F[(j + 1) * nx + i + 1];
      const xa = x0 + i * dx, xb = xa + dx, ya = y0 + j * dy, yb = ya + dy;
      const pts = [];
      if ((f00 < level) !== (f10 < level)) pts.push([lerp(xa, xb, f00, f10), ya]);
      if ((f10 < level) !== (f11 < level)) pts.push([xb, lerp(ya, yb, f10, f11)]);
      if ((f11 < level) !== (f01 < level)) pts.push([lerp(xb, xa, f11, f01), yb]);
      if ((f01 < level) !== (f00 < level)) pts.push([xa, lerp(yb, ya, f01, f00)]);
      if (pts.length === 2) segs.push(pts[0], pts[1]);
      else if (pts.length === 4) segs.push(pts[0], pts[1], pts[2], pts[3]);
    }
  }
  return segs;
}

/* Solve the tridiagonal system (1/h²)·tridiag(-1, 2, -1) y = f (Dirichlet). */
function poisson1d(f, h) {
  const n = f.length, c = new Float64Array(n), d = new Float64Array(n), y = new Float64Array(n);
  const h2 = h * h;
  c[0] = -1 / 2; d[0] = (f[0] * h2) / 2;
  for (let i = 1; i < n; i++) {
    const m = 2 + c[i - 1];
    c[i] = -1 / m;
    d[i] = (f[i] * h2 + d[i - 1]) / m;
  }
  y[n - 1] = d[n - 1];
  for (let i = n - 2; i >= 0; i--) y[i] = d[i] - c[i] * y[i + 1];
  return y;
}

/* =====================================================================
   1. Optimization: heavy-ball iterates on f = (1-x)² + 5(y-x²)²
   ===================================================================== */
export function rosenbrockRuns() {
  const f = (x, y) => (1 - x) ** 2 + 5 * (y - x * x) ** 2;
  const grad = (x, y) => [-2 * (1 - x) - 20 * x * (y - x * x), 10 * (y - x * x)];
  const starts = [[-1.25, 1.55], [-1.3, -0.35], [1.45, -0.3]];
  return { f, runs: starts.map(([x, y]) => {
    const pts = [[x, y]];
    let vx = 0, vy = 0;
    const lr = 0.012, beta = 0.86;
    for (let k = 0; k < 400; k++) {
      const [gx, gy] = grad(x, y);
      vx = beta * vx - lr * gx; vy = beta * vy - lr * gy;
      x += vx; y += vy;
      pts.push([x, y]);
      if (Math.hypot(x - 1, y - 1) < 2e-3 && Math.hypot(vx, vy) < 1e-3) break;
    }
    return pts;
  }) };
}

function optimization() {
  const X0 = -1.6, X1 = 1.8, Y0 = -0.6, Y1 = 2.15, NX = 120, NY = 96;
  const { f, runs } = rosenbrockRuns();
  const F = new Float64Array(NX * NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++)
    F[j * NX + i] = f(X0 + (i * (X1 - X0)) / (NX - 1), Y0 + (j * (Y1 - Y0)) / (NY - 1));
  const levels = [0.03, 0.1, 0.25, 0.55, 1.1, 2, 3.5, 6, 10];
  const contours = levels.map((l) => contour(F, NX, NY, X0, X1, Y0, Y1, l));
  const PER = 8;

  return {
    still: PER * 0.8,
    draw(ctx, W, H, t, col) {
      const pad = 8;
      const s = Math.min((W - 2 * pad) / (X1 - X0), (H - 2 * pad) / (Y1 - Y0));
      const ox = (W - s * (X1 - X0)) / 2, oy = (H - s * (Y1 - Y0)) / 2;
      const P = (x, y) => [ox + (x - X0) * s, H - oy - (y - Y0) * s];

      ctx.lineWidth = 1;
      contours.forEach((segs, k) => {
        ctx.strokeStyle = col.line;
        withAlpha(ctx, 0.5 + 0.5 * (1 - k / contours.length), () => {
          ctx.beginPath();
          for (let i = 0; i < segs.length; i += 2) {
            const a = P(...segs[i]), b = P(...segs[i + 1]);
            ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
          }
          ctx.stroke();
        });
      });

      // minimiser
      const m = P(1, 1);
      ctx.strokeStyle = col.amber; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(m[0] - 4, m[1] - 4); ctx.lineTo(m[0] + 4, m[1] + 4);
      ctx.moveTo(m[0] + 4, m[1] - 4); ctx.lineTo(m[0] - 4, m[1] + 4); ctx.stroke();

      const cycle = Math.floor(t / PER), p = (t % PER) / PER;
      const run = runs[cycle % runs.length];
      const shown = Math.max(1, Math.floor(easeOut(clamp01(p / 0.72)) * run.length));
      const fade = p > 0.9 ? 1 - (p - 0.9) / 0.1 : 1;
      withAlpha(ctx, fade, () => {
        ctx.strokeStyle = col.accent; ctx.lineWidth = 1.4; ctx.lineJoin = "round";
        ctx.beginPath();
        for (let i = 0; i < shown; i++) { const q = P(...run[i]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
        ctx.stroke();
        ctx.fillStyle = col.accent;
        for (let i = 0; i < Math.min(shown, 40); i += 2) { const q = P(...run[i]); ctx.beginPath(); ctx.arc(q[0], q[1], 1.6, 0, 7); ctx.fill(); }
        const tip = P(...run[shown - 1]);
        ctx.beginPath(); ctx.arc(tip[0], tip[1], 3.2, 0, 7); ctx.fill();
        const s0 = P(...run[0]);
        ctx.strokeStyle = col.text2; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(s0[0], s0[1], 3.5, 0, 7); ctx.stroke();
      });
      label(ctx, `k = ${shown - 1}`, W - 10, H - 10, col, "right");
    },
  };
}

/* =====================================================================
   2. Mesh: newest-vertex bisection on the L-shaped domain
   ===================================================================== */
export function nvbLevels(sweeps = 9) {
  const V = [];
  const vid = new Map();
  const vertex = (x, y) => {
    const k = `${x.toFixed(9)},${y.toFixed(9)}`;
    if (!vid.has(k)) { vid.set(k, V.length); V.push([x, y]); }
    return vid.get(k);
  };
  const ekey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
  const edges = new Map(); // edge -> Set of live triangles
  const live = new Set();
  const add = (a, b, c) => {
    const t = { v: [a, b, c] };      // a = newest vertex, bc = refinement edge
    live.add(t);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const k = ekey(p, q);
      if (!edges.has(k)) edges.set(k, new Set());
      edges.get(k).add(t);
    }
    return t;
  };
  const kill = (t) => {
    live.delete(t);
    const [a, b, c] = t.v;
    for (const [p, q] of [[a, b], [b, c], [c, a]]) edges.get(ekey(p, q)).delete(t);
  };
  const neighbour = (t, p, q) => {
    for (const s of edges.get(ekey(p, q))) if (s !== t) return s;
    return null;
  };
  const mids = new Map();
  const mid = (p, q) => {
    const k = ekey(p, q);
    if (!mids.has(k)) mids.set(k, vertex((V[p][0] + V[q][0]) / 2, (V[p][1] + V[q][1]) / 2));
    return mids.get(k);
  };
  const bisect = (t) => {
    const [a, b, c] = t.v, m = mid(b, c);
    kill(t); add(m, a, b); add(m, c, a);
  };
  const refine = (t) => {
    if (!live.has(t)) return;
    const [, b, c] = t.v;
    let nb = neighbour(t, b, c);
    if (nb && ekey(nb.v[1], nb.v[2]) !== ekey(b, c)) { refine(nb); nb = neighbour(t, b, c); }
    bisect(t);
    if (nb) bisect(nb);
  };

  // L-shape (-1,1)² \ [0,1]×[-1,0]; hypotenuses are the refinement edges
  const P = (x, y) => vertex(x, y);
  add(P(1, 0), P(0, 0), P(1, 1));   add(P(0, 1), P(1, 1), P(0, 0));
  add(P(0, 1), P(0, 0), P(-1, 1));  add(P(-1, 0), P(-1, 1), P(0, 0));
  add(P(-1, 0), P(0, 0), P(-1, -1)); add(P(0, -1), P(-1, -1), P(0, 0));

  const snap = () => Array.from(live, (t) => t.v.slice());
  const levels = [snap()];
  for (let s = 0; s < sweeps; s++) {
    const marked = [];
    for (const t of live) {
      const [a, b, c] = t.v.map((i) => V[i]);
      const h = Math.hypot(b[0] - c[0], b[1] - c[1]);                // longest edge
      const r = Math.hypot((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3);
      if (h > Math.max(0.035, 0.5 * r)) marked.push(t);
    }
    if (!marked.length) break;
    marked.forEach(refine);
    levels.push(snap());
  }
  return { V, levels };
}

function mesh() {
  const { V, levels } = nvbLevels();
  const ek = (a, b) => (a < b ? a * 100000 + b : b * 100000 + a);
  const edgeSets = levels.map((tris) => {
    const s = new Map();
    for (const [a, b, c] of tris) for (const [p, q] of [[a, b], [b, c], [c, a]]) s.set(ek(p, q), [p, q]);
    return s;
  });
  const HOLD = 1.5, END = 2.6;
  const PER = HOLD * levels.length + END;

  return {
    still: PER - 0.5,
    draw(ctx, W, H, t, col) {
      const pad = 10, s = Math.min(W - 2 * pad, H - 2 * pad) / 2;
      const cx = W / 2, cy = H / 2;
      const P = (i) => [cx + V[i][0] * s, cy - V[i][1] * s];
      const tt = t % PER;
      const L = Math.min(levels.length - 1, Math.floor(tt / HOLD));
      const age = tt - L * HOLD;
      const cur = edgeSets[L], prev = L ? edgeSets[L - 1] : null;

      // domain fill
      ctx.fillStyle = col.faint;
      ctx.beginPath();
      [[-1, -1], [0, -1], [0, 0], [1, 0], [1, 1], [-1, 1]].forEach(([x, y], i) => {
        const q = [cx + x * s, cy - y * s]; i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
      });
      ctx.closePath(); ctx.fill();

      ctx.lineWidth = 0.8; ctx.strokeStyle = col.line;
      ctx.beginPath();
      const fresh = [];
      for (const [k, [p, q]] of cur) {
        if (prev && !prev.has(k)) { fresh.push([p, q]); continue; }
        const a = P(p), b = P(q); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      }
      ctx.stroke();
      const glow = clamp01(1 - age / 1.1);
      ctx.strokeStyle = col.line; ctx.beginPath();
      for (const [p, q] of fresh) { const a = P(p), b = P(q); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
      ctx.stroke();
      withAlpha(ctx, glow, () => {
        ctx.strokeStyle = col.accent; ctx.lineWidth = 1.1; ctx.beginPath();
        for (const [p, q] of fresh) { const a = P(p), b = P(q); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
        ctx.stroke();
      });

      // re-entrant corner
      ctx.fillStyle = col.amber;
      ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, 7); ctx.fill();
      label(ctx, `${levels[L].length} elements`, W - 10, H - 10, col, "right");
    },
  };
}

/* =====================================================================
   3. Brownian sample paths
   ===================================================================== */
function paths() {
  const N = 220, M = 7, PER = 7.5, T = 1;
  const cache = new Map();
  const sample = (seed) => {
    if (cache.has(seed)) return cache.get(seed);
    const r = rng(seed * 7919 + 17), dt = T / N, out = [];
    for (let m = 0; m < M; m++) {
      const w = new Float64Array(N + 1);
      for (let i = 1; i <= N; i++) w[i] = w[i - 1] + Math.sqrt(dt) * normal(r);
      out.push(w);
    }
    if (cache.size > 4) cache.delete(cache.keys().next().value);
    cache.set(seed, out);
    return out;
  };

  return {
    still: PER * 0.85,
    draw(ctx, W, H, t, col) {
      const padL = 10, padR = 10, padY = 12;
      const X = (s) => padL + s * (W - padL - padR);
      const Y = (w) => H / 2 - (w / 2.6) * (H / 2 - padY);
      const cycle = Math.floor(t / PER), p = (t % PER) / PER;
      const prog = easeInOut(clamp01(p / 0.8));
      const fade = p > 0.9 ? 1 - (p - 0.9) / 0.1 : 1;
      const n = Math.max(1, Math.floor(prog * N));

      // ±2√t band and the mean
      ctx.fillStyle = col.faint;
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) { const s = i / 60; ctx.lineTo(X(s), Y(2 * Math.sqrt(s))); }
      for (let i = 60; i >= 0; i--) { const s = i / 60; ctx.lineTo(X(s), Y(-2 * Math.sqrt(s))); }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = col.line; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(1), Y(0)); ctx.stroke();
      ctx.setLineDash([]);

      const W_ = sample(cycle);
      withAlpha(ctx, fade, () => {
        W_.forEach((w, m) => {
          const hi = m === 0;
          ctx.strokeStyle = hi ? col.accent : col.text2;
          ctx.lineWidth = hi ? 1.5 : 1;
          withAlpha(ctx, hi ? 1 : 0.45, () => {
            ctx.beginPath();
            for (let i = 0; i <= n; i++) { const x = X(i / N), y = Y(w[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
            ctx.stroke();
          });
          if (hi) { ctx.fillStyle = col.accent; ctx.beginPath(); ctx.arc(X(n / N), Y(w[n]), 2.8, 0, 7); ctx.fill(); }
        });
      });
      label(ctx, "±2√t", X(1) - 2, Y(2) - 5, col, "right");
    },
  };
}

/* =====================================================================
   4. PDE-constrained optimisation (1D):
      min ½‖y − y_d‖² + (α/2)‖u‖²  s.t.  −y'' = u on (0,1), y(0)=y(1)=0.
      Reduced Hessian (S*S + αI), S = solution operator; conjugate gradients
      with every product computed by a forward and an adjoint solve.
   ===================================================================== */
export function pdeOptIterates(K = 9) {
  const n = 95, h = 1 / (n + 1), alpha = 2e-6;
  const x = Float64Array.from({ length: n }, (_, i) => (i + 1) * h);
  const yd = x.map((s) => 0.62 * Math.exp(-(((s - 0.33) / 0.11) ** 2)) + 0.38 * Math.exp(-(((s - 0.72) / 0.075) ** 2)));
  const S = (u) => poisson1d(u, h);                 // forward solve; adjoint is the same operator
  const Hv = (v) => { const w = S(S(v)); return w.map((wi, i) => wi + alpha * v[i]); };
  const dot = (a, b) => a.reduce((s, ai, i) => s + ai * b[i], 0) * h;

  let u = new Float64Array(n);
  let r = S(yd);                                     // r = b − H u with u = 0
  let p = r.slice(), rr = dot(r, r);
  const it = [{ u: u.slice(), y: S(u) }];
  for (let k = 0; k < K; k++) {
    const Hp = Hv(p), a = rr / dot(p, Hp);
    u = u.map((ui, i) => ui + a * p[i]);
    r = r.map((ri, i) => ri - a * Hp[i]);
    const rr2 = dot(r, r);
    p = r.map((ri, i) => ri + (rr2 / rr) * p[i]);
    rr = rr2;
    it.push({ u: u.slice(), y: S(u) });
  }
  return { x, yd, it };
}

function pdeOpt() {
  const { x, yd, it } = pdeOptIterates();
  const umax = Math.max(...it.map((s) => Math.max(...s.u.map(Math.abs))));
  const STEP = 1.1, END = 2.4, PER = STEP * (it.length - 1) + END;

  return {
    still: PER - 0.2,
    draw(ctx, W, H, t, col) {
      const padX = 12, top = 16, split = H * 0.66, bot = H - 14;
      const X = (s) => padX + s * (W - 2 * padX);
      const Ys = (v) => split - 6 - (v / 0.7) * (split - 6 - top);
      const uMid = (split + 8 + bot) / 2, uAmp = (bot - split - 8) / 2;
      const Yu = (v) => uMid - (v / umax) * uAmp;
      const tt = t % PER;
      const k = Math.min(it.length - 1, Math.floor(tt / STEP));
      const kn = Math.min(it.length - 1, k + 1);
      const m = easeInOut(clamp01((tt - k * STEP) / (STEP * 0.6)));
      const blend = (a, b) => a.map((ai, i) => ai + (b[i] - ai) * (kn > k ? m : 0));
      const y = blend(it[k].y, it[kn].y), u = blend(it[k].u, it[kn].u);
      const line = (arr, Yf) => {
        ctx.beginPath(); ctx.moveTo(X(0), Yf(0));
        arr.forEach((v, i) => ctx.lineTo(X(x[i]), Yf(v)));
        ctx.lineTo(X(1), Yf(0)); ctx.stroke();
      };

      ctx.strokeStyle = col.line; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(X(0), Ys(0)); ctx.lineTo(X(1), Ys(0)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(0), uMid); ctx.lineTo(X(1), uMid); ctx.stroke();

      ctx.setLineDash([4, 4]); ctx.strokeStyle = col.text2; line(yd, Ys); ctx.setLineDash([]);
      ctx.strokeStyle = col.accent; ctx.lineWidth = 1.8; line(y, Ys);
      ctx.strokeStyle = col.amber; ctx.lineWidth = 1.2;
      withAlpha(ctx, 0.85, () => line(u, Yu));

      label(ctx, "target y_d", X(0.02), top + 2, col, "left", col.text2);
      label(ctx, "state y_k", X(0.02), top + 15, col, "left", col.accent);
      label(ctx, "control u_k", X(0.02), split + 14, col, "left", col.amber);
      label(ctx, `CG iteration k = ${kn > k && m > 0.5 ? kn : k}`, X(1), top + 2, col, "right");
    },
  };
}

/* =====================================================================
   5. Inviscid Burgers, u0 = sin 2πx on the unit circle (exact solution)
   ===================================================================== */
export function burgersAt(t) {
  const TS = 1 / (2 * Math.PI);
  // half-width d* of the absorbed fan around x = 1/2: t·sin(2πd) = d
  let dstar = 0;
  if (t > TS) {
    let lo = 1e-9, hi = 0.5;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; (t * Math.sin(2 * Math.PI * m) - m > 0) ? (lo = m) : (hi = m); }
    dstar = lo;
  }
  const xmax = 0.5 - dstar;                         // last unabsorbed foot point
  const g = (x0) => x0 + t * Math.sin(2 * Math.PI * x0);
  const left = (x) => {                             // x in [0, 1/2)
    let lo = 0, hi = xmax;
    for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; g(m) < x ? (lo = m) : (hi = m); }
    return Math.sin(2 * Math.PI * (lo + hi) / 2);
  };
  const u = (x) => (x < 0.5 ? left(x) : x > 0.5 ? -left(1 - x) : 0);
  const uL = t > TS ? Math.sin(2 * Math.PI * xmax) : 0;
  return { u, uL, shock: t > TS, TS, g, xmax };
}

function burgers() {
  const TMAX = 0.42, RATE = 0.085, PER = TMAX / RATE + 2.2;
  const NS = 180;
  const feet = Array.from({ length: 25 }, (_, i) => i / 24);

  return {
    still: PER - 0.4,
    draw(ctx, W, H, tau, col) {
      const tt = tau % PER;
      const t = Math.min(TMAX, tt * RATE);
      const S = burgersAt(t);
      const padX = 12, top = 10, mid = H * 0.56, bot = H - 12;
      const X = (s) => padX + s * (W - 2 * padX);
      const Yu = (v) => (top + mid) / 2 - v * ((mid - top) / 2 - 4);
      const Yt = (s) => bot - (s / TMAX) * (bot - mid - 14);

      // u(x, t)
      ctx.strokeStyle = col.line; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(X(0), Yu(0)); ctx.lineTo(X(1), Yu(0)); ctx.stroke();
      ctx.setLineDash([3, 4]); ctx.strokeStyle = col.text3;
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) { const s = i / 80; ctx.lineTo(X(s), Yu(Math.sin(2 * Math.PI * s))); }
      ctx.stroke(); ctx.setLineDash([]);

      ctx.strokeStyle = col.accent; ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i <= NS / 2; i++) { const s = (i / NS) * 0.9999; const v = S.u(s); i ? ctx.lineTo(X(s), Yu(v)) : ctx.moveTo(X(s), Yu(v)); }
      if (S.shock) ctx.lineTo(X(0.5), Yu(S.uL));
      ctx.stroke();
      ctx.beginPath();
      if (S.shock) ctx.moveTo(X(0.5), Yu(-S.uL));
      for (let i = NS / 2; i <= NS; i++) { const s = Math.min(1, i / NS + 1e-6); const v = S.u(s); ctx.lineTo(X(s), Yu(v)); }
      ctx.stroke();
      if (S.shock) {
        ctx.strokeStyle = col.amber; ctx.lineWidth = 1.2; ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(X(0.5), Yu(S.uL)); ctx.lineTo(X(0.5), Yu(-S.uL)); ctx.stroke();
        ctx.setLineDash([]);
      }

      // characteristics in the (x, t) plane
      ctx.strokeStyle = col.line; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(X(0), Yt(0)); ctx.lineTo(X(1), Yt(0)); ctx.stroke();
      ctx.setLineDash([2, 4]);
      ctx.beginPath(); ctx.moveTo(X(0), Yt(S.TS)); ctx.lineTo(X(1), Yt(S.TS)); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = col.text2; ctx.lineWidth = 0.9;
      withAlpha(ctx, 0.7, () => {
        ctx.beginPath();
        for (const x0 of feet) {
          const sp = Math.sin(2 * Math.PI * x0);
          let tEnd = t;
          if (Math.abs(sp) > 1e-9 && x0 > 0 && x0 < 1 && x0 !== 0.5) {
            const hit = (0.5 - x0) / sp;
            if (hit > 0) tEnd = Math.min(t, hit);
          }
          ctx.moveTo(X(x0), Yt(0)); ctx.lineTo(X(x0 + sp * tEnd), Yt(tEnd));
        }
        ctx.stroke();
      });
      if (S.shock) {
        ctx.strokeStyle = col.amber; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(X(0.5), Yt(S.TS)); ctx.lineTo(X(0.5), Yt(t)); ctx.stroke();
      }
      ctx.strokeStyle = col.accent; ctx.lineWidth = 1;
      withAlpha(ctx, 0.5, () => { ctx.beginPath(); ctx.moveTo(X(0), Yt(t)); ctx.lineTo(X(1), Yt(t)); ctx.stroke(); });

      label(ctx, `t = ${t.toFixed(2)}`, X(1), top + 8, col, "right");
      label(ctx, "t* = 1/2π", X(0), Yt(S.TS) - 4, col, "left");
      label(ctx, "x", X(1), bot + 10, col, "right");
    },
  };
}

const FIGURES = { optimization, mesh, paths, "pde-opt": pdeOpt, burgers };

/* =====================================================================
   Code snippet: types out the static <pre> already in the page.
   ===================================================================== */
function typeCode(el, reduceMotion) {
  const code = el.querySelector("code");
  if (!code || reduceMotion) return;
  const lines = Array.from(code.querySelectorAll(".ln"));
  if (!lines.length) return;
  const full = lines.map((l) => l.innerHTML);
  const lengths = lines.map((l) => l.textContent.length);
  const total = lengths.reduce((a, b) => a + b, 0);

  // Truncate a line's HTML to n visible characters, keeping its tags balanced.
  const cut = (html, n) => {
    let out = "", seen = 0, i = 0;
    const open = [];
    while (i < html.length && seen < n) {
      if (html[i] === "<") {
        const j = html.indexOf(">", i);
        const tag = html.slice(i, j + 1);
        if (tag[1] === "/") open.pop(); else open.push(tag.match(/^<(\w+)/)[1]);
        out += tag; i = j + 1;
      } else if (html[i] === "&") {
        const j = html.indexOf(";", i);
        out += html.slice(i, j + 1); i = j + 1; seen++;
      } else { out += html[i++]; seen++; }
    }
    while (open.length) out += `</${open.pop()}>`;
    return out;
  };

  const caret = '<span class="code-caret" aria-hidden="true"></span>';
  // Lines not reached yet stay in the layout (visibility: hidden) so the
  // block never changes height; the caret sits on the line being typed.
  const render = (shown) => {
    let before = 0;
    lines.forEach((l, i) => {
      const n = Math.max(0, Math.min(lengths[i], shown - before));
      const reached = shown >= before;
      const current = reached && shown < before + lengths[i];
      l.innerHTML = cut(full[i], n) + (current ? caret : "");
      l.style.visibility = reached ? "" : "hidden";
      before += lengths[i];
    });
  };

  el.classList.add("is-typing");
  let started = false;
  const CPS = 38;
  const start = () => {
    if (started) return;
    started = true;
    let shown = 0, last = 0;
    const step = (now) => {
      if (!last) last = now;
      if (document.hidden) { last = now; return requestAnimationFrame(step); }
      shown = Math.min(total, shown + ((now - last) / 1000) * CPS * (1 + 0.6 * Math.random()));
      last = now;
      render(Math.floor(shown));
      if (shown < total) requestAnimationFrame(step);
      else { lines.forEach((l, i) => (l.innerHTML = full[i])); el.classList.remove("is-typing"); el.classList.add("is-done"); }
    };
    render(0);
    requestAnimationFrame(step);
  };
  render(0);
  new IntersectionObserver(([e], obs) => { if (e.isIntersecting) { obs.disconnect(); setTimeout(start, 350); } }, { threshold: 0.5 }).observe(el);
}
