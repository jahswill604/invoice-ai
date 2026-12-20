# Invoice AI - Handoff

Last updated: 2026-12-20. Latest feature: **Save invoice, saved invoice page with its own QR, public verification page**.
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
- `src/app/invoices/new/` (`new-invoice.tsx`, `review.tsx`, `actions.ts` = `saveInvoiceAction`), `src/app/invoices/[id]/page.tsx` (saved invoice + QR), `src/app/verify/[token]/page.tsx` (public, no sign-in; `/verify` is outside the proxy matcher), `src/app/api/invoices/extract/route.ts`.
- `src/lib/invoice/prepare-save.ts` (final server checks, invoice numbers, upload path check), `stored.ts` (`invoiceDataFromRow`: redraw a saved invoice), `flags.ts`.
- Private storage bucket `invoice-uploads`; first-invoice samples live at `<user_id>/samples/<uuid>.<ext>`.

## 5. Feature log
1. Project setup (Next.js, TypeScript, Tailwind, Vitest).
2. Database schema, row level security, Supabase clients, session proxy, upload validation.
3. Sign-in, password reset, onboarding, mandatory invoice upload, dashboard.
4. Template model, calculation engine, layout engine, QR and PDF renderer.
5. AI layout analysis of the first sample invoice. Needs `ANTHROPIC_API_KEY`.
6. Visual invoice designer with Finish and Save Template (details in earlier commits and `designer.tsx`).
7. Edit saved template: `/designer?edit=1` loads the default template via `joinTemplate`, no AI call; Edit Template button on the dashboard; saving updates in place and keeps the original source file. Issued invoices keep their own snapshot.
8. Transaction extraction (`src/lib/ai/transaction-extraction.ts`): details-only prompt, safe mapping into `InvoiceDraft`, flags, discrepancy check, tests.
9. Create New Invoice flow: upload or blank invoice, AI extraction route, review form, preview in the saved template.
10. **Save invoice + QR + verification (this feature)** - see section 6.

## 6. Just made (feature 10)
- Migration `20261220000004_invoice_save_columns.sql` (RUN IT, together with `...000003`): adds `client_key`, `payment`, `amount_in_words`, `calc_json` to `invoices` and a unique index on (`user_id`, `client_key`).
- `saveInvoiceAction` (`src/app/invoices/new/actions.ts`): re-validates with `prepareInvoiceForSave` (customer name required, every item needs a description, blank item rows dropped, unconfirmed unreadable date refused, totals must be valid and not negative), copies the template into `template_snapshot_json` and the business into `business_snapshot_json`, creates an invoice number when blank (`INV-YYYYMMDD-XXXX`, retried on collision; a typed number that already exists is refused), and lets the database create the unique unpredictable `qr_token`. The Review screen makes one `clientKey` per visit, so a double tap or retry opens the invoice already saved instead of creating a second. The original upload path is recorded in `invoice_files` (failure there never blocks issuing).
- `/invoices/[id]`: draws the saved invoice from its own snapshot (so later template edits never change it) with a real QR for `<site>/verify/<qr_token>`. Site base is `NEXT_PUBLIC_SITE_URL`, or the request host when unset. The QR holds no customer data.
- `/verify/[token]`: public. Calls `verify_invoice` and shows authentic or revoked, business, invoice number, date, total, and the customer name only if `show_customer_on_verify` is on. Unknown token shows Invoice not found. Marked noindex.
- Tests added (not run): `prepare-save.test.ts`, `stored.test.ts`.
- Not yet: PDF/print, invoice history, editing an issued invoice, business settings. Not run or tested in a browser.

## 7. Next steps (in order)
1. PDF download and print: route such as `GET /api/invoices/[id]/pdf` using `pdf.ts` with `layoutInvoice` and the QR (read `pdf.ts` for its API). Buttons on the saved invoice page and the preview. Optionally store in the `invoice-pdfs` bucket and set `generated_pdf_path`.
2. Invoice history page `/invoices`: invoice number, customer, date, total, created, status, QR status; search and filter; open, download, print; delete with confirmation. Recent invoices on the dashboard and the View All Invoices link.
3. Editing an issued invoice (revision): must keep its `qr_token` and never create a duplicate; reprints keep the original verification identity.
4. Business settings page: name, phone, address, logo, `show_customer_on_verify` switch.
5. Designer extras: merge/split cells, per-cell borders, pinch zoom.
6. End-to-end test of the 17-step scenario in the spec, deployment docs, polish.

## 8. Environment variables
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `ANTHROPIC_API_KEY`, optional `ANTHROPIC_MODEL`. Never commit real values.
