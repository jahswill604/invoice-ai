# Handoff: invoice-ai (22 Dec 2026)

The full project history, architecture and working rules are in docs/HANDOFF.md (dated 21 Dec). This file holds what changed since; merging the two is still to do.

## Current direction
- Each shop's uploaded invoice becomes its own editable copy (/copy). Eden's page (public/eden.html) is never changed.
- Gemini only. Owner is not a developer: short plain language, a plan and a yes before building, branch plus pull request, never merge. Save token credit. Attach the handoff after every feature.

## Done
- Per-shop copy with model backups (merged).
- Step 1: Save as my shop's invoice, table exact_copies, /api/design/saved (merged, PR 14).

## Latest: branch feat/fill-invoice (step 2)
- /copy/new: upload details, one Gemini call maps them to the saved form, extra rows added for that invoice, total mismatch and unsure fields flagged. Nothing is saved yet.
- Files: src/lib/exact/fill.ts, src/app/api/design/fill/route.ts, src/app/copy/new/.
- Not tested with a real upload.
- fix/slow-model (90 s cap on 3.8 for copying) was not merged when this was built.

## Next steps
3. Save each invoice with its QR code, history, PDF and Print.
4. Add/remove rows and columns, OFF by default, one switch for all shops on a small owner-only admin page, checked on the server.
5. Logo and other design controls.
