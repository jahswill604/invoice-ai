# Handoff: getting ready for real users (23 Dec 2026)
Read with HANDOFF.md and docs/HANDOFF.md (full history and design).

## Branch feat/privacy-terms
- New public pages /privacy and /terms, linked from a footer in src/app/layout.tsx (hidden when printing). Contact email: owner's admin email.
- Plain draft, not reviewed by a lawyer. Update the Gemini wording after moving to a paid plan.
- Not built locally or tested.

## Left before launch
1. Own domain, then Clerk production instance and NEXT_PUBLIC_SITE_URL.
2. Paid Gemini plan.
3. iPhone end-to-end test and two-account privacy test.
4. Revoke any API keys pasted in chat.
Then: remove old /invoices/new upload, check Supabase plan and backups, add support contact.

## Work rules for any AI
Plain language, plan and a yes before building, branch plus pull request, never merge, save token credit, attach the handoff after every feature.
