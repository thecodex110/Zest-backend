# Zest Design System & Verified Tokens

## 1. Emerald & Warm Ivory Palette (WCAG 2.2 AA Checked)

| Role | Token / Hex | Surface / Pairing Proof |
|---|---|---|
| Midnight Emerald | `#071F19` | Hero, statement, industry band, footer & dark mode base |
| Deep Emerald | `#105641` | Light-mode primary CTA (`8.64:1` on White, `7.91:1` on Ivory) |
| Jade | `#45A982` | Dark-surface connection strokes & borders (`5.95:1` on `#071F19` — never small text on white) |
| Mint Highlight | `#BDF9B5` | Selective accent badges, hero mint italic, primary CTAs on dark (`14.26:1` with `#071F19`) |
| Warm Ivory | `#F6F5EF` | Light canvas (`#14221B` ink = `15.09:1`, `#64736A` secondary = `4.58:1`) |
| Soft Border | `#D8E1D8` | Crisp hairline borders on light cards & floating navbar |

## 2. Typography Pairing
- **Interface & Sans Display (`--font-sans`)**: `Hanken_Grotesk` (navigation, UI labels, crisp headlines)
- **Editorial Serif Accent (`--font-serif`)**: `Instrument_Serif` (regular & italic emphasis inside hero, statement, and editorial headers)
- **Telemetry & Pricing (`--font-mono`)**: `JetBrains_Mono` (`tabular-nums` for `₹` amounts, phone numbers, API keys, timestamps)

## 3. Motion Architecture
- GPU-only properties (`transform`, `opacity`) via `motion/react` + CSS atmospheric pulse/transitions.
- Application workflows stay crisp (`DURATION.fast: 0.15s`, `base: 0.24s`); marketing scenes run smoothly up to `DURATION.page: 0.6s`.
- Global `useReducedMotion()` disables movement across hero network diagrams, tabs, carousels, and modals cleanly.
