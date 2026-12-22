# Handoff: invoice-ai (22 Dec 2026)

## Idea
Any shop uploads a photo/PDF of its paper invoice and gets the same layout as an editable page. Eden's page (public/eden.html) is the model for editing; never change it. Owner is not a developer: use short plain language.

## Stack and history
Next.js + TypeScript, Clerk, Supabase, Vercel. Earlier builds forced every upload into Eden's master layout (main at ae173b4), so other layouts came out wrong.

## Earlier: branch feat/own-layout (commit 71d6ff4), now merged and live
- src/lib/exact/generate.ts: one AI call, medium thinking, 160 s limit, logs tokens.
- src/lib/exact/sheet.ts: model's own CSS (sanitised), cqw scaling, rows written by code.
- src/app/copy/exact-copy.tsx: 180 s limit, Try again, token count, Clear keeps data-keep, saves to localStorage (:v2).
- reference.ts is no longer used by these files.

## Latest: branch feat/hydrogen-backup (commit a620c0d)
- Live tests: gemini-3.8-flash answered 503 on every upload seen in the logs.
- generate.ts now tries gemini-4-hydrogen once (medium thinking) only on 503, inside the same 160 s limit. Screen shows which model made the copy. Owner approved this.
- Next: owner tests the preview; confirm Hydrogen works on this endpoint and key, and compare copy quality.

## Look and layout
White paper on grey desk, max 700px, sizes in cqw, A4 print. Each shop's colours, fonts and blocks come from its own paper. Samples by hand (Agbeke, EISL, Aminu Aliyu) are the quality target.

## Not done / next
1. Owner tests and reports token use; fix differences.
2. Four-corner straightening and rotate.
3. Save approved page per business in Supabase with row access rules.
4. Logo upload, "Fix this" box, unsure-word list.
Not tested: live AI copy, phone display, typing, print, vitest.
Waiting on owner: Gemini limits screenshot, larger photos plus a fourth invoice, whether eden.html should stay public.

## How to work
Plan in simple words and get a yes before changes. Work on a branch in github.com/jahswill604/invoice-ai, open a pull request, never merge. Push every feature at once, update this file and attach it in chat. Use best practice and say why. Stay with Gemini. Save token credit (small edits, no repeated calls); other AI agents must do the same. Say what was not tested.
