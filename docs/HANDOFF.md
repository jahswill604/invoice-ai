# Invoice AI - Handoff

Last updated: 2026-12-21. Latest: **OpenRouter AI provider with free vision models** (feature 24).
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
- Update this handoff under every new feature. Check the repo before trusting this file: it was found out of date twice (the PDF route and the Gemini provider were already in the repo).
- Always prefer best practice and say why in one line.
- Save token credit: read only the files you need, one file per call, never re-read what you wrote, push one commit per feature, keep chat replies short, no repeated explanations.
- Be honest about what was not run. Code has been written from chat without running it, so before trusting anything run: `npm install`, `npm run lint`, `npm test`, `npm run build`.
- Never put API keys in chat, code or commits. Keys live only in `.env.local` and Vercel environment variables. (Clyde pasted a Groq key and a Gemini key in chat: both must be revoked and replaced.)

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
- `src/lib/ai/*` - `anthropic.ts` (the single door to AI: `askAboutFile`; routes to Gemini, Groq, OpenRouter or Anthropic, see features 22 and 24), `gemini.ts`, `groq.ts`, `openrouter.ts` (each with a test file), `design-extraction.ts` (two steps, feature 23), `sample-analysis.ts`, `transaction-extraction.ts`, `json.ts`.
- `src/lib/invoice/columns.ts` (`insertColumnAt`, `removeColumnAt`, `rescaleWidths`; widths always sum to 100; tested in `columns.test.ts`).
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
5. AI layout analysis of the first sample invoice. Needs an AI key (see features 19 and 22).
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
16. VOID strip and test list:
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
    - Clerk-to-Supabase connection (docs/SETUP.md step 3) not verified.
    - Passed again: 50 tests, lint, type check, build. Not yet tried: sign-in, saving, storage, AI reading.
    - Spec items still missing: merge/split cells, per-cell borders.
19. Groq AI provider (history; Gemini is now the default, see feature 22):
    - `src/lib/ai/groq.ts`: `askGroq` calls Groq's OpenAI-compatible chat endpoint with the invoice as a base64 image. Temperature 0, answer capped at 8000 tokens. Errors never echo the response body.
    - `src/lib/ai/anthropic.ts` is the single door (`askAboutFile`), so NO caller changed. New `AiUnsupportedFileError` (subclass of `AiRequestError`) carries a safe message.
    - Limit: Groq reads IMAGES ONLY. A PDF is refused with a clear message. Images over about 3 MB are refused.
    - Quality warning: Llama vision is weaker than Claude at precise layout.
20. Table lock and Excel-style controls:
    - Found on Clyde's first live test (screenshot): the designer showed the STANDARD layout with the banner "AI analysis could not finish". So the AI step failed. The banner now includes the safe error text, e.g. "(The AI service returned an error (401).)". Guesses: 401 = key not in Vercel or not redeployed, 400/413 = image too big or model not accepted, 404 = model name, 429 = rate limit. Text without a number = network or timeout.
    - Designer: the table can no longer be dragged or resized on the canvas (tap selects it only; no blue resize dot). Clyde's request.
    - When the table is selected: blue "+" above every column border (inserts a column exactly there; new column 12%, others shrink, total stays 100%), red "x" under each column (removes it, never the last), and "+" / "-" at the right edge for blank rows. Max 12 columns, 60 rows. The old list in the panel stays.
    - Not run or tested in a browser: the buttons are small (about 7 mm circles on A4) and may be hard to tap on a phone; check and enlarge if needed. Tests added (not run): `columns.test.ts`.
21. Groq 404 fix: Groq retired the Llama 4 vision model; default became `qwen/qwen3.8-27b`. Not needed once Gemini is the default.
22. **Gemini AI provider (default)**:
    - Added in commit `eaf4ccf` from another session (the handoff was not updated then; recorded now). `src/lib/ai/gemini.ts` + `gemini.test.ts`. Default model `gemini-3.8-flash` (free tier, no card; Pro-class Gemini models are paid only). `GEMINI_MODEL` overrides it.
    - Reads images AND PDFs (inline base64, max 12 MB), thinking level low (fewer tokens against free limits), JSON answers, key sent in the `x-goog-api-key` header (never in the URL). Errors never echo the response body; 429 says the AI is busy.
    - `anthropic.ts` provider order: see feature 24. No caller changed. The PDF limitation of Groq no longer applies when Gemini is used.
    - Privacy: on the free tier Google may use prompts to improve its products. Customers' invoices go to Google. The paid tier turns this off. Decide before real launch.
    - Live: Clyde got 429 on the first upload (free limit). Third-party reports say about 5 requests a minute and 20 a day for this model.
