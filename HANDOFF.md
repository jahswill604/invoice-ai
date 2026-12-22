# Handoff: invoice-ai (22 Dec 2026)

The full project history, architecture and working rules are in docs/HANDOFF.md (dated 21 Dec). This file holds what changed since; merging the two is still to do.

## Current direction
- Each shop's uploaded invoice becomes its own editable copy (/copy). Eden's page (public/eden.html) is never changed.
- Gemini only. Model order and time caps are in src/lib/exact/generate.ts; fix/slow-model may still need merging.
- Owner is not a developer: short plain language, a plan and a yes before building, branch plus pull request, never merge. Save token credit. Attach the handoff after every feature.

## Latest: branch feat/save-copy (step 1)
- New table exact_copies (one per user, row level security). Migration applied to the invoice-ai Supabase project.
- src/app/api/design/saved/route.ts: GET and PUT, cleaned again on the server.
- exact-copy.tsx: "Save as my shop's invoice" stores the blank form; a new device loads it.
- Not tested: saving, loading on a second device.

## Next steps
2. Create New Invoice fills this copy from a later upload (customer, items, amounts), with review.
3. Save each invoice with its QR code, history, PDF and Print.
4. Add/remove rows and columns, OFF by default, one switch for all shops on a small owner-only admin page, checked on the server.
5. Logo and other design controls.
