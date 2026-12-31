# Wildenflower shopSite — Agent Instructions

## Copy rule — plain wording (James, 2026-12-14; overrides the frame below)
All user-facing text is plain and factual. The "field journal" frame below is a
*visual* style only — never put its vocabulary in copy. Banned in visible text,
labels, headings and metadata: "Plate I/II…", "Entry №", "Field Journal", "Field Log",
"Find Your Wild", "Find Us in the Wild", "Freshly Gathered", "gathered", "catalogued",
"returns to the field", "treasures", "pour our hearts", "artisans", "intention",
"wild-crafted", "made slowly", the tagline "Made by hand. Found by heart.", lifetime
repair, and free-shipping thresholds. Don't invent facts (years, shipping, makers,
press, practices): ask James. Source of truth for wording: the Dec 14 brief (PR #161).

## Brand Identity — Field journal frame (visual only; see Copy rule)
Canonical vocabulary lives in `../CONTEXT.md` (glossary); these rules derive from it.
Frame: a naturalist's field journal — sunlit, alive, wild-gathered. Every product is an
entry found in the field and catalogued with care. The site is the journal, not the
entries: chrome stays quiet, product photography carries the color.

Kept from the old brand: name Wildenflower (tagline cut 2026-12-14),
mushroom logo (2026-12-14). Everything else below is the 2026-06 overhaul.

Two registers (every surface belongs to exactly one):
- **Open Field** (light): parchment #F4EFE7 base — browse/read/buy surfaces
  (catalog, PDP body, cart). Quiet parchment chrome.
- **Deep Woods** (dark): deep plum #3B1D33 (token name forest) — brand-moment surfaces (hero,
  premium-tier collection, crystals). Never black. No ad-hoc saturated accents
  outside this register.

Colors (Mulberry & Ochre since 2026-12-26; old token names kept): parchment #F4EFE7, forest #3B1D33, terracotta #9A3D72, gold #C08A2C, sage #7D8450,
        earth #2A2027, dustyRose #D08B7A, inkBrown #4E3A47, cream #FCFAF6.
