# Redesign status: "The Computational Mathematician"

_Last updated: 2026-12-14_

| | |
|---|---|
| **Branch** | `redesign/computational-mathematician` (merged to master; see Deployment) |
| **Current stage** | Milestone 1 and the animated hero are **live** (merged to master on 2026-12-14). Remaining pages still use interim styling. |
| **Last commit** | `6018fd1`, pushed to `origin/master` |
| **Deployment** | Live at https://animesh-math.github.io/about-me/ . Further work continues on the redesign branch; each merge to master needs explicit approval. |

---

## Local preview

```
./scripts/preview.sh
```

Open **http://localhost:4000**. Pages reload by themselves when files change. Stop with Ctrl-C. If port 4000 is busy: `./scripts/preview.sh --port 4001`.

Toolchain:

- **Ruby:** Homebrew `ruby@3.3`. Ruby 4.0 is also installed but can't run GitHub Pages' older Jekyll.
- **Gems:** `github-pages` 233 (Jekyll 3.10), installed in `vendor/bundle`, which git ignores.
- **Dev config:** `_config.dev.yml` sets `url: http://localhost:4000`. The preview script layers it on top of `_config.yml`; GitHub Pages never uses it.

---

## Architecture decisions

- **Platform:** Jekyll and the `github-pages` gem stay, and so does the classic GitHub Pages build from `master`. MathJax 3 stays, loaded from the CDN.
- **Styles:** the AcademicPages Sass stack is replaced by a new design system in `_sass/cm/`. All colours, spacing, type sizes, radii, shadows and timings are CSS custom properties, so the theme switches in the browser by flipping `html[data-theme]`.
- **Old Sass compiler:** GitHub Pages compiles Sass with Ruby Sass 3.7, which tries to do arithmetic inside `clamp()` and `min()`. Every fluid value is therefore a token in `_tokens.scss`, not written inline.
- **JavaScript:** the jQuery bundle (greedy-nav, magnific-popup, smoothScroll, fitvids) is replaced by `assets/js/site.js`, one small ES module with no dependencies.
- **Fonts:** self-hosted, so no requests go to Google Fonts.
- **Content:** unchanged, apart from the agreed rename of "Blog Posts" to "Notes".

---

## Milestone 1: what's done

### Design system (`_sass/cm/`)

| File | Contents |
|---|---|
| `_tokens.scss` | Colour (dark default, light "lab notebook"), type scale, spacing, layout measures, radii, shadows, motion; breakpoint mixins (640 / 900 / 1200 px) |
| `_mixins.scss` | Animated link underline, hover-only underline, faint coordinate grid with fade mask |
| `_fonts.scss` | `@font-face` rules for the self-hosted fonts |
| `_base.scss` | Reset, ambient radial glows, selection and focus styles, skip link, theme cross-fade |
| `_typography.scss` | Heading scale, prose, lists, quotes, code, scrolling tables, MathJax (display equations scroll horizontally) |
| `_layout.scss` | Container, full-bleed (for wide figures), sections, section heading, page header, split and grid layouts |
| `_components.scss` | Buttons, cards, publication status labels, timeline, figure frame with corner ticks, social links, decorative glyph |
| `_nav.scss` / `_footer.scss` | Sticky nav, sliding indicator, theme and menu buttons, mobile drop-down; footer |
| `_home.scss` | Hero, hero figure colours, profile panel, About text, Research section |
| `_legacy.scss` | Temporary styles for AcademicPages include markup not yet rebuilt (removed in step 4) |
| `_motion.scss` | Hero entrance, scroll reveals, reduced-motion overrides |

`assets/css/main.scss` now imports only `cm/*` plus Font Awesome (icons only).

**Palette:**

| Role | Dark | Light |
|---|---|---|
| Background | `#0B1120` | `#F6F8FB` |
| Surface / cards | `#152238` | `#FFFFFF` |
| Primary accent | `#38BDF8` | `#0369A1` |
| Secondary accent | `#F5B942` | `#B45309` |
| Text | `#F1F5F9` | `#1E293B` |
| Secondary text | `#94A3B8` | `#475569` |

The light theme's accents are deeper so they stay readable on white.

### Fonts (`assets/fonts/cm/`)

Space Grotesk 400–700, Inter 400–600 (upright and italic), and JetBrains Mono 400–500. All are variable-weight files with the latin subset only, 156 KB in total. Each font's OFL license file sits beside it.

### Navigation, footer and behaviour

