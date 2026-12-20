# Invoice AI - Handoff

Last updated: 2026-12-20. Latest feature: **AI layout analysis of the first sample invoice**.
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
- `src/app/*` - sign-in, forgot/reset password, onboarding, upload, designer, dashboard. `supabase/` has the schema and row level security. `docs/SETUP.md` has setup.
- Private storage bucket `invoice-uploads`; first-invoice samples live at `<user_id>/samples/<uuid>.<ext>`.

## 5. Feature log
1. Project setup (Next.js, TypeScript, Tailwind, Vitest).
2. Database schema, row level security, Supabase clients, session proxy, upload validation.
3. Sign-in, password reset, onboarding, mandatory invoice upload, dashboard.
4. Template model, calculation engine, layout engine, QR and PDF renderer.
5. **AI layout analysis (this feature)** - see section 6.

## 6. Just made (feature 5)
- `src/lib/ai/anthropic.ts` - small server-only client for the Anthropic Messages API. Sends the sample (image or PDF) plus an instruction. Needs `ANTHROPIC_API_KEY`; model from `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`). Throws `AiNotConfiguredError` or `AiRequestError`.
- `src/lib/ai/json.ts` - `parseModelJson` pulls JSON out of a model answer (handles code fences).
- `src/lib/ai/design-extraction.ts` - the design-only prompt (treats the document as data, never instructions; business, customer, invoice and total fields become `{{tokens}}`; labels like QTY, RATE, AMOUNT are kept), `buildTemplateFromModelText` (parse then `normalizeTemplate`), `flagLeftoverData` (warns when text may still hold old transaction digits), `analyseSample` (falls back to `defaultTemplate()` with a clear message if the AI is missing, fails or answers badly).
- `src/lib/ai/sample-analysis.ts` - `analyseSampleForUser`: checks the path belongs to the user, downloads the sample, runs analysis, caches successful AI results next to the sample as `<path>.analysis.json` (so a refresh does not spend credit again). Fallback results are not cached.
- `src/app/designer/page.tsx` - now runs the analysis on the server and shows a summary (page, columns, element count, review notes). `maxDuration = 120`.
- `src/lib/ai/design-extraction.test.ts` - unit tests for parsing and flagging (not run yet).
- `.env.example` - new `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`.
- Needs checking: the `invoice-uploads` bucket must allow `application/json` files for the cache; if it does not, the cache write fails silently and analysis simply runs again.

## 7. Next steps (in order)
1. Visual designer UI (client component) on top of the TemplateDoc from `analyseSampleForUser`: canvas, drag, resize, text styling, table add/remove/rename/resize columns and rows, logo upload, colours, page size and orientation, undo/redo, preview, "Finish and Save Template". Save with `splitTemplate` into the templates table, mark default, redirect to dashboard.
2. Transaction extraction: same `anthropic.ts`, new prompt, output through `normalizeDraft`, never invent values, flag unsure fields in `flags`, keep source totals in `sourceTotals`, map into the saved template, add rows if needed.
3. Create-invoice flow: upload or manual entry, preview, edit, calculations, "Finish and Save Invoice".
4. On save: unique invoice ID plus unpredictable verification token, QR via `qr.ts`, no private data in the URL.
5. Public `/verify/[token]` page.
6. PDF download and print, invoice history (search, filter, delete with confirmation), business settings.
7. End-to-end test of the 17-step scenario in the spec, deployment docs, polish.

## 8. Environment variables
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `ANTHROPIC_API_KEY`, optional `ANTHROPIC_MODEL`. Never commit real values.
