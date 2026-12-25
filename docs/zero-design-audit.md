# Zero.inc Live Visual Audit & Zest Adaptation Plan

Captured via headless Chromium (`1440×900` desktop and `390×844` mobile) on **December 16, 2026**, paired with the Verve Brand Strategy & Identity case study (`verveagency.com/work/zero-brand-strategy-identity`).

---

## 1. Observed Reference Metrics & Layout Architecture (`https://zero.inc/`)

| Dimension | Desktop (`1440×900`) Observed | Mobile (`390×844`) Observed |
|---|---|---|
| Horizontal overflow | `scrollWidth: 1425 <= innerWidth: 1440` (`0px` overflow) | `scrollWidth: 390 <= innerWidth: 390` (`0px` overflow) |
| Header height | `58px` floating pill-bottom header container | `55px` minimal brand + pixel grid menu icon |
| Headline scale | `68.4px` (`-1.368px` tracking), clean tight lockup without heavy boxed highlight | `36px` (`-0.72px` tracking), balanced 1-2 line stack |
| Hero stage | Announcement pill -> Headline -> Subcopy -> Dual CTAs -> Flanking **Yellow halftone wave trails** + **central 3D/metallic geometric sphere** + asymmetric **floating live notification pills** + **`01–04` Workbench tab switcher peeking at the bottom fold** | Stacked above-the-fold headline/CTAs -> floating notification -> central dimensional sphere + halftone halo |
| Typography pairing | Clean geometric sans (`Geist` / `Geomanist`) paired sparingly with monospace indices (`01`, `02`, `03`, `04`) | Clean sans + minimal mono |
| Visual transitions | Halftone dot sweeps, pixelated circular graphics, hairline grid structure, and full-width sticky node-flow / workflow stages (`Create deals...`, soft blue active nodes) | Condensed vertical stacking |

---

## 2. Baseline Zest Audit (`http://localhost:3001` Before This Upgrade)

Visual & DOM inspection of `before_zest_home_top.png`, `before_zest_home_mid1.png`, and `before_zest_login_top.png` caught concrete flaws to fix immediately:

1. **Theme Token Split in `src/app/globals.css` & `src/lib/themes.ts`:**
   - Base `bodyBg` reported `rgb(246, 245, 239)` (old Cyera Warm Ivory `#F6F5EF`) and default `zest` theme tokens still pointed to `#105641` Emerald / `#BDF9B5` Mint, leaving the CRM dashboard completely disconnected from the Yellow / Light Grey / Light Blue identity.
   - `Instrument_Serif` was still loaded in `src/app/layout.tsx` despite moving to a crisp modern geometric Zero-inspired typography system.
2. **Hero Composition (`ZeroHero`):**
   - Headline line 2 wrapped inside a heavy bordered box (`rounded-[10px] bg-[#FEF9C3] ring-1`), creating visual bulk instead of clean oversized typography.
   - Missing flanking **Yellow halftone trails**, **dimensional geometric/communication artwork**, **asymmetric floating notifications**, and the **Workbench integrated into the lower hero frame**.
   - Displayed technical jargon (`AES-256-GCM token vault`, `Optional BYO AI + wacrm-mcp`) right in the hero instead of SMB value.
3. **Auth Split Screen (`before_zest_login_top.png`):**
   - Multi-line wrapped yellow highlight spans overlapped slightly (`line-height` collision).
   - Bottom-left metadata showed database jargon (`AES-256-GCM credentials · Postgres RLS`) instead of reassuring plain-English messaging.
   - Primary CTA rendered black instead of high-contrast **Signal Yellow (`#FACC15`) with Deep Ink (`#0E1116`)**.
4. **Demo Fixture Privacy (`ZeroWorkbench`):**
   - Contained unmasked sample numbers (`+91 98204 11904`) that must use clear masked placeholders (`+91 98XXX XX104`).
5. **Repetitive Bento Bias:**
   - Need alternating full-width / split / sticky editorial sections across `Inbox`, `CRM`, `Pipeline`, `Automation`, `Campaigns`, and `AI Assist`, rather than grouping everything into uniform bento blocks.

---

## 3. Zest Adaptation Plan (Yellow × Light Grey × Light Blue)

- **Palette Standardization (App + Website Unified):**
  - Primary Canvas: `#F5F6F8` (Light Grey) · Elevated UI: `#FFFFFF` · Recessed Grey: `#EBEEF2` · Hairlines: `#E2E6ED`
  - Brand Signal Accent: `#FACC15` (hover `#EAB308`, soft `#FEF9C3`, always paired with `#0E1116` Deep Ink text — never white on yellow)
  - Secondary Accent: `#E0F2FE` (Ice Blue) · `#38BDF8` (Sky Blue) · `#0369A1` (Deep Accessible Blue)
  - Dark mode preserved for CRM users with charcoal neutral surfaces (`#0B0E14` / `#12161F`), crisp borders (`#1F2633`), Light Blue selected states, and high-contrast `#FACC15` Signal Yellow primary buttons with `#0E1116` text.
- **Typography:**
  - Unified `Plus Jakarta Sans` (`--font-sans` marketing headlines up to `clamp(2.75rem, 6.4vw, 6.5rem)` = `104px` on xl desktop) + `Hanken Grotesk` (`14px` CRM application readability) + selective `JetBrains Mono` (`11–13px` indices & live telemetry states); remove `Instrument_Serif`.
- **Graphic & Content Rules:**
  - Original **Zest Conversation Knot** geometric emblem, flanking **Yellow halftone wave trails**, **central 3D communication orb / layered WhatsApp workspace frame**, **pixelated conversation disintegrations**, and **halftone footer art**.
  - Plain, clear value copy written for Indian business owners (`From first hello to closed deal.`), keeping developer architecture (`REST API`, `MCP`, crypto specs) strictly in `/help` and `/docs` rather than leading marketing headlines.
