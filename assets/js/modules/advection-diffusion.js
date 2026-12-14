/* ==========================================================================
   Advection–diffusion hero animation

   Solves  ∂t c + u·∇c = κ Δc + f  on the hero figure's domain in real time:
   semi-Lagrangian advection + explicit diffusion on a 150 × 130 grid.
   The velocity is the static figure's field (uniform drift + three Gaussian
   vortices) with slowly breathing vortex strengths; the three sources pulse.

   Layers (drawn over the static SVG, which keeps its grid and streamlines):
     - a soft concentration haze and its level sets
     - tracer particles following u, with short fading trails
     - the pulsing sources; clicks release an extra puff of dye

   Loaded by site.js for <div data-module="advection-diffusion">. Does nothing
   for reduced-motion visitors, who keep the static figure.
   ========================================================================== */

const LX = 1.5, LY = 1.3;           // physical domain (matches the SVG)
const NX = 150, NY = 130;
const DX = LX / (NX - 1), DY = LY / (NY - 1);
const U0 = 1.0;
const KAPPA = 0.0025;
const DT = 0.0025;                   // stable for explicit diffusion on this grid
const SIM_RATE = 0.24;               // simulated time units per real second
const VORTICES = [                   // x, y, strength, radius
  [0.62, 0.50, +0.24, 0.18],
  [1.02, 0.80, -0.21, 0.17],
  [1.34, 0.36, +0.18, 0.16],
];
const SOURCES = [[0.16, 0.80], [0.24, 0.36], [0.62, 1.06]];
const SRC_SIGMA = 0.018;
const LEVELS = [0.04, 0.08, 0.14, 0.22, 0.34, 0.5, 0.7];

