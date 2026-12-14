/* ==========================================================================
   The Computational Mathematician — site behaviour (no dependencies)

   1. Theme toggle (persisted; first paint is set by the inline script in head)
   2. Sticky-nav state + mobile menu
   3. Sliding navigation indicator
   4. Scroll-triggered reveals (+ Academic Journey line drawn on scroll)
   5. Module loader: <div data-module="name"> loads ./modules/name.js and
      calls its default export with the element. Future visualisations,
      simulations and interactive research cards plug in here.
   ========================================================================== */

const root = document.documentElement;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/* ---------------------------------------------------------------- 1. theme */
const THEME_KEY = "theme";
const themeColor = { dark: "#0B1120", light: "#F6F8FB" };

function currentTheme() {
  return root.getAttribute("data-theme") === "light" ? "light" : "dark";
}

function applyTheme(theme, { animate = false } = {}) {
  if (animate && !reduceMotion.matches) {
    root.classList.add("theme-switching");
    window.setTimeout(() => root.classList.remove("theme-switching"), 450);
  }
  root.setAttribute("data-theme", theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", themeColor[theme]);
  document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(theme === "light"));
    btn.setAttribute("aria-label", theme === "light" ? "Switch to dark theme" : "Switch to light theme");
  });
  document.dispatchEvent(new CustomEvent("cm:themechange", { detail: { theme } }));
}

function storedTheme() {
  try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; }
}

applyTheme(currentTheme());

document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* private mode */ }
    applyTheme(next, { animate: true });
  });
});

/* --------------------------------------------------- 2. nav state + menu */
const nav = document.querySelector(".site-nav");
if (nav) {
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      nav.classList.toggle("is-scrolled", window.scrollY > 8);
      ticking = false;
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const menuBtn = nav.querySelector(".menu-toggle");
  const setOpen = (open) => {
    nav.classList.toggle("is-open", open);
    if (menuBtn) {
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    }
  };
  if (menuBtn) {
    menuBtn.addEventListener("click", () => setOpen(!nav.classList.contains("is-open")));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        setOpen(false);
        menuBtn.focus();
      }
    });
    document.addEventListener("click", (e) => {
      if (nav.classList.contains("is-open") && !nav.contains(e.target)) setOpen(false);
    });
    nav.querySelectorAll(".nav-links a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
    window.matchMedia("(min-width: 900px)").addEventListener("change", (e) => { if (e.matches) setOpen(false); });
  }
}

/* ------------------------------------------------- 3. sliding indicator */
const links = document.querySelector(".nav-links");
if (links) {
  const indicator = links.querySelector(".nav-indicator");
  const active = links.querySelector('a[aria-current="page"]');
  const desktop = window.matchMedia("(min-width: 900px)");

  const moveTo = (a) => {
    if (!indicator || !desktop.matches) return;
    if (!a) { indicator.classList.remove("is-visible"); return; }
    const pad = 12; // matches the link's horizontal padding
    const linkBox = a.getBoundingClientRect();
    const listBox = links.getBoundingClientRect();
    indicator.style.width = `${linkBox.width - 2 * pad}px`;
    indicator.style.transform = `translateX(${linkBox.left - listBox.left + pad}px)`;
    indicator.classList.add("is-visible");
  };

  if (indicator) {
    links.classList.add("has-indicator");
    // Place without animating on first paint
    indicator.style.transition = "none";
    moveTo(active);
    indicator.getBoundingClientRect();
    indicator.style.transition = "";

    links.querySelectorAll("a").forEach((a) => {
      a.addEventListener("mouseenter", () => moveTo(a));
      a.addEventListener("focus", () => moveTo(a));
    });
    links.addEventListener("mouseleave", () => moveTo(active));
    links.addEventListener("focusout", (e) => { if (!links.contains(e.relatedTarget)) moveTo(active); });
    window.addEventListener("resize", () => moveTo(active));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => moveTo(active));
  }
}

/* ------------------------------------------------------- 4. reveals */
const revealables = document.querySelectorAll(".reveal");
document.querySelectorAll("[data-reveal-group]").forEach((group) => {
  group.querySelectorAll(":scope > .reveal").forEach((el, i) => el.style.setProperty("--reveal-i", i));
});

if ("IntersectionObserver" in window && !reduceMotion.matches) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );
  revealables.forEach((el) => io.observe(el));
} else {
  revealables.forEach((el) => el.classList.add("is-visible"));
}

/* Academic Journey: the axis draws as the section scrolls through the
   viewport, lighting each node as the line reaches it. Reduced motion (or
   no JS) leaves the line fully drawn. */
document.querySelectorAll("[data-journey]").forEach((tl) => {
  if (reduceMotion.matches || !("IntersectionObserver" in window)) return;
  const items = Array.from(tl.querySelectorAll(".journey__item"));
  const nodes = items.map((li) => li.querySelector(".journey__node"));
  let ticking = false;
  let active = false;

  function update() {
    ticking = false;
    const rect = tl.getBoundingClientRect();
    const h = rect.height || 1;
    const tip = window.innerHeight * 0.6 - rect.top;      /* line tip sits 60% down the viewport */
    const p = Math.min(1, Math.max(0, tip / h));
    tl.style.setProperty("--journey-p", p.toFixed(4));
    tl.style.setProperty("--journey-y", `${(p * h).toFixed(1)}px`);
    tl.classList.toggle("is-complete", p >= 1);
    const lineEnd = rect.top + p * h;
    nodes.forEach((n, i) => {
      const r = n.getBoundingClientRect();
      items[i].classList.toggle("is-reached", r.top + r.height / 2 <= lineEnd + 1);
    });
  }
  const request = () => { if (active && !ticking) { ticking = true; requestAnimationFrame(update); } };

  tl.classList.add("is-armed");
  update();
  new IntersectionObserver(([entry]) => { active = entry.isIntersecting; if (active) request(); else update(); },
    { rootMargin: "20% 0px" }).observe(tl);
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
});

/* ------------------------------------------------- 5. module loader */
const modules = document.querySelectorAll("[data-module]");
if (modules.length) {
  const lazy = "IntersectionObserver" in window
    ? new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          obs.unobserve(entry.target);
          load(entry.target);
        });
      }, { rootMargin: "200px" })
    : null;

  function load(el) {
    const name = el.getAttribute("data-module");
    if (!/^[a-z0-9-]+$/.test(name)) return;
    import(new URL(`./modules/${name}.js`, import.meta.url).href)
      .then((mod) => mod.default && mod.default(el, { theme: currentTheme(), reduceMotion: reduceMotion.matches }))
      .catch((err) => console.warn(`[cm] module "${name}" failed to load`, err));
  }

  modules.forEach((el) => (lazy ? lazy.observe(el) : load(el)));
}
