# Invoice AI - Handoff

Last updated: 2026-12-21. Latest: **Clerk sign-in, first real build and test run** (feature 17).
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
- Push every finished feature to GitHub immediately, one commit per feature, to the same repo. (The GitHub connector can read and push files; it cannot run code.)
- Update this handoff under every new feature. Check the repo before trusting this file: it was found out of date once (the PDF route was already in the repo).
- Always prefer best practice and say why in one line.
- Save token credit: read only the files you need, one file per call, never re-read what you wrote, push one commit per feature, keep chat replies short, no repeated explanations.
- Be honest about what was not run. Code has been written from chat without running it, so before trusting anything run: `npm install`, `npm run lint`, `npm test`, `npm run build`.

## 3. Look and feel
Premium SaaS: clean white background, subtle blue accents (blue-600), rounded cards, clear type, mobile first, useful empty states, clear success and error messages. Shared Tailwind class helpers are in `src/components/ui` (`ui.card`, `ui.primary`, `ui.secondary`, `ui.notice`, `ui.error`). The invoice designer is the central feature. The Front-End flow diagram shows the "Template Studio": canvas on the left, a tool list on the right (Edit Text, Add Row, Remove Row, Add Column, Remove Column, Change Colors, Move Sections, Add Logo, Edit QR Area).

## 4. Architecture
Next.js (App Router) + React + TypeScript + Tailwind, Clerk (sign-in), Supabase (Postgres, Storage), Vitest. Next.js 16 style: `src/proxy.ts` refreshes the session.
- `src/lib/invoice/types.ts` - TemplateDoc (page, theme, elements: text, box, image, qr, table), InvoiceDraft, InvoiceData.
- `src/lib/invoice/validate.ts` - `normalizeTemplate` (makes ANY template safe), `splitTemplate` / `joinTemplate` (DB stores structure, styling, table separately).
- `src/lib/invoice/defaults.ts` - page sizes, field tokens such as `{{customer.name}}`, `defaultTemplate()`.
- `src/lib/invoice/invoice-data.ts` - `normalizeDraft`, `fillTokens`, `tokenValues`.
- `src/lib/invoice/calc.ts` (calculation engine), `layout.ts` (layout engine), `pdf.ts` (`renderPdf(pages, title)` with pdf-lib, server side), `qr.ts`.
- `src/lib/invoice/editor.ts` - pure designer helpers. Tested in `editor.test.ts`.
- `src/lib/invoice/saved-invoice.ts` - `loadSavedInvoice` (loads one own invoice and lays it out from its snapshot; used by the invoice page AND the PDF route), `siteBase`, `isUuid`.
- `src/lib/invoice/history.ts` - `invoiceCustomerName`, `formatInvoiceMoney` (history list and dashboard). Tested in `history.test.ts`.
- `src/lib/invoice/stored.ts` - `draftFromRow` (saved invoice -> editable draft, tested in `draft-from-row.test.ts`), `invoiceDataFromRow`.
- `src/lib/ai/*` - `anthropic.ts`, `design-extraction.ts`, `sample-analysis.ts`, `transaction-extraction.ts`, `json.ts`.
- `src/app/designer/` - `page.tsx`, `designer.tsx` (includes the Logo button), `actions.ts`.
- `src/app/*` - sign-in, forgot/reset password, onboarding, upload, designer, dashboard.
- `src/app/invoices/page.tsx` (history), `invoices/new/` (`new-invoice.tsx`, `review.tsx`, `actions.ts`), `invoices/[id]/page.tsx` (saved invoice, QR, Download/Print/Edit buttons), `api/invoices/[id]/pdf` (PDF route, `?inline=1` to open in the browser for print), `api/invoices/extract/route.ts`, `verify/[token]/page.tsx` (public; `/verify` is outside the proxy matcher).
- `src/app/invoices/[id]/actions.ts` (`voidInvoiceAction`, `reviseInvoiceAction`), `void-button.tsx` (client, two-step confirm), `edit/page.tsx` (edit an issued invoice; reuses `invoices/new/review.tsx` with a `revise` prop).
- `src/lib/invoice/prepare-save.ts`, `flags.ts`.
- `src/lib/invoice/void-mark.ts` (`addVoidMark`, tested in `void-mark.test.ts`; applied inside `loadSavedInvoice`). `docs/E2E-TEST.md`: manual test list.
- `src/lib/business.ts` (`validateBusiness`, tested in `business.test.ts`), `src/app/settings/` (`page.tsx`, `form.tsx`, `actions.ts` = `saveBusinessSettingsAction`).
- `supabase/migrations/20261221053426_clerk_schema.sql` (applied; replaces 000001-000005, so feature log mentions of those are history). Private storage bucket `invoice-uploads`; first-invoice samples at `<user_id>/samples/<uuid>.<ext>`. Bucket `invoice-pdfs` exists but PDFs are generated on request, not stored.

