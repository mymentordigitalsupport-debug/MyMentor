-- Book PDFs must never be served from a public Storage bucket.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resources', 'resources', false, null, null)
on conflict (id) do update set public = false;
