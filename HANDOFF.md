# Handoff: invoice-ai (22 Dec 2026)

## Idea
Any shop uploads a photo/PDF of its paper invoice and gets the same layout as an editable page. Eden's page (public/eden.html) is the model for editing; never change it. Owner is not a developer: use short plain language.

## Stack and history
Next.js + TypeScript, Clerk, Supabase, Vercel. Earlier builds forced every upload into Eden's master layout, so other layouts came out wrong. Since merged and live: per-shop layout (sheet.ts sanitised CSS, cqw scaling, rows written by code; exact-copy.tsx 180 s limit, Try again, model and token count, localStorage :v2), then Hydrogen and Flash-Lite backups.

## Latest: branch fix/slow-model
- Problem seen live: 3.8 Flash was slow and used the whole 160 s, so no backup ran.
- generate.ts order and caps: gemini-3.8-flash 90 s, gemini-4-hydrogen 45 s, gemini-3.5-flash-lite and gemini-3.1-flash-lite the time left. Moves on for timeout, 503 or 429. Medium thinking.
- Live results before this fix: copies made by Hydrogen (8,229 and 8,444 tokens) and 3.5 Flash-Lite (4,562 and 6,795). 3.8 Flash gave 503, one 429 and two timeouts.

## Look and layout
White paper on grey desk, max 700px, sizes in cqw, A4 print. Each shop's colours, fonts and blocks come from its own paper. Samples by hand (Agbeke, EISL, Aminu Aliyu) are the quality target.

## Not done / next
1. Owner sends a copy beside its paper invoice; fix differences.
2. Four-corner straightening and rotate.
3. Save approved page per business in Supabase with row access rules.
4. Logo upload, "Fix this" box, unsure-word list.
Not checked: how accurate the copies are, phone display, typing, print, vitest.
Waiting on owner: Gemini limits screenshot, larger photos plus a fourth invoice, whether eden.html should stay public.

## How to work
Plan in simple words and get a yes before changes. Work on a branch in github.com/jahswill604/invoice-ai, open a pull request, never merge. Push every feature at once, update this file and attach it in chat. Use best practice and say why. Stay with Gemini. Save token credit (small edits, no repeated calls); other AI agents must do the same. Say what was not tested.
