# Design: Waypoint

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal
- Shape of the first page (`/`): Workbench
- Theme: warm neutral with olive accent
- Axes: light/grotesk-sans/warm · posture: restrained
- Redesign: full · scope: site (4 marketing pages) + app (8 app routes)

## Hero postures (marketing pages only; app screens recompose in-shell, no hero)
- `/` — Stage: the day's ledger (todos, the next reminder, an open section) built live on the desk, 60% of the screen beside the head
- `/pricing` — Banner: the plan and its price lead above the fold, the fit lives beside it
- `/login`, `/signup` — Corridor: one centred column, no product visual, the form is the whole screen

## Chrome
- Nav (marketing): a floating cotton-card pill, sticky, wordmark left, links and the signup chip right
- Nav (app): the project's own sidebar (4 destinations earns it), restyled with the shared neutral surfaces and olive accent
- Footer (marketing): a mast — the wordmark large, one closing line beneath

## Signature
The day's ledger: todos, the next reminder and an open custom section (a trade log / price watch / reading list), shown as real captured screens of the running app (via Chrome DevTools, framed in `data-slot`s per `imagery.md` § 4), never a built mock — the product runs and is reachable.

## Tokens
`app/tokens.css` is the source of truth. The roles:
```css
:root {
  --color-paper: #F7F6F2; --color-paper-2: #F0EFEA; --color-paper-3: #E8E6DF;
  --color-ink: #242522; --color-muted: #686B63; --color-rule: #E8E6DF;
  --color-control-border: #8F9088;
  --color-accent: #78836A; --color-accent-ink: #FFFFFF; --color-focus: #536349;
  --color-cotton: #FFFFFF; --color-print: #242522;
  --color-board: #30332C; --color-board-type: #FFFFFF;
  --font-display: "General Sans", ui-sans-serif, system-ui, sans-serif; --font-body: var(--font-display);
  --font-outlier: "Geist Mono", ui-monospace, monospace;
  --radius-card: 8px; --radius-input: 6px; --radius-pill: 999px;
  --shadow-subtle: 0 1px 2px rgb(36 37 34 / 5%); --shadow-raised: 0 4px 12px rgb(36 37 34 / 8%);
}
```
Fonts load via `<link>` in `app/[locale]/layout.tsx` (General Sans from Fontshare, Geist Mono from Google Fonts) — neither ships through `next/font/google` in this install.

## Controls
- Primary: ink surface · accent: dark sage surface for readable white text · 8px radius · 44px tall
- Outline: white surface with a subtle neutral border · same radius and height
- Ghost: typographic, no card · destructive actions use semantic error styling
- Ink is reserved for primary navigation/actions; sage marks the main contextual action, selected, success, and focus states
- Semantic status tones use reusable success, warning, error, and information tokens

## Motion
- Character: calm and restrained; route reveals and interactive transitions respect reduced-motion preferences (`base.css`)

## Kept across every page (redesign.md § What a redesign keeps)
Every link, form, field, handler, route, id and test hook; the EN/AR bilingual content and RTL layout; the `LtrDate`/`LtrDateRange` bidi-safe date rendering; the Finance section kind (`date`/`amount`/`flow` fields, day/month/year aggregation, income/outcome/net totals).

## Exports
`app/tokens.css` and `app/base.css` in this project. No portable export requested.
