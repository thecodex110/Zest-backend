# Performance & Engineering Targets Report — Zest

## 1. Architecture Choices Implemented for Fast Mobile & 4G Delivery

- **Zero heavy 3D/WebGL dependencies added:** Built lightweight crisp SVG vectors, CSS custom properties, and GPU-composited Motion transforms (`transform` + `opacity` only) suitable for standard Indian mobile devices.
- **Self-hosted variable typography via `next/font/google`:** `Bricolage_Grotesque`, `Plus_Jakarta_Sans`, and `JetBrains_Mono` load with `display: "swap"` and zero external CSS runtime fetches.
- **Static & SSG prerendering:** `/`, `/pricing`, `/demo`, `/solutions`, `/solutions/[slug]`, `/help`, `/compare`, `/privacy`, `/terms`, and `/contact` compile to static HTML (`○` / `●` in `next build`), eliminating SSR DB round-trips on public landing traffic while client session probes (`useLandingSession`) run unobtrusively after paint.
- **No layout shift tab stages:** Hero 8-step journey container and story tour preview reserve explicit minimum heights so switching tabs never jumps the document flow.
- **Reduced motion compliance:** Shared `useReducedMotion()` collapses animations to instant/opacity fades across marketing components and CRM views.

## 2. Measurement Transparency (No Fabricated Lighthouse Metrics)

Live Chrome DevTools / Lighthouse scores (LCP, INP, CLS, Accessibility %, SEO %, Performance %) **have NOT been measured yet** because Chrome remote debugging (`DevToolsActivePort`) was unavailable during this session.

### Engineering Targets for Chrome Measurement Pass
- Largest Contentful Paint (LCP): `<= 2.5s` (mobile throttled)
- Interaction to Next Paint (INP): `<= 200ms`
- Cumulative Layout Shift (CLS): `<= 0.1`
- Lighthouse Accessibility / SEO / Performance: verify in Chrome DevTools Lighthouse against `http://localhost:3001` (or production build `npm.cmd run build ; npm.cmd start`).