- **Nav** (`_includes/site-nav.html`):
  - a brand mark: nested contour lines around an amber source point;
  - links from `_data/navigation.yml`;
  - a sliding active indicator;
  - the theme toggle;
  - a mobile menu that closes on Escape, an outside click, or choosing a link.
- **Navigation data:** each link can list extra URL prefixes for which it counts as current (`also`), so a publication's own page highlights "Publications". `hide_when_empty: posts` hides "Notes" while there are no posts; `/year-archive/` still works.
- **Footer** (`_includes/site-footer.html`): role and affiliation, contact links, sitemap, feed, last-updated date, and credit to Jekyll and AcademicPages.
- **`assets/js/site.js`:**
  - the theme toggle, remembered in the browser (defaults to dark; set before first paint by an inline script in `head.html`);
  - the nav's scrolled state and the mobile menu;
  - the sliding indicator;
  - scroll reveals with IntersectionObserver;
  - a module loader for future visualisations.

### Homepage (`_layouts/home.html`, used by `_pages/about.md`)

1. **Hero:**
   - a small avatar with role and affiliation;
   - the name, very large;
   - a one-line summary;
   - buttons: Research, Curriculum vitae, Get in touch;
   - the hero figure with a MathJax caption.
2. **01 About:** a profile panel (portrait in a figure frame, affiliation, location, email, social links) beside the About text, which is unchanged.
3. **02 Research:** publication cards showing status, title, coauthors, venue, and Paper / arXiv buttons, with a link to all publications.
4. **03 Talks & teaching:** a timeline of talks and teaching, newest first.

The summary line and the figure caption are front matter in `about.md` (`hero_lede`, `hero_caption`), built from phrases already in the About text.

### Hero figure

- `scripts/generate_hero_figure.py` (NumPy and SciPy) solves a steady advection–diffusion problem, −κΔc + u·∇c = f.
- The flow u is divergence-free: a uniform drift plus three Gaussian vortices. The three amber points are the sources.
- The figure draws streamlines, sparse velocity arrows and concentration contours, simplified with the Ramer–Douglas–Peucker algorithm.
- Output: `_includes/hero-figure.svg`, about 18 KB. Its colours come from CSS classes, so it follows the theme.
- It's a placeholder for the Phase 2 interactive simulation.

### Publication metadata

- **Status labels:** each category in `_config.yml` now has a `label` (Ongoing / Under review / Published / Book / Conference paper). Labels appear only for categories that define one (`_includes/pub-status.html`).
- **Venue line:** `_includes/pub-venue.html` writes it by category. Published entries show "Venue, Year". Ongoing and under-review entries show their venue text as written.

### Other layouts

`single`, `archive`, `talk`, `splash` and `archive-taxonomy` are rebuilt on the new frame: page header with grid backdrop, narrow reading column, prose styles. All existing metadata, share buttons, pagination, taxonomy, comments and related-post hooks are kept. Their lists still use the temporary `_legacy.scss` styles.

### Fixes along the way

- The under-review paper's page used to read "Published in Submitted (2026), 2026". It now reads "Submitted (2026)".
- The `repository` setting in `_config.yml` pointed at the AcademicPages template; it now names `Animesh-math/about-me`.
- `main.min.js` was loaded twice (in `head.html` and `scripts.html`). It's no longer loaded at all.
- The polyfill script before MathJax is removed; modern browsers don't need it.

### Verification

- `jekyll build` succeeds with the same `github-pages` gem version that GitHub Pages uses.
- The set of 32 HTML pages matches the pre-redesign baseline exactly.
- No generated page references jQuery or `main.min.js`.
- `site.js` passes `node --check`.
- Status labels render for all three publications, matching their categories.
- The nav marks the current page correctly on publication, talk and CV pages.
- **Not done:** visual screenshots. Headless Brave can't get a display in this environment, so the visual review happens in your browser.

### Build and config changes

- **`.gitignore`:** adds `vendor/`, `.bundle/` and `.jekyll-cache/`.
- **`_config.yml` exclude list:** adds `scripts`, `assets/js/modules/README.md`, `.claude` and `_config.dev.yml`. `REDESIGN_STATUS.md` (this file) is added too, so it isn't published.
- **`_pages/year-archive.html`:** the title is now "Notes".

### Content updates (made by Animesh)

- **Hero text** (`hero_lede` in `_pages/about.md`): "I work on PDE-constrained optimization, inverse problems, and scientific computing, with a particular interest in numerical methods and uncertainty in mathematical models."
- **About section:** rewritten as six new paragraphs (advisor and background, research, interests, visualization, guitar and hobbies, chalkboards).

