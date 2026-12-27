---
version: alpha
name: Wildenflower
description: Handmade tie-dye, leather, jewelry, crystals and artwork from Northern Kentucky. Warm paper, mulberry, ochre, and ink-and-watercolor botanicals.
colors:
  primary: "#7A2E5C"
  primary-hover: "#5E2247"
  on-primary: "#FCFAF6"
  terracotta: "#9A3D72"
  parchment: "#F4EFE7"
  parchment-deep: "#EAE2D6"
  cream: "#FCFAF6"
  forest: "#3B1D33"
  forest-mid: "#4A2541"
  forest-deep: "#2A1424"
  woods-bg: "#341A2D"
  woods-ink: "#F1E8E4"
  gold: "#C08A2C"
  gold-ink: "#7A5512"
  sage: "#7D8450"
  sage-ink: "#4F5A26"
  dusty-rose: "#D08B7A"
  rose-ink: "#A8513B"
  ink-brown: "#4E3A47"
  earth: "#2A2027"
  text-secondary: "#57534E"
  border: "#E7DDD1"
  surface-muted: "#F7F1E1"
  success: "#4D6B43"
  warning: "#7A2E5C"
  error: "#DC2626"
  info: "#3B1D33"
typography:
  h1:
    fontFamily: IM Fell English
    fontSize: 41.6px
    fontWeight: 400
    lineHeight: 1.25
  h1-phone:
    fontFamily: IM Fell English
    fontSize: 30px
    fontWeight: 400
    lineHeight: 1.25
  h2:
    fontFamily: IM Fell English
    fontSize: 36px
    fontWeight: 400
  h2-phone:
    fontFamily: IM Fell English
    fontSize: 30px
    fontWeight: 400
  card-title:
    fontFamily: IM Fell English
    fontSize: 24px
    fontWeight: 400
  body:
    fontFamily: Literata
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: Literata
    fontSize: 14px
    fontWeight: 400
  button:
    fontFamily: Literata
    fontSize: 16px
    fontWeight: 600
  catalog-label:
    fontFamily: Literata
    fontSize: 12px
    fontWeight: 500
    letterSpacing: 0.18em
rounded:
  picture: 4px
  control: 8px
  panel: 12px
  full: 9999px
spacing:
  gutter-phone: 16px
  gutter-tablet: 24px
  gutter-desktop: 32px
  section-phone: 64px
  section-desktop: 96px
  section-compact-phone: 48px
  section-compact-desktop: 64px
  page-max: 1280px
  reading-max: 768px
motion:
  fast:
    duration: 150ms
    timingFunction: ease
  normal:
    duration: 250ms
    timingFunction: ease
  slow:
    duration: 350ms
    timingFunction: ease
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: 12px 24px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.cream}"
    rounded: "{rounded.control}"
  plate-card:
    backgroundColor: "{colors.parchment-deep}"
    rounded: "{rounded.picture}"
  product-photo:
    backgroundColor: "{colors.parchment-deep}"
    rounded: "{rounded.picture}"
  header:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.parchment}"
    height: 64px
---

# Wildenflower design spec

Read this before any visual work. Colors and type come from `app/globals.css` and the
components. James settled the rules here on 2026-12-16.

## Overview

Warm, handmade and quiet. The site looks like a naturalist's illustrated page: warm
paper, plum-brown ink, mulberry and ochre accents, and ink-and-watercolor ferns, mushrooms and
wildflowers. The page stays calm so the products carry the color.

"Field journal" is a visual style only. It never appears in wording.

## Colors

Palette: **Mulberry & Ochre**, chosen by James on 2026-12-26 to replace the cream, forest-green
and terracotta set, which read as a generic AI default. Research, options and reviews:
`SecondBrain/AI/wildenflower-color-schemes-2026-12-26/REPORT.md`. Token names (parchment,
forest, terracotta, gold, sage) are kept from the old palette so classes did not change; their
values are the new colors. Purple stays dark, muted and flat: never bright blue-violet, never
a gradient.

- **Parchment** is the page background, with the faint paper grain from
  `public/assets/images/ui/paper-grain.png`. **Parchment deep** is for recessed areas and
  behind pictures. **Cream** is for light panels and text on the dark plum.