## 5. Feature log
1. Project setup (Next.js, TypeScript, Tailwind, Vitest).
2. Database schema, row level security, Supabase clients, session proxy, upload validation.
3. Sign-in, password reset, onboarding, mandatory invoice upload, dashboard.
4. Template model, calculation engine, layout engine, QR and PDF renderer.
5. AI layout analysis of the first sample invoice. Needs `ANTHROPIC_API_KEY`.
6. Visual invoice designer with Finish and Save Template.
7. Edit saved template: `/designer?edit=1`, no AI call; saving updates in place. Issued invoices keep their own snapshot.
8. Transaction extraction: details-only prompt, safe mapping into `InvoiceDraft`, flags, discrepancy check, tests.
9. Create New Invoice flow: upload or blank invoice, AI extraction route, review form, preview in the saved template.
10. Save invoice + QR + public verification (migrations `...000003` and `...000004` must be run).
11. PDF download and print: `GET /api/invoices/[id]/pdf` (found already in the repo and wired to Download PDF / Print on `/invoices/[id]`; this handoff had not recorded it). Not reviewed in detail or run.
12. Invoice history:
    - `/invoices`: lists the signed-in user's invoices, newest first (max 200): invoice number, customer, total, invoice date, created date, status, QR status. Search by invoice number or customer; filter All / Issued / Void. Open, Download, Print per row. Empty states for no invoices and no matches.
    - Search runs in code, not in the database query, so typed text can never change the query (best practice for user input).
    - Dashboard: "Recent invoices" (latest 3) and "View All Invoices" now link to `/invoices`.
    - Delete is deliberately NOT built: deleting an issued invoice would break its QR verification. Use void/revoke instead.
    - Tests added (not run): `history.test.ts`. Not run or tested in a browser.
13. Void / revoke:
    - Migration `20261220000005_verify_void.sql` (RUN IT): `verify_invoice` used to return only `status = 'issued'`, so a voided invoice would have shown "not found". It now also returns `void` invoices (never drafts), so the QR page shows Revoked.
    - `voidInvoiceAction`: signed-in owner only (`user_id` check plus row level security), sets `status = 'void'` and `verification_status = 'revoked'`, only on an issued invoice. Safe to repeat (voiding twice changes nothing). The `qr_token` never changes.
    - `/invoices/[id]`: "Void invoice" button with a two-step confirmation; a void invoice shows a notice and no button. Voiding cannot be undone in the app.
    - Not run or tested in a browser; no new unit tests (it is a database action).
14. Edit an issued invoice:
    - `/invoices/[id]/edit` (Edit invoice button on the saved invoice page, hidden for void invoices). Same review form and preview as new invoices, opened with the saved details (`draftFromRow` in `stored.ts`, including how the totals were calculated).
    - `reviseInvoiceAction(id, draft)`: UPDATES the same row. Same id, same `qr_token` (the database also locks it), so no duplicate and the printed QR keeps working. Re-validated with `prepareInvoiceForSave`. Blank invoice number keeps the current one; a number already used by another invoice is refused. Only an issued invoice can be edited.
    - The design (`template_snapshot_json`) and business details stay exactly as issued, so a revision never changes the look, and later template or business changes do not leak in. The edit preview uses that snapshot.
    - Known limit: the old version is NOT kept (no revision history), and the public verify page shows the current total after an edit. Add a `revisions` table later if an audit trail is needed.
    - Tests added (not run): `draft-from-row.test.ts`. Not run or tested in a browser.
