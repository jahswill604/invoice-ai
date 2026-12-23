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

## Branch revert/pr18-pr19
- Owner asked to undo the last two features: PR #19 (/create choice) and PR #18 (one-page PDF). Code is back to how it was after PR #17.

## Branch feat/create-choice
- Owner asked for the choice screen again (same as PR #19): Create New Invoice opens /create with Upload details or Type manually, both on /copy/new. The one-page PDF change stays undone.
- Copy quality: on 22 Dec 7:21-7:25 pm Gemini limits made the app fall back to flash-lite, which gives poor copies. Suggested removing the Lite models; owner has not answered.
- "Upload Existing Invoice" still opens the old /invoices/new page.

## Branch feat/print-after-save
- /copy/new has no Print button now: print only after Finish and Save, so every printout has its QR.
- Print shrinks invoice plus QR to one page (src/lib/exact/print.ts, restored). Tested with desktop Chromium only, not iPhone.
- feat/create-choice is merged (PR #21).

## Branch feat/qr-full-invoice
- QR page (/verify/[token]) now shows the whole invoice with Print / Save PDF (owner asked). Migration 20261223000000_verify_invoice_sheet.sql applied on 22 Dec after the owner said yes; PR #23 merged. The "show customer name" setting no longer hides anything for these invoices.
- The total is filled from the upload; the owner checks it before saving.
- feat/print-after-save is merged (PR #22). Not tested signed in, by QR scan or on iPhone.

## Branch feat/signature (step 4)
- Business Settings: upload a signature photo, background removed on the phone, save or remove. Stored privately at business-logos/<user_id>/signature.png (no database change).
- /copy/new: "Add my signature" switch, off by default. It goes on the shop's signature line, never the customer's, and is stored inside the saved invoice.
- Not tested signed in or on a phone.

## Branch fix/signature-shadow
- Shadows in the photo were kept as ink, making the signature tiny. Background removal rewritten; tested on the owner's photo in desktop Chromium. The owner must upload the signature again.
- feat/signature is merged (PR #24).

## Branch feat/customer-signature
- /copy/new: button beside the customer's sign line. Sign on screen or upload a photo. That invoice only, never reused.
- Owner chose NO verification code and no new third-party service for now.
- fix/signature-shadow is merged (PR #25) if main shows it. Not tested signed in or on a phone.

## Branch fix/small-signature-button
- Customer signature button is now an icon with 'Upload' in the label's own font and size beside "Customer's Sign". feat/customer-signature is merged (PR #26).

## Branch feat/manager-upload
- "Upload" beside Manager's Sign too: use the saved signature, sign on screen, or upload (that invoice only). It replaces the "Add my signature" checkbox.

## Branch fix/total-and-signature
- When items and the paper total differ, the added-up figure is used (total box and Total field), with a warning.
- Uploading details keeps the manager's signature; the customer's is removed with a message.

## Branch fix/total-in-words
- The app now writes the amount in words from the total (upload, typing on the invoice, or the total box below), and again just before saving. Words copied from the paper are replaced.
- Invoices saved earlier are unchanged: void and redo wrong ones. Not tested signed in or on a phone.
- fix/total-and-signature is merged (PR #31).

## Branch fix/add-up-items
- Changing an item in the Amount (or kobo) column adds the column up again and updates the total, the box below and the words. Quantity x rate is not calculated.
- fix/total-in-words is merged (PR #32). Tested with desktop Chromium only, not signed in or on a phone.

## Branch fix/iphone-typing
- Owner uses iPhone and totals did not update when typing. Likely cause: WebKit bug 218086 (a sandboxed frame without allow-scripts does not pass events to the app). Added allow-scripts on /copy/new; the frame's CSP still blocks scripts.
- Not confirmed on iPhone yet. The design editor (/copy, exact-copy.tsx) has the same setting and is not changed.
- fix/add-up-items is merged (PR #33).

## Branch fix/words-lines
- Words move to the second line by measuring the text (iPhone did not wrap them there; not confirmed on iPhone).
- A form with its own kobo words line gets naira words and kobo words only, without "naira", "kobo" or "only".
- Totals above NGN 100 billion (the server limit) now show a message straight away.
- fix/iphone-typing is merged (PR #34).

## Branch feat/sign-lines
- Every signature line on any layout has its own Upload button (src/lib/exact/sign-lines.ts). The saved signature (private per account) is offered on own lines only; airline security, customs and similar lines get none. Owner confirmed Cargo Officer is own staff.
- Invoices saved earlier keep their old placement (on the cargo form this may be the security line: void and redo).
- fix/words-lines is merged (PR #35). Not tested signed in or on iPhone.

## Branch fix/sign-button-place
- The Upload button sat in the top corner when the words come before the line ("SIGNATURE: ____"). It now sits beside the words, before or under the line (buttonSpot in sign-lines.ts). Owner wants every signature upload to look and sit like this.
- Forms with a signature line get no extra buttons under the invoice; only forms with none do.
- feat/sign-lines is merged (PR #36). Tested in desktop Chromium only.

## Branch feat/lock-and-confirm
- Any signature locks the details on /copy/new (inert), the total box and Upload details. Edit removes all signatures after a warning.
- Finish and Save first shows a table of what will be saved. Amount is optional: stored as 0, shown as "No amount" / "Not shown". No database change.
- fix/sign-button-place is merged (PR #37). Not tested signed in or on iPhone.

## Next steps
4. Signature upload and extraction with background removed (owner asked for it after step 3; only the shop's authorised signature, private, removable).
5. Add/remove rows and columns, OFF by default, one switch for all shops on a small owner-only admin page, checked on the server.
6. Logo and other design controls.
