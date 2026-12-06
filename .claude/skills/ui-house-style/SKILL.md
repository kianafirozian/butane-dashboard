---
name: ui-house-style
description: Use when writing or restyling any screen, component or CSS in apps/web, so the UI stays plain, dense and hand-made in Persian RTL with dark and light themes. Includes the review checklist.
---

# UI house style

The app should look like a working ledger tool a person built for their own shop: flat surfaces, dense tables, short Persian labels. Tokens and classes live in `apps/web/app/globals.css`. Reuse them before adding new ones.

## Components (shadcn + Tailwind v4)

- Buttons: always `<Button>` from `@/components/ui/button` (Apollo-style sizes). Never a raw `<button>` with hand-written classes.
  - Variants: `default` (filled orange, one main action per area), `outline`, `secondary`, `ghost`, `destructive`, `link`.
  - Sizes by role: `default` 48px for page-level actions and main form submits; `md` 40px inside cards, filter bars, accordions; `sm` 36px inside table/list rows; `icon` 40px square. Buttons side by side share one size.
  - Links: `<Button asChild><Link href=...>…</Link></Button>`. Full width: `className="w-full"`. Busy: `loading`.
- Dialogs: `@/components/ui/dialog` and `@/components/ui/alert-dialog`. Destructive confirmations go through `components/ConfirmSubmit.tsx` (always pass `size` to match neighbours).
- React 19: `components/ui` still uses `forwardRef`. `<Button>` must forward its ref to Radix (`asChild` depends on it). `useRef` takes an initial value (`useRef<HTMLElement>(null)`).
- New shadcn components: `npx shadcn@latest add <name>` from `apps/web` (config in `components.json`). Check the diff: the CLI may try to add its own CSS variables to `globals.css`; the color names are already mapped onto our tokens there, so drop those additions.
- Tailwind runs without preflight. `app/base.css` (older layout classes such as `.card`, `.kpis`, `.filters`) sits in a lower layer, so utilities win. New UI: Tailwind utilities with the mapped color names (`bg-primary`, `text-muted-foreground`, `border-border`).

## Rules

- No gradients, glows or drop shadows on cards. Flat tokens only.
- No colored accent borders on cards. Summary numbers go in one `.kpis` strip of `.kpi` cells (`.lbl`, `.val`, optional `.note`). Four cells at most.
- Customer actions (`مشتری جدید`, `ثبت مشتری`) use `<Button variant="outline">` with lucide `UserPlus` before the text, so they read as buttons without competing with the filled orange sale action.
- No emoji, no `+ ` or `→` prefixes in labels. Buttons are short verbs or nouns: `ثبت`, `ذخیره`, `مشتری جدید`, `انصراف`.
- No filler captions. A `.note` or `.small` line must add a fact (a count, a date, a unit), never restate the label.
- No explanatory paragraphs or footnotes on working screens. `.hint` is only for a real warning, such as low stock.
- No em dash `—` in Persian copy. Use `، `, parentheses, or a line break. Empty cells stay empty.
- Radius comes from `--radius` (cards) or `--radius-sm` (buttons, inputs). Badges are small rectangles, not pills.
- Status uses `.badge` with `ok`, `warn`, `bad` or `mut`. A whole-record status uses `.status-line`.
- Filters over a list use `<nav className="filters">` with `<a className="on">`, not a row of buttons.
- Money columns: `th.num` / `td.num` and `<Amount rial={...} />`. The unit (`ریال`) goes in muted `.small` text, never inside the number.
- Phone numbers, amounts and dates typed by the user: `className="input ltr"`. Phone numbers shown in a table: `<span dir="ltr">`.
- Key/value details use `<dl className="facts">`. Debit/credit summaries use `.ledger` rows.
- Prefer one `.card.table-wrap` with a table over a grid of cards.
- Every color is a token on `:root` with an `html.light` value. No hex in components. The printed `.factor` invoice is the only fixed-color block.
- Inline `style={{}}` is only for one-off spacing or computed values (bar heights, legend colors). Anything reused becomes a class.

## Review checklist

- [ ] Dark (default) and light (`html.light`) themes both read well; toggle from the header.
- [ ] At 720px and below the layout stacks and tables scroll inside `.table-wrap`. Check at 390px too.
- [ ] No gradients, emoji, `+ ` prefixes, em dashes, filler captions or help paragraphs.
- [ ] No hex colors, hardcoded radii or repeated inline styles in components.
- [ ] Money in `td.num` with `<Amount>`; user-typed numbers in `.input.ltr`.
- [ ] Empty states are one short sentence in `td.empty` or `.small`.
