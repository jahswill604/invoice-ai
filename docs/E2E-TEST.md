# Invoice AI - Manual end-to-end test

Run on a real phone after `npm run build` passes and the database migration is applied and Clerk is connected to Supabase. Use two separate accounts (A and B) where noted. Tick each line. Write down anything that fails with the screen and the exact message.

Note: this list was written from the handoff and the two flow diagrams. The original numbered 17-step scenario was not available in the chat, so compare this list with it and add anything missing.

## A. Account and setup
1. Create account A (email and password). You land on business onboarding.
2. Enter business name, phone, address. Bad phone ("123") is refused with a clear message.
3. Upload step is required: there is no skip. A wrong file type or a file over 10 MB is refused.
4. Upload a real previous invoice (JPG or PNG, then try a PDF later). Progress messages show. A template appears in the designer.
5. The template is BLANK: no old customer, product, price or date was copied.
6. Designer: move an element, resize it, edit text, change a colour, add and remove a row and a column, upload a logo (Logo button), undo and redo.
7. Finish and Save Template. You land on the dashboard.

## B. Create an invoice
8. Dashboard shows 0 invoices, 1 template, empty "Recent invoices".
9. Create New Invoice, enter details by hand (blank invoice). Totals calculate; tax and discount in percent and in amount both work.
10. Preview shows your template with your data. Back to Edit keeps what you typed.
11. Finish and Save Invoice. The saved page shows the invoice, a QR code and a verification link. Tap Save twice quickly: only ONE invoice exists afterwards.
12. Create another invoice by uploading a different invoice file. Only transaction details are filled; unclear fields are highlighted, nothing guessed.
13. Leave the invoice number blank: one is created (INV-date-code). Type a number already used: it is refused.

## C. Output
14. Download PDF opens a correct PDF: same look as the preview, QR present, all pages, nothing cut off with 20+ items.
15. Print opens the PDF in the browser; share or print from the phone menu works.
16. Scan the QR with a second phone: the public page opens WITHOUT sign-in and shows Authentic, business, number, date and total. The customer name is hidden by default.

## D. History, edit, void
17. View All Invoices lists both invoices. Search by number and by customer. Filter Issued and Void.
18. Edit an invoice: change an item and the customer. Save. Same invoice number, same QR link (compare the verification link before and after), no duplicate in the list.
19. Void an invoice (two-step confirm). Badge shows Void, Edit button gone, history filter Void finds it.
20. Open its PDF and preview: red VOID strip on every page. Scan its QR: shows Revoked, not "not found".

## E. Settings
21. Business Settings: change the phone. A NEW invoice shows the new phone; an OLD invoice still shows the old one.
22. Turn on "Show customer name": the QR page of an old invoice now shows the customer name. Turn off: hidden again.
23. Edit Template from the dashboard: change something, save. Old invoices keep their old design; a new invoice uses the new design.

## F. Security (important before real customers)
24. Signed out, open `/dashboard`, `/invoices`, `/settings`: you are sent to sign-in.
25. Signed out, open `/api/invoices/<an invoice id>/pdf`: refused, not a PDF.
26. As account B, open account A's `/invoices/<id>` and `/invoices/<id>/edit`: Not found.
27. As account B, open `/api/invoices/<A's id>/pdf`: refused or Not found.
28. A made-up QR link (`/verify/` plus 40 random letters) shows Invoice not found.
29. Forgot password: the reset email arrives and the new password works.

## G. Phone feel
30. Everything usable one-handed on an iPhone: no sideways scrolling, buttons reachable, errors readable, loading states visible.
