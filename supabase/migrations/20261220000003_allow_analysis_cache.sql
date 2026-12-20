-- The AI layout analysis caches its result as a small JSON file next to the sample invoice.
-- Users can only write inside their own folder (see the storage policies in the first migration).
update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png', 'application/pdf', 'application/json']
where id = 'invoice-uploads';
