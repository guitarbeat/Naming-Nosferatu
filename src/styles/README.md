# Naming-Nosferatu Modular Styling & Theme System

Styling is organized into three deterministic layers imported by `src/index.css`:

1. **Token Contract (`src/styles/tokens.css`)** — Declares every semantic CSS custom property (`--nn-*`, Tailwind v4 `@theme inline` tokens, typography, radii, shadows, motion, and orb tokens). Component stylesheets only consume tokens and never hardcode theme hex palettes.
2. **Theme Presets (`src/styles/themes/*.css`)** — Self-contained visual themes scoped to `[data-style="<id>"]` with both Night (default) and Day (`[data-theme="day"]`) polarities:
   - `electron.css` (**Default**) — Modeled on `electron.alw.lol` (`Plus Jakarta Sans` / `Outfit` / `JetBrains Mono`, deep `#090d16` slate canvas, sky `#38bdf8` & indigo `#818cf8` accents, crisp architectural geometry).
   - `playbill.css` — Preserves the Pass 10d Midnight Studio / Matinee Playbill theatrical aesthetic (`Bodoni Moda` / `Instrument Sans`, aubergine velvet & rose paper, film grain, studio gels).
3. **Component Modules (`src/styles/*.css`)** — Focused structural modules: `base.css`, `layout.css`, `controls.css`, `drift-wall.css`, `duel.css`, `picks.css`, `results.css`, `dialogs.css`.

## How to Add or Swap a Theme (2 Steps)

### 1. Create a theme preset file
Copy `src/styles/themes/electron.css` to `src/styles/themes/<name>.css`, replace `[data-style="electron"]` with `[data-style="<name>"]`, and override the semantic tokens for Night (`:root[data-style="<name>"]`) and Day (`:root[data-style="<name>"][data-theme="day"]`). Then import it in `src/index.css` right alongside the other themes.

### 2. Register it in `src/lib/theme.ts`
Add `<name>` to the `ThemeStyle` union and `THEME_STYLES` registry in `src/lib/theme.ts` (including its `themeColor` for `night` and `day`), and add its pre-paint background/color entry to `index.html` if desired. The header style switcher, `localStorage` persistence (`nn-style`), and URL preview param (`?style=<name>&theme=night|day`) pick it up automatically.