23. **Two-step design reading**:
    - Why: Clyde compared the app with a Gemini chat that first cleaned the photo into a clear image, then built an editable HTML form. The app asked for the template in one go, so a phone photo (hand, shelf, tilt) gave poor placement.
    - `design-extraction.ts` now works in two calls. Step 1 `measureForm`: the AI only MEASURES the form (crops mentally to the paper, writes every printed label, text position, column widths, ruled row count and colours as percentages). Step 2: the existing template prompt, now with the measurements added and nine fidelity rules (A5 for pads and booklets, exact column widths and header words, ruled rows counted, thin boxes for write-in lines, boxed TOTAL, no Subtotal/Tax/Discount/QR unless the form has them, script name drawn in Times bold, main colour from the form).
    - If step 1 fails (error, bad JSON), step 2 runs from the file alone, as before. Two calls use two of the free requests and add time; step 1 has a 60 second limit. Check the hosting time limit for the analysis route if it times out.
    - Not possible yet (template model limits): script fonts (only Helvetica, Times, Courier), merged header cells (AMOUNT over N and K is ONE amount column), per-cell borders. A split Naira/Kobo column would leave the K column empty because the amount is one value.
    - No QR is added unless the form has one, as Clyde asked earlier. Every invoice still needs a QR for verification: Clyde must check that the designer can add one (Edit QR Area), or this must be added.
    - Tests: `design-extraction.test.ts` unchanged and should still pass (same exports). No new test for the two-step flow. NOT run. NOT tested on Clyde's Eden Kiddies photo yet.
    - Still planned: crop the photo before upload, merge/split cells, script font.
24. **OpenRouter AI provider (this feature)**:
    - `src/lib/ai/openrouter.ts` + `openrouter.test.ts`. Default `google/gemma-4-31b-it:free`, backup `nvidia/nemotron-3.5-super-vl:free` (sent together in `models`, so OpenRouter does the fallback). `OPENROUTER_MODEL` overrides the first one.
    - Turn on with `OPENROUTER_API_KEY` and `AI_PROVIDER=openrouter`, then redeploy. Provider order without `AI_PROVIDER`: Gemini, Groq, OpenRouter, Anthropic.
    - Images only; PDFs are refused with a clear message.
    - Free limit is about 50 requests a day (2 per design upload). Free providers may log or train on uploads: use samples without real customer data, and move to a paid model before launch.
    - A 404 may mean the OpenRouter privacy settings block free models.
    - NOT run, NOT tested against the real API. Design quality of these models is unknown.

## 6. Next steps (in order)
1. Clyde: revoke the exposed Groq and Gemini keys. Create an OpenRouter key, add `OPENROUTER_API_KEY` and `AI_PROVIDER=openrouter` in Vercel, redeploy.
2. Upload the Eden Kiddies photo. Compare the designer with the original: column widths, row count, header colour, A5 page.
3. Run `npm install`, `npm test`, `npm run build`; fix anything from features 22-24.
4. Check that a QR area can be added in the designer (every invoice needs one).
5. Check later-upload extraction messages for unsupported files.
6. Connect Clerk and Supabase (docs/SETUP.md step 3), then run `docs/E2E-TEST.md` on the live site.
7. Optional: split Naira/Kobo amount, merged header cells, script font, revision history, per-cell borders, pinch zoom.

## 7. Environment variables
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_SITE_URL`, `OPENROUTER_API_KEY` and optional `OPENROUTER_MODEL`, `GEMINI_API_KEY` and optional `GEMINI_MODEL`, optional `GROQ_API_KEY` and `GROQ_MODEL`, optional `AI_PROVIDER`, optional `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL`. Never commit real values.
