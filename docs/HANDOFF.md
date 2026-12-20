# Invoice AI - Handoff

Last updated: 2026-12-20. Latest feature: **Transaction extraction for later uploads**.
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
- `src/lib/invoice/calc.ts` (calculation engine: `finalizeDraft`, `ensureTotals`, `findDiscrepancies`), `layout.ts` (layout engine), `pdf.ts`, `qr.ts`.
- `src/lib/invoice/editor.ts` - pure designer helpers (snap, hit test, add/remove/patch elements, resize). Tested in `editor.test.ts`.
- `src/lib/ai/*` - `anthropic.ts` (one call: file + instruction -> text), `design-extraction.ts` (first upload -> blank template), `sample-analysis.ts` (cache), `transaction-extraction.ts` (later uploads -> InvoiceDraft), `json.ts`.
- `src/app/designer/` - `page.tsx` (server: create mode runs AI analysis, `?edit=1` loads the saved default), `designer.tsx` (client editor), `actions.ts` (`saveTemplateAction`).
- `src/app/*` - sign-in, forgot/reset password, onboarding, upload, designer, dashboard. `supabase/` has the schema and row level security. `docs/SETUP.md` has setup.
- Private storage bucket `invoice-uploads`; first-invoice samples live at `<user_id>/samples/<uuid>.<ext>`.

## 5. Feature log
1. Project setup (Next.js, TypeScript, Tailwind, Vitest).
2. Database schema, row level security, Supabase clients, session proxy, upload validation.
3. Sign-in, password reset, onboarding, mandatory invoice upload, dashboard.
4. Template model, calculation engine, layout engine, QR and PDF renderer.
5. AI layout analysis of the first sample invoice. Needs `ANTHROPIC_API_KEY`.
6. Visual invoice designer with Finish and Save Template (details in earlier commits and `designer.tsx`).
7. Edit saved template: `/designer?edit=1` loads the default template via `joinTemplate`, no AI call; Edit Template button on the dashboard; saving updates in place and keeps the original source file. Issued invoices keep their own snapshot.
8. **Transaction extraction (this feature)** - see section 6.

## 6. Just made (feature 8)
`src/lib/ai/transaction-extraction.ts` + `transaction-extraction.test.ts` (pure logic, no UI yet).
- `extractTransaction(file, customColumns)` sends the upload to the model with a details-only prompt. Returns `{ ok: true, draft, issues }` or `{ ok: false, message }` (AI off, AI error, unreadable answer) so the UI can fall back to manual entry.
- `customColumnsOf(template)` lists the saved template's custom columns; the model fills those under `extra[columnId]`, unknown keys are dropped.
- `draftFromExtraction` builds an `InvoiceDraft` through `normalizeDraft`, sets `calc.auto = true`, stores the printed totals in `sourceTotals`, then runs `finalizeDraft`. `findDiscrepancies` reports any difference from the printed totals (nothing is silently changed).
- Never invent: blanks stay blank and are added to `flags` (`customer.name`, `invoiceDate`, `items.N.description`, `items.N.amount` when the file's line amount disagrees with qty x rate, plus the model's own `unsure` list). Known gap: `InvoiceDraft.invoiceDate` cannot be empty, so an unreadable date becomes today and is flagged `invoiceDate`; the preview must highlight it.
- Never touches the saved template. Not run: tests were written without being executed.

## 7. Next steps (in order)
1. Create-invoice flow: a "Create New Invoice" page with upload or manual entry (`emptyDraft`). Server action stores the upload at `<user_id>/transactions/<uuid>.<ext>` (check with `detectFileKind`), calls `extractTransaction(file, customColumnsOf(template))`, then opens the preview. Show `flags` as highlighted fields and `issues` as a review banner.
2. Preview with the saved template (`layoutInvoice` + `buildInvoiceData`), editable fields, add/remove items, auto/manual calc toggle, notes. Buttons: Back to Edit, Finish and Save Invoice. Nothing is saved before confirm.
3. On save: unique invoice ID plus unpredictable `qr_token` (database default exists), QR via `qr.ts`, `template_snapshot_json` copied from the template, no private data in the QR URL. Saving twice must not create a duplicate.
4. Public `/verify/[token]` page using the `verify_invoice` database function.
5. PDF download and print, invoice history (search, filter, delete with confirmation), business settings.
6. Designer extras: merge/split cells, per-cell borders, pinch zoom.
7. End-to-end test of the 17-step scenario in the spec, deployment docs, polish.

## 8. Environment variables
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `ANTHROPIC_API_KEY`, optional `ANTHROPIC_MODEL`. Never commit real values.