export default function init(el, { reduceMotion }) {
  if (reduceMotion) return;

  /* ---------------------------------------------------------------- DOM */
  const haze = document.createElement("canvas");   // concentration haze + contours
  const trails = document.createElement("canvas"); // particle trails (persistent)
  for (const c of [trails, haze]) {
    c.className = "hero__live";
    c.setAttribute("aria-hidden", "true");
    el.appendChild(c);
  }
  const hctx = haze.getContext("2d");
  const tctx = trails.getContext("2d");
  const field = document.createElement("canvas"); // NX × NY offscreen image
  field.width = NX; field.height = NY;
  const fctx = field.getContext("2d");
  const img = fctx.createImageData(NX, NY);

  /* ------------------------------------------------------------ colours */
  let col = {};
  const probe = document.createElement("canvas").getContext("2d");
  const rgb = (value, fallback) => {
    probe.fillStyle = fallback;
    probe.fillStyle = value.trim() || fallback;
    const s = probe.fillStyle;
    if (s[0] === "#") return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
    return s.match(/[\d.]+/g).slice(0, 3).map(Number);
  };
  const readColours = () => {
    const cs = getComputedStyle(document.documentElement);
    col = {
      contour: rgb(cs.getPropertyValue("--fig-contour"), "#38BDF8"),
      source: rgb(cs.getPropertyValue("--fig-source"), "#F5B942"),
      tracer: rgb(cs.getPropertyValue("--text-2"), "#94A3B8"),
      light: document.documentElement.getAttribute("data-theme") === "light",
    };
    tctx.clearRect(0, 0, trails.width, trails.height);
  };
  readColours();
  document.addEventListener("cm:themechange", readColours);

  /* ------------------------------------------------------------- fields */
  const N = NX * NY;
  let c = new Float32Array(N);
  let tmp = new Float32Array(N);
  const u = new Float32Array(N);
  const v = new Float32Array(N);
  const srcMask = SOURCES.map(([sx, sy]) => {
    const m = new Float32Array(N);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const x = i * DX, y = j * DY;
      m[j * NX + i] = Math.exp(-((x - sx) ** 2 + (y - sy) ** 2) / (2 * SRC_SIGMA ** 2));
    }
    return m;
  });

  let t = 0;
  const vort = VORTICES.map((p) => p.slice());

  function updateVelocity() {
    VORTICES.forEach(([vx, vy, g, r], k) => {
      const ph = k * 2.1;
      vort[k][0] = vx + 0.025 * Math.sin(0.37 * t + ph);
      vort[k][1] = vy + 0.02 * Math.cos(0.41 * t + ph);
      vort[k][2] = g * (1 + 0.18 * Math.sin(0.5 * t + ph));
    });
    const a = (2.1 * Math.PI) / LX, b = Math.PI / LY;
    for (let j = 0; j < NY; j++) {
      const y = j * DY;
      for (let i = 0; i < NX; i++) {
        const x = i * DX;
        // psi = U0 (y - LY/2) + 0.05 sin(a x) sin(b y) + Σ g exp(-r²/R²)
        let uu = U0 + 0.05 * Math.sin(a * x) * b * Math.cos(b * y);
        let vv = -0.05 * a * Math.cos(a * x) * Math.sin(b * y);
        for (let k = 0; k < 3; k++) {
          const [vx, vy, g, R] = vort[k];
          const ex = x - vx, ey = y - vy;
          const e = g * Math.exp(-(ex * ex + ey * ey) / (R * R)) * (-2 / (R * R));
          uu += e * ey;
          vv -= e * ex;
        }
        u[j * NX + i] = uu;
        v[j * NX + i] = vv;
      }
    }
  }

  function sample(f, x, y) {
    let fi = x / DX, fj = y / DY;
    if (fi < 0) fi = 0; else if (fi > NX - 1.001) fi = NX - 1.001;
    if (fj < 0) fj = 0; else if (fj > NY - 1.001) fj = NY - 1.001;
    const i = fi | 0, j = fj | 0, s = fi - i, r = fj - j, k = j * NX + i;
    return (f[k] * (1 - s) + f[k + 1] * s) * (1 - r) + (f[k + NX] * (1 - s) + f[k + NX + 1] * s) * r;
  }

  function step(dt) {
    // advection (semi-Lagrangian)
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i;
      tmp[k] = sample(c, i * DX - u[k] * dt, j * DY - v[k] * dt);
    }
    // diffusion + sources
    const kx = KAPPA * dt / (DX * DX), ky = KAPPA * dt / (DY * DY);
    const s = SOURCES.map((_, n) => 9 * (1 + 0.65 * Math.sin(0.9 * t + n * 2.3)) * dt);
    for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) {
      const k = j * NX + i;
      c[k] = tmp[k]
        + kx * (tmp[k - 1] - 2 * tmp[k] + tmp[k + 1])
        + ky * (tmp[k - NX] - 2 * tmp[k] + tmp[k + NX])
        + s[0] * srcMask[0][k] + s[1] * srcMask[1][k] + s[2] * srcMask[2][k];
    }
    // boundaries: inflow and walls absorb, outflow copies
    for (let j = 0; j < NY; j++) { c[j * NX] = 0; c[j * NX + NX - 1] = c[j * NX + NX - 2]; }
    for (let i = 0; i < NX; i++) { c[i] = 0; c[(NY - 1) * NX + i] = 0; }
    t += dt;
  }

  /* ----------------------------------------------------------- particles */
  let W = 0, H = 0, dpr = 1;
  const particles = [];
  const spawn = (p, anywhere) => {
    p.x = anywhere || Math.random() < 0.6 ? Math.random() * LX : Math.random() * 0.05;
    p.y = Math.random() * LY;
    p.life = 2 + Math.random() * 4;
    p.px = p.x; p.py = p.y;
    return p;
  };
  const toPx = (x, y) => [(x / LX) * W, (1 - y / LY) * H];

  function resize() {
    const box = el.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(box.width * dpr));
    H = Math.max(1, Math.round(box.height * dpr));
    for (const cv of [haze, trails]) { cv.width = W; cv.height = H; }
    const target = Math.round(Math.min(320, (box.width * box.height) / 1100));
    while (particles.length < target) particles.push(spawn({}, true));
    particles.length = target;
  }

  /* ------------------------------------------------------------- drawing */
  let cmax = 1;
  const rings = []; // click ripples

  function drawField() {
    let m = 0;
    for (let k = 0; k < N; k++) if (c[k] > m) m = c[k];
    cmax = cmax * 0.97 + Math.max(m, 1e-6) * 0.03;
    const [r, g, b] = col.contour;
    const strength = col.light ? 0.3 : 0.38;
    const d = img.data;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const val = Math.min(1, c[j * NX + i] / cmax);
      const o = ((NY - 1 - j) * NX + i) * 4;
      d[o] = r; d[o + 1] = g; d[o + 2] = b;
      d[o + 3] = 255 * strength * Math.pow(val, 1.1);
    }
    fctx.putImageData(img, 0, 0);
    hctx.clearRect(0, 0, W, H);
    hctx.imageSmoothingEnabled = true;
    hctx.drawImage(field, 0, 0, W, H);

    // level sets (marching squares, segments only)
    const sx = W / (NX - 1), sy = H / (NY - 1);
    hctx.lineWidth = 1.25 * dpr;
    hctx.lineJoin = hctx.lineCap = "round";
    LEVELS.forEach((lvRel, n) => {
      const lv = lvRel * cmax;
      hctx.beginPath();
      for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
        const k = j * NX + i;
        const a0 = c[k], b0 = c[k + 1], c0 = c[k + NX + 1], d0 = c[k + NX];
        const code = (a0 > lv) | ((b0 > lv) << 1) | ((c0 > lv) << 2) | ((d0 > lv) << 3);
        if (code === 0 || code === 15) continue;
        const X = (q) => q * sx, Y = (q) => H - q * sy;
        const e0 = () => [X(i + (lv - a0) / (b0 - a0)), Y(j)];
        const e1 = () => [X(i + 1), Y(j + (lv - b0) / (c0 - b0))];
        const e2 = () => [X(i + (lv - d0) / (c0 - d0)), Y(j + 1)];
        const e3 = () => [X(i), Y(j + (lv - a0) / (d0 - a0))];
        const seg = (p, q) => { hctx.moveTo(p[0], p[1]); hctx.lineTo(q[0], q[1]); };
        switch (code) {
          case 1: case 14: seg(e3(), e0()); break;
          case 2: case 13: seg(e0(), e1()); break;
          case 3: case 12: seg(e3(), e1()); break;
          case 4: case 11: seg(e1(), e2()); break;
          case 6: case 9: seg(e0(), e2()); break;
          case 7: case 8: seg(e3(), e2()); break;
          case 5: seg(e3(), e0()); seg(e1(), e2()); break;
          case 10: seg(e0(), e1()); seg(e2(), e3()); break;
        }
      }
      hctx.strokeStyle = `rgba(${r},${g},${b},${0.2 + 0.8 * (n / (LEVELS.length - 1))})`;
      hctx.stroke();
    });

    // sources
    const [ar, ag, ab] = col.source;
    SOURCES.forEach(([x, y], n) => {
      const [px, py] = toPx(x, y);
      const pulse = 0.5 + 0.5 * Math.sin(0.9 * t + n * 2.3);
      hctx.beginPath();
      hctx.arc(px, py, (8 + 5 * pulse) * dpr, 0, 2 * Math.PI);
      hctx.strokeStyle = `rgba(${ar},${ag},${ab},${0.25 + 0.3 * pulse})`;
      hctx.lineWidth = 1 * dpr;
      hctx.stroke();
      hctx.beginPath();
      hctx.arc(px, py, 3.5 * dpr, 0, 2 * Math.PI);
      hctx.fillStyle = `rgb(${ar},${ag},${ab})`;
      hctx.fill();
    });

    // click ripples
    for (let n = rings.length - 1; n >= 0; n--) {
      const ring = rings[n];
      ring.age += 1 / 60;
      if (ring.age > 1) { rings.splice(n, 1); continue; }
      hctx.beginPath();
      hctx.arc(ring.x, ring.y, (4 + 26 * ring.age) * dpr, 0, 2 * Math.PI);
      hctx.strokeStyle = `rgba(${ar},${ag},${ab},${0.6 * (1 - ring.age)})`;
      hctx.lineWidth = 1.2 * dpr;
      hctx.stroke();
    }
  }

  function drawParticles(dt, realDt) {
    // fade previous trails
    tctx.globalCompositeOperation = "destination-out";
    tctx.fillStyle = "rgba(0,0,0,0.075)";
    tctx.fillRect(0, 0, W, H);
    tctx.globalCompositeOperation = "source-over";

    const [r, g, b] = col.tracer;
    tctx.strokeStyle = `rgba(${r},${g},${b},${col.light ? 0.55 : 0.6})`;
    tctx.lineWidth = 1 * dpr;
    tctx.lineCap = "round";
    tctx.beginPath();
    for (const p of particles) {
      // midpoint (RK2) step along u
      const u1 = sample(u, p.x, p.y), v1 = sample(v, p.x, p.y);
      const mx = p.x + 0.5 * dt * u1, my = p.y + 0.5 * dt * v1;
      p.px = p.x; p.py = p.y;
      p.x += dt * sample(u, mx, my);
      p.y += dt * sample(v, mx, my);
      p.life -= realDt;
      if (p.x < 0 || p.x > LX || p.y < 0 || p.y > LY || p.life <= 0) { spawn(p, false); continue; }
      const [x0, y0] = toPx(p.px, p.py), [x1, y1] = toPx(p.x, p.y);
      tctx.moveTo(x0, y0);
      tctx.lineTo(x1, y1);
    }
    tctx.stroke();
  }

  /* --------------------------------------------------------- interaction */
  el.addEventListener("pointerdown", (e) => {
    const box = el.getBoundingClientRect();
    const fx = (e.clientX - box.left) / box.width, fy = (e.clientY - box.top) / box.height;
    const x = fx * LX, y = (1 - fy) * LY, s2 = 2 * 0.035 ** 2;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const d2 = (i * DX - x) ** 2 + (j * DY - y) ** 2;
      if (d2 < 0.02) c[j * NX + i] += 1.4 * cmax * Math.exp(-d2 / s2);
    }
    rings.push({ x: fx * W, y: fy * H, age: 0 });
  });

  /* ---------------------------------------------------------------- loop */
  let visible = true, raf = 0, last = 0, warm = 0;
  const WARM_STEPS = 700, WARM_CHUNK = 35;

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    if (warm < WARM_STEPS) {
      // spin up the plumes over a few frames, behind the static figure
      for (let n = 0; n < WARM_CHUNK; n++) { if (n % 8 === 0) updateVelocity(); step(DT); }
      warm += WARM_CHUNK;
      if (warm >= WARM_STEPS) {
        resize();
        el.classList.add("is-live");
      }
      last = now;
      raf = requestAnimationFrame(frame);
      return;
    }
    const elapsed = Math.min(0.05, (now - last) / 1000);
    last = now;
    const simDt = elapsed * SIM_RATE;
    const n = Math.max(1, Math.ceil(simDt / DT));
    updateVelocity();
    for (let s = 0; s < n; s++) step(simDt / n);
    drawField();
    drawParticles(simDt, elapsed);
    raf = requestAnimationFrame(frame);
  }

  const kick = () => {
    if (!raf && visible && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; kick(); }).observe(el);
  document.addEventListener("visibilitychange", kick);
  new ResizeObserver(() => { if (warm >= WARM_STEPS) resize(); }).observe(el);

  updateVelocity();
  kick();
}