Fonts: IM Fell English (display/headings; one weight, never faux-bold), Literata (body/UI); replaced Cormorant + Lora 2026-12-09. NOT Playfair Display (rejected 2026-06-11).
**Catalog label** meta style: ALL CAPS, letter-spaced, thin gold rule (#C08A2C) —
eyebrows, category cards, PDP meta. Every piece is one of a kind, so it is catalogued like one.

Voice: maker story — made by the makers' own hands; process is part of the product.
Tie-dye is presented as craft, not counterculture. Crystals as color/light, never metaphysical.
Premium tier (mokume-gane / damascus / titanium, ~$120) gets gallery-weight presentation.

Avoid lanes (local-shop collisions, researched 2026-06-11):
- NO "wunderkammer" / "cabinet of curiosities" (HAIL Cincinnati owns it)
- NO occult/arcana framing (Hierophany & Hedge owns it)
- NO "trippy/cosmic/groovy/seekers" language (Wunderlust Covington owns it)
- NO purple (#7C3AED). NO blue-600. NO "boho", "festival brand", "tie-dye shop".

## Categories (5 at launch, hardcoded in category-cards.tsx)
Tie-Dye (tie-dye), Leather (leather), Jewelry (jewelry),
Crystals (crystals), Artwork (artwork).
Ceramics (ceramics) DEFERRED 2026-06-14 (C2) — not a launch line; zero corpus
support. Re-add (back to 6) when the line exists: category-cards.tsx,
components/footer.tsx, app/local/page.tsx, and lib/shopify-helpers.ts
(FALLBACK_NAV_ITEMS + VALID_HANDLES + bump the `items.length < 5` threshold to 6).
NO Mandala Art — that handle doesn't exist in Shopify.

## Architecture
Next.js 16.1.1 App Router / TypeScript / Tailwind CSS v4 / Shopify Storefront API (GraphQL) / Vercel.
React 19, Zustand for cart/wishlist state.
Auth: OAuth2 + PKCE via Shopify Customer Account API — DO NOT touch app/api/auth/.
ISR target: revalidate=60 for products, revalidate=300 for collections.

## Key Files
- app/globals.css — botanical CSS variables
- tailwind.config.ts — botanical token extensions
- components/ui/botanical-*.tsx — botanical primitives (already built)
- components/homepage/ — homepage section components
- components/cart-drawer.tsx — cart UI (terracotta themed)
- app/products/[handle]/page.tsx — product detail with existing JSON-LD
- app/sitemap.ts — dynamic sitemap (already implemented)
- ROADMAP.md — GSD phase tracking

## SEO Requirements
Every page: unique title/description via generateMetadata(), JSON-LD, canonical, og:image.
Products: Product schema (already done). Collections: BreadcrumbList schema (to add).
Homepage/About: LocalBusiness + Organization schema (to add).
FAQ: FAQPage schema (to add).

## Content Rules
NO fake testimonials, NO stock headshots, NO fabricated stats (no "2,500+", "50+ artisans", "98% recommend").
Product descriptions: BLUF format (core facts first sentence).
Crystal products: describe color, light, formation, and provenance — NO metaphysical
properties section (avoid-lane: occult framing belongs to Hierophany & Hedge).

## Web platform guidance
Before changing anything users see (markup, CSS, client JS, forms, images, a11y, perf),
consult the `modern-web-guidance` skill (plugin enabled in `.claude/settings.json`):
`npx -y modern-web-guidance@latest search "<2-5 word query>"`, then `retrieve <id>`.
Brand rules in this file win over generic guidance on look/voice.
For page-speed checks use the `chrome-devtools` MCP (`.mcp.json`): LCP target <= 2.5s on
throttled mobile; trace before/after any hero, image or animation change.

## Do Not Touch
- app/api/auth/ — OAuth flow is fragile, no tests
- Shopify API integration in lib/shopify.ts
- Cart mutations in lib/shopify/mutations/

## Build & test
- Next.js 16 App Router / TypeScript / Tailwind v4 / Shopify Storefront API / Vercel.
- Local: `npm run typecheck`, `npm run lint`, `npm run test:ui`, `npm run test:e2e`
  (Playwright), `npm run test:webhook`. `npm run build` runs `contrast:check` and
  `images:variants` first.
- Images: `next/image` uses `lib/image-loader.ts`, never Vercel's `/_next/image`
  optimizer (metered; it 402'd and broke live images Dec 2026). Shopify images resize on
  Shopify's CDN; local `/public` rasters get build-time variants in `public/_img/`. Do not
  add `unoptimized` or a new image host without updating the loader.
- `e2e/assets.spec.ts` fails on any broken image, srcset width, subresource or dead
  external link. `.github/workflows/deployed-smoke.yml` runs it against every Vercel
  deployment and every 6 h against prod, because some failures exist only on Vercel.
- Hooks: lefthook pre-commit runs `eslint --fix`, `tsc --noEmit`, **gitleaks** (secret
  scan), and `npm audit`. commit-msg enforces Conventional Commits
  (`feat|fix|docs|style|refactor|test|chore|build|ci|perf|revert`, scope optional).
- CI: `.github/workflows/ci.yml`.
- Worktrees on Brain (disk is 128 GB): get `node_modules` with `~/bin/shopsite-toolbox link <worktree>`,
  not a fresh `npm ci` (~720 MB each). It hard-links one shared install per `package-lock.json`;
  a symlinked `node_modules` outside the worktree breaks Turbopack builds. `shopsite-toolbox check`
  lists every worktree. Changing dependencies: `npm install` in the worktree is fine (it replaces
  files, the shared toolbox stays intact), then `shopsite-toolbox link` again after the lockfile merges.
- Claude Code runs `scripts/claude-check-edit.sh` after each TypeScript edit (types + lint). Other
  agents: run `npm run typecheck && npm run lint` after editing. Everyone: run `npm run build`
  once before calling a task done.
- Design: read `DESIGN.md` before any visual change.
- New behavior ships with focused tests proving the smallest changed contract. An untested
  change to an **existing** contract is **P0**; missing tests on **new** code are **P1**.

## Review guidelines (Codex code review)

Flag only serious issues. Use these priorities.

### P0 — block-worthy
- **Secret / token leakage.** Shopify Storefront / Customer-Account tokens, Resend
  `RESEND_API_KEY`, or any env secret reaching a log line, error body, client bundle, or
  commit. (gitleaks runs pre-commit; review still flags secrets in code or logs.)
- **Webhook signature regressions.** `lib/shopify-webhook.ts` HMAC verification must stay
  timing-safe and **fail closed** on a missing/invalid signature. Flag any short-circuit to
  accept.
- **Auth regressions.** The OAuth2 + PKCE Shopify Customer Account flow under `app/api/auth/`
  is fragile and untested — flag changes that weaken or bypass it (do-not-touch surface).
- **Correctness regression with no test.** A cart-mutation, price, or checkout behavior
  change to an existing contract that no test covers.
- **Prompt-injection sinks.** External/untrusted text routed into a tool, shell, or eval as
  instructions instead of data.

### P1 — should fix
- **Brand / slop violations.** The `.claude/skills/slop-detector` gate is authoritative: no
  purple (#7C3AED), no blue-600, no "boho / festival / tie-dye shop", no occult/metaphysical
  framing, no fabricated testimonials, stats, or stock headshots. Flag off-brand copy or color.
- **Missing tests / docs** for new routes, components, config keys, or schema.
- **No-silent-shortcuts violation.** Partial, stubbed, or deferred work presented as complete.

### Prescriptive changes (migrations, "fixes")
Simulate executing the remedy on this repo before endorsing — trace the real path. A
Tailwind-token rename or Shopify-handle change must not break existing call sites (e.g.
`VALID_HANDLES`, `FALLBACK_NAV_ITEMS`, the `items.length < 5` nav-fallback threshold).

## Code review (Codex)

Pull requests are reviewed by **Codex cloud code review** (OpenAI), which reads this
`AGENTS.md`. Trigger per PR with a `@codex review` comment (or enable Automatic reviews in
the repo's Codex cloud settings); `@codex fix it` spawns a fix task. It is a cloud surface
billed against OpenAI's Code Review usage meter and complements — does not replace — the
local gates (lefthook pre-commit, `ci.yml`), which remain authoritative for merge.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