### Animated hero (pulled forward from Phase 2)

- **`assets/js/modules/advection-diffusion.js`** is a real-time solver of ∂ₜc + u·∇c = κΔc + f on a 150 × 130 grid. Advection is semi-Lagrangian and diffusion is explicit, with κ = 0.0025 and Δt = 0.0025. It uses the same flow and sources as the static figure, with gently breathing eddies and pulsing sources.
- **Drawing:** a concentration haze, contour lines computed with marching squares, tracer particles moving along u with fading trails, and pulsing source markers. A click releases a puff of dye.
- **Behaviour:** it spins up behind the static figure, then cross-fades in. It pauses when off-screen or when the tab is hidden, and it follows the theme colours. Reduced-motion visitors and anyone without JavaScript keep the static SVG.
- **Wiring:** `data-module="advection-diffusion"` on `.hero__canvas` in `_layouts/home.html`; CSS in `_sass/cm/_home.scss`; caption updated in `_pages/about.md`.
- **Checked in Node with a stubbed DOM:** stable over 900 frames with no NaNs. About 2.8 ms per frame for the simulation and contours (the canvas drawing itself isn't included in that time).

### Academic Journey, CV and fixes (2026-12-14)

- **Academic Journey** (homepage section 02; Research and Talks & teaching renumbered to 03 and 04).
  - Content: `_data/journey.yml` (dates follow `files/Academic_CV.pdf`). Markup: `_includes/academic-journey.html`. Styles: `_sass/cm/_journey.scss`. Scroll-linked line: `assets/js/site.js`.
  - Photos: `images/journey/` (Wikimedia Commons, CC BY-SA 4.0 / CC BY 4.0, cropped to 3:2; WebP 720/1200 plus a JPEG fallback). Credits under each photo and in `images/journey/CREDITS.txt`.
  - Alternating sides on desktop, single column under 900 px. The axis draws as you scroll and lights each node; photos and details slide in; photos zoom slightly on hover. Reduced motion or no JS: line fully drawn, no movement.
- **CV page:** Education section removed (now on the homepage); download link is a button. The PDF is unchanged.
- **Publications page:** the Google Scholar sentence removed (Scholar stays in the profile and footer).
- **Download CV fix:** the page header's decorative grid extended 2 rem under the header and swallowed clicks on the first line of content, which on /cv/ was the download link. It now has `pointer-events: none` (same for the hero grid).
- **Horizontal overflow fix:** the ∇ glyph in Research widened the page by ~19 px (sideways wobble on phones); `.research` now clips it.

---

## Next steps

1. **Your review of milestone 1** in the browser:
   - both themes;
   - a large desktop, a tablet and a phone width;
   - how busy the hero figure is;
   - the amount of decoration (section numbers, the ∇ glyph, corner ticks, the grid).
2. **Remaining pages:** Publications (grouped cards), Talks and Teaching (timeline), the CV (Markdown and JSON versions), Notes, the sitemap, and the individual publication, talk and teaching pages.
3. **Cleanup:**
   - delete the unused legacy files: `assets/js/main.min.js`, `_main.js`, `plugins/`, `collapse.js`, `collapse.css`, the old `_sass/layout`, `_sass/theme`, `_themes.scss`, `_syntax.scss`, Susy, breakpoint, magnific-popup, `masthead.html`, `sidebar.html`, `author-profile.html` and `footer.html`;
   - remove `_legacy.scss`.
4. **Final checks:** responsive widths, reduced motion, contrast, MathJax and tables in both themes, links, and old URLs against the baseline.
5. **Your approval**, then merge into master.

### Phase 2 and later (not in scope yet)

- An interactive advection–diffusion hero that replaces the static SVG through `data-module`.
- Interactive research cards and scientific visualisations (`assets/js/modules/`, see its README).

---

## Known issues and notes

- The share buttons build URLs from the page path without the domain. This was already the case before the redesign and is left unchanged for now.
- `talkmap.html` embeds a `/talkmap/map.html` that the notebook generates. Also unchanged from before.
- Leftover template demo pages (`markdown.md`, `terms.md`, `non-menu-page.md`, `archive-layout-with-content.md`) are kept and get the generic page styling.
- The compiled CSS is 136 KB (previously 159 KB). Most of it is Font Awesome's icon list, which could be trimmed later.
