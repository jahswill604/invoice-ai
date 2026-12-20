# Invoice AI - Handoff

Last updated: 2026-12-20. Latest feature: **Visual invoice designer with Finish and Save Template**.
Repo: `jahswill604/invoice-ai` (branch `main`). Keep this file in `docs/HANDOFF.md` and add a new entry under "Feature log" after every feature.

## 1. The idea
An AI-powered invoice builder SaaS for business owners (first users: small shops in Nigeria).
1. User signs up and enters business name, phone and address.
2. User must upload one previous invoice (JPG, PNG or PDF). No skip.
3. AI reads only the DESIGN (layout, table, labels, colours) and builds a blank, editable template. Old customers, products, prices and dates are never copied.
4. User edits the template in a visual designer and saves it as the default.
5. Every later invoice: user uploads an invoice, AI extracts only the transaction data, it is placed into the saved template, user reviews, saves, and the invoice gets its own unique QR code that opens a public verification page. PDF download and print.
Full spec: the original project prompt (sections 1-18) and the two flow diagrams (Back-End / System Flow and Front-End / UI Flow) Clyde uploaded.

## 2. How to work (same way as Claude)
- Owner is Clyde, phone-only (iPhone). He cannot browse GitHub in chat: after EVERY feature, attach this handoff as a downloadable file.
- Push every finished feature to GitHub immediately, one commit per feature, to the same repo.
- Update this handoff under every new feature.
- Always prefer best practice and say why in one line.
- Save token credit: read only the files you need, one file per call, never re-read what you wrote, push one commit per feature, keep chat replies short, no repeated explanations.
- Be honest about what was not run. Code has been written from chat without running it, so before trusting anything run: `npm install`, `npm run lint`, `npm test`, `npm run build`.

## 3. Look and feel
Premium SaaS: clean white background, subtle blue accents (blue-600), rounded cards, clear type, mobile first, useful empty states, clear success and error messages. Shared Tailwind class helpers are in `src/components/ui` (`ui.card`, `ui.primary`, `ui.notice`, `ui.error`). The invoice designer is the central feature. The Front-End flow diagram shows the "Template Studio": canvas on the left, a tool list on the right (Edit Text, Add Row, Remove Row, Add Column, Remove Column, Change Colors, Move Sections, Add Logo, Edit QR Area).

## 4. Architecture
Next.js (App Router) + React + TypeScript + Tailwind, Supabase (Postgres, Auth, Storage), Vitest. Next.js 16 style: `src/proxy.ts` refreshes the session.
- `src/lib/invoice/types.ts` - TemplateDoc (page, theme, elements: text, box, image, qr, table), InvoiceDraft, InvoiceData.
- `src/lib/invoice/validate.ts` - `normalizeTemplate` (makes ANY template safe), `splitTemplate` / `joinTemplate` (DB stores structure, styling, table separately).
- `src/lib/invoice/defaults.ts` - page sizes, field tokens such as `{{customer.name}}`, `defaultTemplate()`.
- `src/lib/invoice/invoice-data.ts` - `normalizeDraft`, `fillTokens`, `tokenValues`.
- `src/lib/invoice/calc.ts` (calculation engine), `layout.ts` (layout engine), `pdf.ts`, `qr.ts`.
- `src/lib/invoice/editor.ts` - pure designer helpers (snap, hit test, add/remove/patch elements, resize). Tested in `editor.test.ts`.
- `src/app/designer/` - `page.tsx` (server: runs AI analysis), `designer.tsx` (client editor), `actions.ts` (server action that saves the template).
- `src/app/*` - sign-in, forgot/reset password, onboarding, upload, designer, dashboard. `supabase/` has the schema and row level security. `docs/SETUP.md` has setup.
- Private storage bucket `invoice-uploads`; first-invoice samples live at `<user_id>/samples/<uuid>.<ext>`.

## 5. Feature log
1. Project setup (Next.js, TypeScript, Tailwind, Vitest).
2. Database schema, row level security, Supabase clients, session proxy, upload validation.
3. Sign-in, password reset, onboarding, mandatory invoice upload, dashboard.
4. Template model, calculation engine, layout engine, QR and PDF renderer.
5. AI layout analysis (`src/lib/ai/*`): sample invoice -> blank TemplateDoc, safe fallback, cached result. Needs `ANTHROPIC_API_KEY`.
6. **Visual invoice designer (this feature)** - see section 6.

## 6. Just made (feature 6)
- `designer.tsx` (client): page drawn as SVG from `layoutInvoice(doc, null, {designMode: true})`, so the canvas matches the PDF. Tap selects, drag moves (snaps to 0.5 mm), blue corner dot resizes. Undo/redo history (a snapshot per drag or per focus on an input). Preview toggle.
- Text: edit text, insert `{{field}}`, font, size, bold, align, colour. Boxes/lines: fill, border, thickness, height. Logo: upload (shrunk to a small PNG/JPEG data URL within `MAX_IMAGE_CHARS`). QR: add/move/resize. Page: size, orientation, margin, main colour, background. Where an element sits: first page / follows table / last page.
- Table: add, remove, rename, reorder, resize columns; column "fills with" (row number, description, quantity, rate, amount, custom); alignment; blank rows, row/heading height, padding, text sizes, borders, striped rows, heading colours, lines between columns. One table only, it cannot be deleted or duplicated.
- `actions.ts`: `saveTemplateAction` re-validates with `normalizeTemplate`, splits with `splitTemplate`, creates the default template (or updates the existing default in place), stores `source_file_path`, redirects to `/dashboard`.
- Migration `20261220000003_allow_analysis_cache.sql`: the `invoice-uploads` bucket did not allow JSON, so the AI result cache from feature 5 could never be written. Run this migration.
- Not run or tested in a browser. Limitations: no merge/split cells or per-cell borders yet, fonts limited to Helvetica/Times/Courier (PDF built-ins), canvas has `touch-action: none` (scroll the page from outside the canvas), no download/print inside the designer yet.

## 7. Next steps (in order)
1. Re-edit a saved template: `/designer` currently requires `?sample=`. Add an edit mode that loads the default template (use `joinTemplate`), and an "Edit Template" button on the dashboard. Updating the template must never change already issued invoices (they keep `template_snapshot_json`).
2. Transaction extraction: reuse `src/lib/ai/anthropic.ts`, new prompt, output through `normalizeDraft`, never invent values, flag unsure fields in `flags`, keep source totals in `sourceTotals`, map into the saved template, add rows if needed.
3. Create-invoice flow: upload or manual entry, preview with the saved template, edit, calculations (`calc.ts`), "Finish and Save Invoice".
4. On save: unique invoice ID plus unpredictable `qr_token` (database default exists), QR via `qr.ts`, no private data in the URL.
5. Public `/verify/[token]` page using the `verify_invoice` database function.
6. PDF download and print, invoice history (search, filter, delete with confirmation), business settings.
7. Designer extras: merge/split cells, per-cell borders, pinch zoom.
8. End-to-end test of the 17-step scenario in the spec, deployment docs, polish.

## 8. Environment variables
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `ANTHROPIC_API_KEY`, optional `ANTHROPIC_MODEL`. Never commit real values.
