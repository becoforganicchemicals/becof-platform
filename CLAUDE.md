# Becof web app — rules for contributors and AI assistants

## Layout width: every section matches the navbar and footer

The navbar and footer use Tailwind's `container` (see `tailwind.config.ts`: centred, `2rem`
side padding, max `1400px`). **Every page, section and component must use exactly that width**,
so its left and right edges line up with the logo and the "Shop Now" button in the navbar.

**Do**
- Wrap each section's content in `<div className="container">` — nothing more, nothing less.
- Put full-bleed backgrounds on the `<section>` and the `container` inside it:
  `<section className="py-16 bg-muted/30"><div className="container">…</div></section>`.
- Fill the width with columns rather than narrowing. Reading-heavy pages use a main column plus
  a sidebar — e.g. the Learn article (`lg:grid-cols-[minmax(0,1fr)_20rem]`) and the FAQ
  (category sidebar). Grids of cards span the full container.
- Add `min-w-0` to grid/flex columns that hold long content, or the page overflows sideways on
  phones.

**Don't**
- `container max-w-3xl` (or any `max-w-*` on a container).
- `max-w-* mx-auto` wrappers around sections, grids, card lists, forms, articles or calculators.
- A `container` inside another `container`, or `<section>`s nested inside another section's
  container (it double-indents the content and clips the backgrounds).
- Custom `px-*` / `max-w-*` page wrappers instead of `container`.

**The only allowed exceptions**
1. Line length of an intro paragraph or heading block under a centred section heading
   (`max-w-2xl` / `max-w-3xl` on the text element only — the section stays full width).
2. A single form control, such as the FAQ search box.
3. Small single-task cards, centred: sign-in, the M-Pesa payment step, order confirmation,
   application status lookup, password setup, and the empty-cart banner.

**How to check:** view the page at 1440 px wide. The outermost content edges of every section
should line up with the navbar's logo (left) and "Shop Now" button (right), and at 390 px wide
nothing should scroll sideways.

## Design system: one look across the whole site

Public pages, account, checkout, distributor, affiliate and admin all share one theme. Tokens
live in `src/index.css` and `tailwind.config.ts`. There is **no dark mode** — don't add `dark:`
classes or a `.dark` theme.

**Fonts** — they match the company's documents (the valuation memo):
- `font-heading` = **Caladea** (serif) — every `h1`–`h6` gets it automatically.
- `font-sans` = **Lato** — body text and all interface text (the default).
- `font-mono` only for order numbers, M-Pesa codes, referral links and similar codes.
- No other fonts, and never `style={{ fontFamily }}`. Lato has no 500/600 weights:
  `font-medium` renders as regular and `font-semibold` as bold.

**Colours** — use theme tokens only, never raw Tailwind palettes (`green-600`, `emerald-50`,
`red-500`, `amber-…`, `gray-…`) or hex values:
- Brand: `primary` (deep green), `secondary` (leaf green), `earth` (the memo's brown).
- Neutrals: `foreground`, `muted-foreground`, `muted`, `border`, `card`, `background`.
- States: `success`, `warning`, `info`, `destructive`. Tinted chips use
  `bg-success/10 text-success border-success/20` (same pattern for the others), or `<StatusBadge>`.
- Exception: third-party brand colours (WhatsApp, Facebook, Instagram, LinkedIn) on their own buttons.
- Don't fade text below `text-muted-foreground` (no `/40`, `/50` on text) — it fails contrast.
- On dark green backgrounds (hero, `bg-primary` bands, green gradients) never use `secondary`:
  it is almost the same green. Highlighted words use `text-secondary-light`, and the main
  button uses `<Button variant="onDark">` (white with green text).

**Shape and depth**
- Corners: `rounded-md` buttons and form fields · `rounded-2xl` cards, panels, dialogs ·
  `rounded-full` pills, badges, avatars · `rounded-3xl` only for large feature imagery.
- Shadows: `shadow-sm` at rest, `shadow-lg` on hover or for floating layers. No others.
- Cards: use `<Card>` (or `bg-card border border-border rounded-2xl shadow-sm`).

**Spacing** — one scale everywhere, so gaps look the same on every page:
- Every `<section>`: `py-12 md:py-16` (48 px phone, 64 px desktop). `<PageHeader>` uses the same.
  The full-screen home hero is the only exception.
- Two sections in a row on the same background: the second uses `pb-12 md:pb-16` (no top
  padding), or the paddings stack into a 128 px hole. Only a visible change of background
  (`bg-card`, `bg-primary/5`, `bg-primary`) or a border justifies full padding on both.
  `bg-muted/30` is too faint to separate sections — don't use it as a section band.
- Section heading block (eyebrow, title, intro) to its content: `mb-10`.
- A second heading block inside the same section: `mt-16`.
- Grids and stacks of cards: `gap-6` (`space-y-6` / `mt-6` between stacked grids or cards).
- Two-column page layouts (content plus sidebar, form plus panel, image plus text): `gap-10`.
- A button or link row under a grid: `mt-10`.
- Admin pages: root `space-y-6`.
- Never `py-20`/`py-24` on sections or `mt-20`+ / `mb-12`+ between blocks; those gaps are too big.

**Headings and page headers**
- Public pages open with `<PageHeader>` (eyebrow, serif title, intro, soft band) — one style.
- Eyebrow labels: the `.eyebrow` class (small spaced capitals in `earth` brown).
- Admin pages: one `h1` per page, `text-2xl font-bold`.

**Accessibility**
- Every icon-only button needs an `aria-label`.
- Every image needs `alt` (empty `alt=""` only if purely decorative).

## Products, pack sizes and units

- Each product is sold in its own unit — `products.unit` is `L`, `kg` or `g`. Pack sizes
  (`product_variants.size_liters`) and stock (`products.stock_quantity`) are amounts **in that
  unit**; the `size_liters` / `pack_size_liters` column names predate kg and g packs.
- Never hard-code litres. Format sizes with `formatSize` / `formatAmount` from `src/lib/packs.ts`.
- `products.price` is the smallest pack on sale's price; the admin keeps it in step.
- Doses per acre live in `src/lib/cropProgrammes.ts` (per crop step, plus `PRODUCT_USAGE` for
  other crops). Prices quoted in `src/lib/faq.ts` must be updated when pack prices change.