15. Business settings:
    - `/settings` (dashboard "Business Settings" now links to it): edit business name, phone, address and the "Show customer name on the verification page" switch (off by default, with a plain explanation that anyone who scans the QR can then see it).
    - `saveBusinessSettingsAction` re-validates on the server with `validateBusiness` (same rules as onboarding: name 1-120, address 1-500, phone 7-15 digits and at most 30 characters) and updates only the signed-in user's own business row.
    - Changes apply to NEW invoices only. Issued invoices keep the business details they were issued with (snapshot), also when edited. The verification switch is the exception: it is read live by `verify_invoice`, so it affects the QR page of every invoice, old ones too.
    - No logo field here on purpose: the logo already lives in the template. In the designer, the Logo button uploads, shrinks and embeds it (`prepareLogo` in `designer.tsx`), and it is drawn on screen and in the PDF. A second upload in settings would duplicate it. `businesses.logo_url` and the `business-logos` bucket are unused.
    - Tests added (not run): `business.test.ts`. Not run or tested in a browser.
16. **VOID strip and test list (this feature)**:
    - `addVoidMark` adds a red strip with white text "VOID - THIS INVOICE HAS BEEN CANCELLED" along the top edge of every page of a void invoice. Applied in `loadSavedInvoice`, so the preview and the PDF both show it (assumes the PDF route uses `loadSavedInvoice`, as the page says; not re-read). It sits in the top margin; if a template has almost no top margin it can touch the header.
    - `docs/E2E-TEST.md` (also attached): 30 manual checks on a phone, including a two-account security check. The original 17-step scenario was not available in chat, so it was written from this handoff and the flow diagrams; compare it with the spec.
    - Tests added (not run): `void-mark.test.ts`. Not run or tested in a browser.

17. Clerk and first real run:
    - Supabase Auth replaced by Clerk (`/sign-in`, `/sign-up`; `user_id` is the Clerk id). Password reset is inside Clerk's sign-in box.
    - Fixed: missing packages (`pdf-lib`, `qrcode`), a text-measuring call that did not exist (would have crashed every preview and PDF), 10 MB uploads above the hosting limit (photos are now shrunk, PDFs up to 4 MB).
    - Passed: tests (50), lint, type check, build, sample 2-page PDF with QR. NOT yet tried: sign-in, database, storage, AI reading.

18. Hosting check:
    - Supabase `invoice-ai` is active with both migrations applied; `slipbook` is paused. Vercel project `invoice-ai` is live at https://invoice-ai-henna.vercel.app.
    - `NEXT_PUBLIC_SITE_URL` changed in Vercel from https://invoice-ai-jahswillomenazu-gmailcoms-projects.vercel.app (appears to be behind Vercel login) to https://invoice-ai-henna.vercel.app. Redeploy triggered by this commit.
    - `ANTHROPIC_API_KEY` is not set in Vercel, so AI reading is off. Clerk-to-Supabase connection (docs/SETUP.md step 3) not verified.
    - Passed again: 50 tests, lint, type check, build. Not yet tried: sign-in, saving, storage, AI reading.
    - Spec items still missing: merge/split cells, per-cell borders.

## 6. Next steps (in order)
1. Connect Clerk and Supabase (docs/SETUP.md step 3).
2. Run `docs/E2E-TEST.md` on the live site.
3. Add `ANTHROPIC_API_KEY`.
4. Optional: revision history, merge/split cells, per-cell borders, pinch zoom.

## 7. Environment variables
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_SITE_URL`, `ANTHROPIC_API_KEY`, optional `ANTHROPIC_MODEL`. Never commit real values.
