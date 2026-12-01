# Design: Waypoint

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal
- Shape of the first page (`/`): Workbench
- Theme: Coral (deal 1/3, seed personal-productivity-saas-todos-f684)
- Axes: light/grotesk-sans/warm · posture: restrained
- Redesign: full · scope: site (4 marketing pages) + app (6 app screens)

## Hero postures (marketing pages only; app screens recompose in-shell, no hero)
- `/` — Stage: the day's ledger (todos, the next reminder, an open section) built live on the desk, 60% of the screen beside the head
- `/pricing` — Banner: the plan and its price lead above the fold, the fit lives beside it
- `/login`, `/signup` — Corridor: one centred column, no product visual, the form is the whole screen

## Chrome
- Nav (marketing): a floating cotton-card pill, sticky, wordmark left, links and the signup chip right
- Nav (app): the project's own sidebar (4 destinations earns it), restyled only — Coral surfaces, radius and type, never its structure
- Footer (marketing): a mast — the wordmark large, one closing line beneath

## Signature
The day's ledger: todos, the next reminder and an open custom section (a trade log / price watch / reading list), shown as real captured screens of the running app (via Chrome DevTools, framed in `data-slot`s per `imagery.md` § 4), never a built mock — the product runs and is reachable.

## Tokens
`app/tokens.css` is the source of truth (written by `theme.mjs scaffold coral --redesign full`). The roles:
```css
:root {
  --color-paper: oklch(97% 0.006 55); --color-paper-2: oklch(94.5% 0.007 55); --color-paper-3: oklch(91.5% 0.009 55);
  --color-ink: oklch(21% 0.012 38); --color-muted: oklch(47% 0.013 45); --color-rule: oklch(87% 0.009 55);
  --color-accent: oklch(74% 0.125 30); --color-accent-ink: oklch(21% 0.012 38); --color-focus: oklch(54% 0.17 30);
  --color-cotton: oklch(98.8% 0.0045 80); --color-desk: oklch(94.3% 0.008 64); --color-print: oklch(23% 0.012 38);
  --color-board: oklch(22% 0.011 40); --color-board-type: oklch(96.5% 0.006 70); --color-paid: oklch(55.5% 0.15 33);
  --font-display: "General Sans", ui-sans-serif, system-ui, sans-serif; --font-body: var(--font-display);
  --font-outlier: "Geist Mono", ui-monospace, monospace;
  --radius-card: 8px; --radius-input: 6px; --radius-pill: 999px; --radius-stock: 8px;
}
```
Fonts load via `<link>` in `app/[locale]/layout.tsx` (General Sans from Fontshare, Geist Mono from Google Fonts) — neither ships through `next/font/google` in this install.

## Controls
- Primary / accent: ink board (`.btn--ink` recipe) · 8px radius · 48px tall · pressed label
- Outline: cotton letterpress card (`.btn--card` recipe) · same radius and height
- Ghost / destructive: typographic, no card — `text-muted`/`text-ink-2` with an underline on hover
- One filled-primary recipe on the page (ink board); never coral as a button fill — coral is the pressed "settled" ink, a link underline and the focus ring only

## Motion
- Character: calm, restrained; one reveal at most per page (the hero only); under reduced motion everything ends at once (`base.css`'s `prefers-reduced-motion` block)

## Kept across every page (redesign.md § What a redesign keeps)
Every link, form, field, handler, route, id and test hook; the EN/AR bilingual content and RTL layout; the `LtrDate`/`LtrDateRange` bidi-safe date rendering; the Finance section kind (`date`/`amount`/`flow` fields, day/month/year aggregation, income/outcome/net totals).

## Exports
`app/tokens.css` and `app/base.css` in this project. No portable export requested.
