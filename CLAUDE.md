# Companion website — instructions for Claude

This repository publishes https://submarrin.github.io/non-euclidean/ (GitHub Pages, branch `main`, root).

## The site is generated from the thesis
- `index.html` is **generated**. Do not edit it by hand.
- Source of truth for chapter text and bibliography: the private thesis repo
  `submarrin/master_thesis_non-euclidean`. Which thesis files feed which tab is set in
  `CHAPTERS` in `tools/build_site.py` (now: ch. 2 ← `ch02_history.tex` + `references.bib`, the whole chapter; the author considers chapter 2 complete since 2026-12-06, and the partial copy `ch02_history_iter0.tex` was deleted then. The bibliography heading is read from `main.tex`). Ch. 3 ← `ch03_math.tex`, but only the parts listed in its `"sections"` key: `\section` or `\subsection` labels; a listed subsection comes with the opening of its section (now: the chapter opening, the opening of §3.1 and §§3.1.1–3.1.3: `subsec:pasch`, `subsec:absolute_theorems`, `subsec:parallel_equivalents`); everything else shows its heading after a note from `tools/overrides.json` (`omitted_note`). To publish more, add the label there. References to parts not shown become plain text; references to another tab (e.g. ch. 3 → §2.5) link across.
- Page design, tabs, figures (SVG), portraits, placeholders: `src/page.html`.
- Site-only wording that intentionally differs from the thesis: `tools/overrides.json` (keep it short).
- Local preview build: `python3 tools/build_site.py --thesis <path to thesis repo>` (do not commit the result).

## Rule: only the pipeline publishes index.html
- **Never commit `index.html` yourself**, not even after a local build: a local build may use an old
  copy of the thesis and silently undo newer text (this happened on 2026-10-16).
  Commit only sources (`src/`, `tools/`, `img/`, …) and push; the pipeline builds and publishes.
- Both pipelines run `tools/publish.sh`, which always builds from the **current thesis `main`**
  and, if the push is rejected because someone else published first, refreshes both repos and rebuilds.
  - Thesis repo, `.github/workflows/update-site.yml`: on every push to the thesis `main`.
  - This repo, `.github/workflows/build.yml`: on every push to this repo's `main`, daily, and by hand
    (Actions → Build and check website → Run workflow).
- Version stamp: every page carries `<meta name="thesis-commit" content="<sha>">` and a footer line
  "Built from thesis version <sha> (<date>)". The `check-live` job compares the live page with the
  thesis `main` and fails (GitHub emails the owner) if they differ for 15 minutes.
- Local builds are previews only. If the thesis has uncommitted changes, the build warns and the
  stamp says "with uncommitted local changes".
- Only supervisor-approved files are listed in `CHAPTERS`. Add a chapter there only when the author says it is approved.

## Figures
Figures are converted from the thesis TikZ at build time by `tools/tikz2svg.py` (scopes, paths, plot
coordinates, arcs, circles, nodes, foreach, clip, fills). So a changed figure in the thesis updates the site
automatically. If a figure uses TikZ the converter does not support, the build warns and falls back to a
hand-drawn SVG in `src/page.html` (`FIGS`), guarded by a hash in `tools/figures.lock.json`; without a
fallback the page shows a short "being drawn" note. Prefer extending the converter over hand drawings.

## Laboratory (`labs.html`, `labs/`)
- A separate, hand-written page (not generated; commit it directly). Linked from the end of the tab rail in `src/page.html`.
- The thesis-only and supervisor-approval rules apply to the chapter text only. The Sandbox and the Laboratory
  may contain any material, animations and 3D models (author, 2026-12-15): the site is also for the author to
  understand the mathematics. Writing rules (`STYLE.md` in the thesis repo, British English) still apply.
