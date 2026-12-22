-- A finished invoice made from the shop's own copy. Already applied to the invoice-ai project.
alter table public.invoices add column exact_sheet text check (char_length(exact_sheet) <= 300000);
