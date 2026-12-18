# Opportunity Vault V2 — Design System Specification

**Status:** Approved Baseline (Light Theme Primary, Dark-Theme Token Architecture Ready)  
**Target Stack:** React 18, TypeScript, Tailwind CSS 3.4, CSS Custom Properties (`--ov-*`)

---

## 1. Design Direction

Opportunity Vault V2 follows a **professional, minimalist SaaS** aesthetic optimized for long-form scholarship, fellowship, PhD, and research-funding evaluation:

- **Use color sparingly** for primary actions, active navigation, and meaningful status indicators.
- **Plain-text statuses** over colorful pill clutter: avoid decorative illustrations, heavy gradients, multi-color cards, unnecessary badges/pills, and filled status icons everywhere.
- **Generous whitespace & crisp 1px dividers** (`#E2E8F0`) to separate analytical tables, criterion comparisons, and action panels.

---

## 2. Color Tokens

All semantic surfaces and ink values are defined as CSS variables in `client/src/index.css` under `:root` (and prepared for future `[data-theme="dark"]` overrides) and mapped in `client/tailwind.config.js`:

| Token | Hex | CSS Variable | Usage |
|---|---|---|---|
| **Navy** | `#102A43` | `--ov-navy` | Page titles, section headings, primary structural emphasis |
| **Primary Blue** | `#1769E0` | `--ov-primary` | Primary CTA buttons, links, active nav indicator, focus rings |
| **Primary Blue Hover** | `#1254B5` | `--ov-primary-hover` | Hover state for primary buttons |
| **Teal Accent** | `#0D9488` | `--ov-teal` | Restrained positive/verified emphasis & subtle accents |
| **Surface (White)** | `#FFFFFF` | `--ov-surface` | Cards, tables, sidebar, topbar, modals, inputs |
| **Light Neutral** | `#F8FAFC` | `--ov-bg` | Application canvas background, subtle table headers, hover fills |
| **Main Text** | `#172033` | `--ov-text` | Primary body copy, table cells, form values |
| **Secondary Text** | `#64748B` | `--ov-text-muted` | Captions, metadata, helper text, secondary labels |
| **Divider / Border** | `#E2E8F0` | `--ov-border` | Card borders, table row hairlines, sidebar/topbar dividers |

Semantic feedback inks (used sparingly as text or 1px hairline accents):
- **Success / Verified:** `#0F766E` / `#0D9488`
- **Warning / Conditional:** `#B45309`
- **Danger / Disqualified / Expired:** `#B91C1C`

---

## 3. Typography Scale

Primary font: `Inter` (`system-ui, -apple-system, sans-serif`); numeric/code font: `JetBrains Mono` (`tabular-nums` for metrics, countdowns, dates, and scores).

| Role | Size / Line-Height | Weight | Tracking |
|---|---|---|---|
| Page Title (`h1`) | `1.5rem / 2rem` (`24px`) | `700` | `-0.02em` |
| Section Heading (`h2`) | `1.125rem / 1.5rem` (`18px`) | `600` | `-0.01em` |
| Card / Group Title (`h3`) | `0.9375rem / 1.375rem` (`15px`) | `600` | `0` |
| Body | `0.875rem / 1.5` (`14px`) | `400` | `0` |
| Caption / Meta | `0.75rem / 1rem` (`12px`) | `400–500` | `0` |
| Overline / Table Header | `0.6875rem / 1rem` (`11px`) | `600` | `0.06em`, uppercase |

---

## 4. Spacing, Layout & Responsive Breakpoints

- **Spacing Scale:** `4px` base unit (`4, 8, 12, 16, 20, 24, 32, 48`). Card padding: `16px–24px` (`p-4` / `p-6`); section gap: `24px` (`space-y-6`).
- **Desktop (`>= 768px`):**
  - Collapsible left sidebar (`240px` expanded / `68px` collapsed) with keyboard-accessible toggle.
  - Sticky `TopBar` (`56px`) with search shortcut, quick analyze CTA, and account menu.
  - Main fluid container (`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6`).
- **Mobile (`< 768px`):**
  - Slide-over accessible navigation drawer + compact bottom navigation bar (`min-h-[44px]` touch targets) for top destinations (`Dashboard`, `AI Analyzer`, `Applications`, `Tasks`, `More`).
  - Zero horizontal overflow (`overflow-x-hidden` on shell, responsive card lists replacing wide desktop tables below `md`).

---

## 5. Navigation Architecture (10 Destinations)

1. **Dashboard** (`/dashboard`)
2. **AI Analyzer** (`/analyze`, preserving `/add` & `/add/manual`)
3. **Opportunities** (`/opportunities`)
4. **My Applications** (`/applications`)
5. **Tasks** (`/tasks`)
6. **Calendar** (`/calendar`)
7. **Academic Profile** (`/profile`)
8. **Documents** (`/documents`)
9. **Notifications** (`/notifications`)
10. **Settings** (`/settings`)

---

## 6. Shared UI Primitives & Accessibility Rules

- **Buttons (`Button.tsx`):** `primary`, `secondary`, `ghost`, `danger`, `outline` in `sm`, `md`, `lg`; minimum `40px–44px` touch-friendly heights where primary/mobile; `focus-visible:ring-2 focus-visible:ring-primary`.
- **Form Controls (`Input.tsx`, `Select.tsx`, `FileUpload.tsx`):** Associated `<label htmlFor>`, `aria-invalid`, `aria-describedby` for errors/helpers, clear keyboard drag/drop file trigger.
- **Tables & Pagination (`DataTable.tsx`, `Pagination.tsx`):** Thin `#E2E8F0` horizontal dividers, sticky header clarity, `scope="col"`, keyboard-accessible sort buttons, mobile compact list support.
- **Dialogs (`ConfirmDialog.tsx`, `Modal.tsx`):** `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `Escape` key dismissal.
- **State Views (`StateFeedback.tsx`):** Standardized `LoadingState` (accessible skeleton), `EmptyState` (actionable next step), and `ErrorState` (message + Retry button) for every data view.
- **Keyboard & Focus:** Skip-to-content link (`#main-content`), `:focus-visible` `2px` `#1769E0` outline, `aria-current="page"` on active nav items.
