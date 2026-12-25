# Zest independent landing redesign

Scope: homepage only. Replaces the prior Zero-inspired long homepage with an original asymmetric layout, guided simulated conversation journey, compact feature mosaic, industry selector, FAQ, CTA and navigation/footer. The existing dedicated `/demo`, pricing, help, solutions and application routes remain unchanged. No backend, authentication, database, lockfile, or environment changes. No new packages.

Files to merge: `src/app/page.tsx`, `src/components/marketing/zest-landing.tsx`, `src/components/marketing/zest-landing.css`. All three should be applied together. Back up the current project first. If your local code has changes newer than the uploaded ZIP, use only these files rather than replacing the whole project; review any customizations to page.tsx before replacing it.

Animation: CSS entrance and scroll-entry reveals, SVG route trace, floating message and orbit, state-driven four-step demo with pause and viewport/tab visibility checks, interactive industry selector, button micro-interactions. Reduced-motion preferences are respected. All sample content is fictional and no message/AI operation is called. The old richer demo remains available at `/demo`.

Verification here: TypeScript transpilation syntax and PostCSS parsing passed. A static browser render of the new component using stubbed React state, logo and links, and fallback system fonts was checked at 320, 390, 768, 1024, 1440 and 1920 pixels with no document-level horizontal overflow. This is NOT a running Next.js/React 19 test. npm registry resolution failed in the environment (EAI_AGAIN), so dependencies, live animation state transitions, full type checking, lint, build, Supabase connectivity and integration tests were not executed. Preview images are static layout renderings, not actual Next.js screenshots.

On Windows, from the root of the local project:

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run dev
```

Open `http://localhost:3001` (or terminal-reported port). Verify desktop and mobile, scroll reveals, pause/play, all four guided demo states, all five industry choices, mobile menu, FAQ and actual routes; confirm reduced motion, no browser errors, and existing CRM auth. Do not overwrite or share `.env.local`; do not reset Supabase. If dependencies are not installed locally use `npm.cmd ci` first.