- Lab 1 Curvature: `labs/curv-math.js` (mathematics, no drawing: surfaces, curvature, geodesics by RK4,
  shooting, Gauss–Bonnet integral, parallel transport, geodesic circles) and `labs/curvature.js` (three.js
  scene, panel, experiments). Three.js 0.160 and KaTeX from CDNs. No levels: everything is shown to every reader (the thesis's trajectories are not used on the Laboratory page, author 2026-12-15).
- Each lab is its own page: `labs.html` (Lab 1), `lab2.html` … `lab8.html`; shared styles in `labs/labs.css`;
  day/night switch `theme.js` (in every page head, also `src/page.html`).
  When adding a lab, update the rail in every lab page.
- Lab 2 Four models: `labs/hyp-math.js` (hyperboloid points, conversions to disk/Klein/half-plane, the four distance
  formulas, circles, horocycles, equidistant curves, disk isometries) and `labs/models.js` (three 2D canvases + three.js
  hyperboloid with both projections).
- Lab 3 Conics: `labs/ck-math.js` (Cayley–Klein plane with absolute K(x²+y²)+z²=0: distance, complex cross-ratio,
  Laguerre angles, circles as conics, polars) and `labs/conics.js`. K = −1 is the Klein disk of Lab 2, K = 1 Cayley's
  absolute x²+y²+z²=0 (thesis §2.4).
- Labs 4 and 5 draw with `labs/hview.js` (one 2D picture in the Poincaré disk, Klein disk or half-plane; curves and
  points of the hyperboloid; dragging of points and ideal points) and the line/foot/ideal-end/common-perpendicular
  functions at the end of `labs/hyp-math.js`.
- Lab 4 Parallels (`labs/parallels.js`): ℓ with ends Ω₁, Ω₂, P, foot F, limiting parallels p, p′ (thesis letter p),
  Π(d) = 2 arctan e^{−d/k} with its graph, a third line m at angle θ (meets / limiting / diverging with common perpendicular).
- Lab 5 Triangles (`labs/triangles.js`): free triangle (size, split for additivity of the defect), right triangle
  (cosh c = cosh a cosh b), triangle from its angles, ideal triangle, Saccheri ABCD (thesis lettering), Lambert (cos φ = sinh a sinh b).
- Lab 6 Isometries (`labs/mobius.js` maths, `labs/isometries.js` page): PSL(2,R) acting on the half-plane; rotation,
  horocyclic translation, translation along a line, matrix (d = (1+bc)/a), two reflections; classification by |a+d|
  (thesis §3.4 and Trajectory 3, examples T₁ = 4z, T₂ = z+1, T₃ = −1/z); powers T^t for the animation and the orbits.
- Lab 7 Tessellations (`labs/tiling.js` maths, `labs/tessellations.js` page): regular {p,q} built as in the thesis
  (Corollary "tiling"): the p-gon from 2p triangles OMV, neighbours by exact reflections X ↦ X − 2⟨X,N⟩N on the
  hyperboloid; condition (p−2)(q−2) > 4, angle 2π/q, area (p−2)π − 2πp/q, R, r, a; Euclidean and Platonic cases
  explained; drag O / turn to move the tiling; two colours (q even), rings, triangles OMV as a checkerboard.
- Lab 8 Parallel postulate (`labs/postulate.js`, uses `hview.js` and `hyp-math.js`): the equivalents of thesis §3.1.3
  (Playfair P1, angle sum P2, Wallis P3, rectangles P4) and Euclid's fifth, each drawn twice with the same numbers:
  Euclid's plane (plain canvas) and the Lobachevsky plane; summary table. History on the page only as in the thesis
  (attempted proofs, ch. 2; Wallis's argument as (P3) ⇒ (P1), ch. 3).

## Content rules (from the author)
- Use only material from the thesis files. Citations exactly as in the thesis (biblatex alphabetic labels).
- Citations show as a small raised "c"; the popup gives the citation. Citations that follow each other (only a
  comma, semicolon or space between them) share one "c", and the popup lists them all, separated by commas, each
  linked to its bibliography entry (`group_cites` in `tools/build_site.py`).
- No historical facts that are not in the thesis; put ideas without a source in `TODO.md` under "To verify".
- Portraits: public domain, with a credit line (Bolyai: CC BY-SA 3.0, kept with attribution).
- Images that are on the website but not in the thesis PDF go in the right-hand portrait column, at portrait size
  (`PORTRAITS`, or `SITE_FIGS` for drawings beside a paragraph), never as full-width figures in the text.
- Captions do not say that something is "not in the thesis PDF" or "for this website": the readers are students,
  who do not read the thesis (author, 2026-12-04).
