/* ==========================================================================
   One-time number reveal. Every [data-count] inside the element counts up
   from 0 to the number already written in the page, once, when it first
   scrolls into view. No-JS and reduced-motion visitors see the number as is.
   ========================================================================== */

export default function init(el, { reduceMotion }) {
  if (reduceMotion || !("IntersectionObserver" in window)) return;
  const nums = Array.from(el.querySelectorAll("[data-count]"));
  if (!nums.length) return;

  const targets = nums.map((n) => parseInt(n.textContent.replace(/\D/g, ""), 10) || 0);
  const ease = (x) => 1 - Math.pow(1 - x, 4);

  const run = () => {
    const t0 = performance.now();
    const step = (now) => {
      let done = true;
      nums.forEach((n, i) => {
        const dur = 900 + Math.min(700, targets[i] * 4);   // larger numbers run a little longer
        const p = Math.min(1, (now - t0) / dur);
        if (p < 1) done = false;
        n.textContent = String(Math.round(ease(p) * targets[i]));
      });
      if (!done) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    run();
  }, { threshold: 0.4 });
  io.observe(el);
}
