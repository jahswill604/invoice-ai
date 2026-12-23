# Handoff: step 5, rows and columns (23 Dec 2026)
Read with HANDOFF.md and docs/HANDOFF.md (full history and design).

## Branch feat/rows-columns
- Add/remove row and column buttons on /copy/new (src/app/copy/new/table-tools.tsx, logic in src/lib/exact/table.ts). OFF by default, one switch for all shops at /admin (only users listed in table app_admins). Hidden once anyone signs.
- Amount columns and grouped headings cannot be removed. Uploading details resets added columns.
- Server (api/design/invoice): while off, the saved sheet must keep the blank copy's column counts and at least its row count (extra rows stay allowed because uploads add them). Code: src/lib/exact/table-shape.ts.
- NOT DONE: migration supabase/migrations/20261223120000_app_settings.sql is not applied, and the owner's Clerk user id is not in app_admins. Ask him first. Until then the switch reads as off and /admin shows not found.
- Tested: column add/remove and row count in desktop Chromium on a sample table. Not type-checked or built locally; not tested signed in or on iPhone.
- Look: same ui.card and ui.secondary buttons as the rest of /copy/new, two per row.

## Work rules for any AI
- Owner is not a developer: short plain language, a plan and a yes before building or migrating.
- Branch plus pull request on jahswill604/invoice-ai, never merge. Save token credit. Update and attach the handoff after every feature.

## Next
Apply migration, add the owner as admin, test, then step 6 (logo and design controls).
