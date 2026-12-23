# Handoff: invoice-ai (22 Dec 2026)

The full project history, architecture and working rules are in docs/HANDOFF.md (dated 21 Dec). This file holds what changed since; merging the two is still to do.

## Current direction
- Each shop's uploaded invoice becomes its own editable copy (/copy). Eden's page (public/eden.html) is never changed.
- Gemini only. Owner is not a developer: short plain language, a plan and a yes before building, branch plus pull request, never merge. Save token credit. Attach the handoff after every feature.

## Done (merged)
- Per-shop copy with model backups. Step 1: save the blank copy (exact_copies). Step 2: /copy/new fills it from an upload.

## Latest: branch feat/save-invoice (step 3)
- Finish and Save Invoice on /copy/new: owner types the total, saved in invoices with new column exact_sheet (migration applied). Number is INV-date-code. Same content reuses the key, so no duplicate QR.
- /copy/saved/[id]: read-only invoice with QR, Print / Save PDF, Void. Old /invoices/[id] redirects there. Existing /verify page and history are reused.
- Not tested: save, QR scan, history, void, print page fit. fix/slow-model may still be unmerged.

## Branch fix/one-page-pdf
- Print / Save PDF on /copy, /copy/new and saved invoices now shrinks the invoice to one page (src/lib/exact/print.ts). eden.html untouched.
- Tested with desktop Chromium PDFs on A4 and Letter. Not tested on a real phone.
- feat/save-invoice is merged (PR #17). 3 tests in sheet.test.ts already fail on main; not fixed.

## Branch fix/create-invoice-choice
- Dashboard "Create New Invoice" now opens /create: Upload details or Type manually, both on /copy/new (?mode=type hides upload).
- fix/one-page-pdf is merged (PR #18). Not tested on a phone or signed in.
- "Upload Existing Invoice" on the dashboard still opens the old /invoices/new page; ask the owner what to do with it.

## Next steps
4. Signature upload and extraction with background removed (owner asked for it after step 3; only the shop's authorised signature, private, removable).
5. Add/remove rows and columns, OFF by default, one switch for all shops on a small owner-only admin page, checked on the server.
6. Logo and other design controls.
