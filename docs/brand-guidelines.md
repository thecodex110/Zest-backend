# Zest Brand Guidelines (Midnight Emerald Identity)

> *Note: "Zest" branding and visual identity are established provisionally pending formal trademark and domain clearance.*

## 1. Logo System (`src/components/brand/zest-logo.tsx`)
Original geometric **Conversation Momentum** emblem pairing forward diagonal ribbons with terminal connection nodes — avoiding Cyera's circular emblem, WhatsApp chat bubbles, and generic sparkles.

- Variants: `mark`, `wordmark`, `horizontal`, `compact`
- Tones: `default` (Deep Emerald `#105641` + Mint `#BDF9B5`), `inverse` (Mint `#BDF9B5` mark + Warm Ivory `#F6F5EF` type on Midnight Emerald `#071F19`), `mono`
- Favicon: [icon.tsx](file:///c:/Users/aamir/OneDrive/Desktop/BriefDock/wacrm-main/src/app/icon.tsx) (`#071F19` + `#BDF9B5` / `#45A982`)
- Social Sharing Graphic: [opengraph-image.tsx](file:///c:/Users/aamir/OneDrive/Desktop/BriefDock/wacrm-main/src/app/opengraph-image.tsx)

## 2. Attribution & Compatibility
- Customer-facing branding reads from `src/lib/brand.ts` (`BRAND.name = "Zest"`).
- Backward-compatible API key prefixes (`wacrm_live_`) and webhook HMAC headers (`X-Wacrm-Signature`) are preserved.
- Original upstream MIT License (`LICENSE`, `Copyright (c) 2026 Arnas Donauskas`) remains intact.
