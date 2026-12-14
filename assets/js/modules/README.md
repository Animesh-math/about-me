# Visualisation modules

Interactive figures and simulations live here, one ES module per file. They
are loaded on demand by `assets/js/site.js` when an element carrying
`data-module="<name>"` scrolls near the viewport:

```html
<div class="hero__canvas" data-module="advection-diffusion">
  {% include hero-figure.svg %}   <!-- static fallback until the module runs -->
</div>
```

```js
// assets/js/modules/advection-diffusion.js
export default function init(el, { theme, reduceMotion }) {
  // build a <canvas>, replace or overlay the static fallback, start drawing.
  // Listen for theme changes:
  document.addEventListener("cm:themechange", (e) => { /* e.detail.theme */ });
}
```

Conventions:

- Module names are lowercase, hyphenated, matching the file name.
- Always keep a static fallback in the markup (SVG or image) so the page
  works without JavaScript and for reduced-motion visitors.
- Respect `reduceMotion`: render a still frame instead of animating.
- Read colours from CSS custom properties (`getComputedStyle(el)
  .getPropertyValue("--accent")`) so both themes stay in sync.
