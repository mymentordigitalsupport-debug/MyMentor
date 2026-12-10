-- Keep placeholders as drafts until their files are supplied.
update public.resources
set is_published = false, status = 'draft'
where title in (
  'Trigger Map Worksheet',
  'Calm Reset Audio',
  'A Fresh Start Video',
  'Why Consistency Matters',
  'Support Options'
)
and (file_url is null or btrim(file_url) = '');
