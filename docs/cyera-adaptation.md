# Cyera-Inspired Design Adaptation — Zest

## 1. Browser Inspection Disclosure

Per **Section 2 (Mandatory Live Website Research)**, attempting to open `https://www.cyera.com/`, `/platform`, `/solutions`, `/about`, and `http://localhost:3001` via Chrome DevTools MCP returned:

`Could not find DevToolsActivePort for chrome at C:\Users\aamir\AppData\Local\Google\Chrome\User Data\DevToolsActivePort (ENOENT)`

Because Chrome remote debugging (`chrome://inspect/#remote-debugging`) is not enabled on this Windows machine, no live screenshots or undocumented animations from Cyera's site were invented. Every architectural adaptation below implements the explicit design direction, typography pairing, section sequence, emerald palette, and interaction model specified for Zest without copying any external code or visual assets.

---

## 2. How Cyera-Inspired Principles Translate to Zest

| Principle | Cyera-Inspired Editorial Standard | Original Zest Adaptation |
|---|---|---|
| Color Philosophy | Deep midnight & emerald atmosphere contrasting warm ivory editorial bands and selective mint highlights | `#071F19` Midnight Emerald hero/statement/footer + `#F6F5EF` Warm Ivory content bands + `#105641` Deep Emerald light actions (`7.91:1` AA/AAA contrast) + `#45A982` Jade dark accents (`5.95:1` on dark) + `#BDF9B5` Mint highlights (`14.26:1` with dark ink) |
| Typography Mix | Crisp grotesque sans paired with expressive editorial serif accents & tight tracking | `Hanken_Grotesk` UI/sans + `Instrument_Serif` (regular & italic) inside hero second lines & statement highlights + `JetBrains_Mono` for INR/telemetry numerals |
| Navigation Choreography | Transparent light-on-dark hero bar morphing cleanly into a floating rounded bar on scroll | Transparent `#F6F5EF` nav with Mint CTA over hero → floating pill header (`bg-white/95`, `#D8E1D8` border) with mega-menus (`Platform`, `Solutions`, `Resources`, `Company`) |
| Hero Worldbuilding | Full-bleed dark illustrated environment rather than generic centered SaaS cards | Illuminated geometric Zest customer-communication constellation tracing 7 live synthetic stages (`Inbound Chat → Inbox → Profile → Rep Assigned → Pipeline Deal → Scheduled Follow-up → Deal Progress`) |
| Alternating Pacing | Dark immersive sections broken by warm ivory functional & carousel sections | Announcement bar → Dark Hero → Ivory Updates Carousel → Problem Panels → Dark Brand Statement → Interactive Unified Platform SVG → Interactive Feature Tabs → Sticky 6-Stage Journey → Dark/Ivory Solutions Carousel → Editorial Outcomes → FAQ & Docs → Dark Final CTA & Footer |
| Application Restraint | High craft in marketing, crisp utility in the daily software workspace | Warm Ivory / Crisp White surfaces inside CRM screens with Midnight Emerald primary rail highlights, zero distracting landscape theatrics inside Inbox/Pipelines/Flows |
