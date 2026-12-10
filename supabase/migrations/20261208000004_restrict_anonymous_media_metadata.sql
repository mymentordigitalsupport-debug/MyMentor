-- Media management uses the server-side service role. Members receive audio
-- through the authenticated lesson-audio endpoint, not direct metadata reads.
alter table public.mentor_media enable row level security;
revoke select on public.mentor_media from public, anon;