- **Primary** is the button mulberry (#7A2E5C, white text 8.9:1). The lighter **terracotta**
  token now holds a lighter mulberry (#9A3D72): 5.6:1 on parchment and 6.4:1 with white text,
  so it passes for normal text too. Links use **primary-hover** (10.2:1 on parchment).
- **Forest** (now dark plum #3B1D33) is the header, footer, dark bands and main headings.
- **Gold** is for thin rules and borders. For gold text on light backgrounds use
  **gold-ink**. Likewise use **sage-ink** and **rose-ink** for text, not sage or dusty rose.
- **Text** is **earth** for main text, **ink-brown** for warm headings and captions, and
  **text-secondary** for quieter text (6.7:1 on parchment).
- **Grays:** use only the warm set: earth, text-secondary, border and
  surface-muted. In Tailwind, `neutral-*` renders warm on this site; `gray-*`, `zinc-*` and
  `slate-*` are cool and must not be used. `neutral-500` and lighter are not for text on
  parchment (4.1:1 or less).

Two registers, one per surface:

- **Open Field** (parchment): the hero, browsing, product pages, cart.
- **Deep Woods** (dark plum, never black): header, footer and dark feature bands.

## Typography

- **IM Fell English** for headings, the wordmark and card titles. It has one weight, so
  headings are never bold: no `font-bold` or `font-semibold` on them. Use size and color for
  emphasis. `globals.css` already blocks the browser's fake bold.
- **Literata** for everything else. It has real bold: 600 for buttons, prices and key words.
- **Page titles:** 30px on phones, 36px from 768px, 42px from 1024px
  (`text-3xl md:text-4xl lg:text-[2.6rem]`). Login, account and other utility pages stay at
  30px. Product titles stop at 36px because they share the row with photos.
- **Section headings:** 30px on phones, 36px from 640px (`text-3xl sm:text-4xl`).
- **Small headings and card titles:** 24px (`text-2xl`).
- Body text is 16px or larger. 14px is for captions.
- **Catalog label** (small capitals with a thin gold rule) is an existing style for short
  labels such as footer column titles. Its wording must still be plain.

## Layout

- **Page width:** 1280px maximum, matching the header. Use
  `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`, not `container`, which grows to 1536px on large
  monitors and stops lining up with the header.
- **Reading width:** 768px (`max-w-3xl`) for FAQ, policies and blog posts.
- **Section spacing:** 64px above and below on phones, 96px on desktop
  (`py-16 lg:py-24`). Compact sections use 48px and 64px (`py-12 lg:py-16`). The dark page
  banners on FAQ, About, Contact and similar pages use 96px and 128px. The home page category
  section keeps less space below it because the wildflower divider follows.
- **Breakpoints:** Tailwind defaults.
- **Category cards:** two across on phones, three from 640px, five from 1024px. An odd card
  is centered.

## Elevation & Depth

Flat by default. Depth comes from paper tones and thin borders. Shadows are for things that
float above the page: pop-ups, the cart drawer and menus. Plates and product photos have none.

## Shapes

| Size | Use | Tailwind |
|---|---|---|
| 4px | Pictures: plates and product photos | `rounded-sm` |
| 8px | Buttons, form fields, small boxes | `rounded-lg` |
| 12px | Pop-ups and large panels | `rounded-xl` |
| Full | Badges, icon buttons, avatars | `rounded-full` |

## Motion

Short and quiet, using the three timings above. Pictures may grow by 3% on hover. All motion
stops when the visitor asks for reduced motion.

## Voice & Content Strategy

Plain and factual. The copy rule at the top of `AGENTS.md` is the source of truth, including
its list of banned words. Don't invent facts; ask James.

## Components

- **Header:** forest, 64px tall, thin gold line below, cream mushroom mark and wordmark.
  Links are parchment and turn gold on hover (4.9:1).
- **Hero:** picture first, on parchment with no visible edge. Text never covers the art.
  Phones stack art above text; desktop puts text left and art right.
- **Buttons:** primary is mulberry with cream text. The hero's second button is a forest
  outline. Use `components/ui/button-variants.ts` where possible.
- **Plate cards:** the whole plate at 768:1376, thin gold border at half strength, then a
  plain title and one plain line below. Never crop the twig border or put text on the art.
- **Product cards:** real photo at 4:5, sitting directly on the page with no box around it.
- **Favorite icon:** a heart outline that fills with the terracotta token (lighter mulberry) when saved. Nothing else changes:
  no box, border or ring on tap or hover. Keyboard focus keeps the round focus ring. Tap area
  is 44px. Covered by `e2e/wishlist.spec.ts`.
- **Sale badge:** cream text on primary (8.5:1), fully round, top left of the photo so it clears the wishlist heart.
- **Emails:** parchment background and panels, cream card, earth and text-secondary text, warm borders.
  Links use primary-hover; buttons use primary.
- **Filters:** grouped with plain names, size first on clothing and Shop all. Never show raw
  `group:value` tags.
- **Empty categories:** say nothing is listed yet and link to stocked categories. No search,
  filters or sad face.
- **Placeholders:** text-secondary, never a faded tint.
- **Dividers:** one botanical strip where two parchment sections meet. Never cropped.
- **Focus ring:** 3px in primary, 2px offset.

## Imagery and illustration

**Illustrations are decoration:** hero, category cards, dividers, page headers, empty states.
**Real photos are required for pieces for sale:** product pages, product grids, quick view and
cart. Never generate a picture of a piece for sale.

AI-made plates are approved for the category cards (James, 2026-12-16). This replaces
decision 4 of the Dec 14 brief, "No AI art on the cards."

### The look

- Fine brown ink outlines with soft watercolor fills.
- Aged cream paper, slightly darker at the edges.
- Ferns, fiddleheads, lavender, small wildflowers, mushrooms and moss around one clear subject.
- Muted natural color: moss green, terracotta, plum, ochre, soft lavender.

### Plate frames

All plates belong to one family: a thin brown twig-and-vine border, 768:1376. Small variations
are fine: the top can be straight or arched, and the leaves can be fern, ivy or plain vine.

### Avoid

- Text inside images
- Ornate gold frames
- Photo-style flat lays used as plates
- Blurry digital effects

### Reference images

- Hero: `public/assets/images/headers/botanical-hero2-cutout.webp`
- Tie-Dye: `public/assets/images/categories/plate-tie-dye.webp`
- Leather: `public/assets/images/categories/plate-leather.webp`
- Jewelry: `public/assets/images/categories/plate-jewelry.webp`
- Crystals: `public/assets/images/categories/plate-crystals.webp`
- Artwork: `public/assets/images/categories/plate-artwork.webp`

## Do's and Don'ts

- Do keep the page calm and let products carry the color.
- Do check contrast with `npm run contrast:check`.
- Don't use purple or blue interface colors. Lavender and amethyst inside artwork are fine.
- Don't use Playfair Display.
- Don't let general design skills override this file.

## Known leftovers

- Many headings still carry a bold class in code. They display as regular weight.
- Success, warning and error messages use Tailwind's green, yellow and red.

## To decide

Nothing open. If a value is missing from this file, ask James and add the answer here.
