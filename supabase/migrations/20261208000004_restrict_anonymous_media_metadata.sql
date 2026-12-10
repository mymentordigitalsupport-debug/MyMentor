-- Media management uses the server-side service role. Members receive audio
-- through the authenticated lesson-audio endpoint, not direct metadata reads.
create table if not exists public.mentor_media (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid references public.lessons(id) on delete set null,
  media_type text not null,
  title text not null,
  description text,
  media_url text not null,
  created_at timestamptz not null default now()
);

create unique index if not exists mentor_media_media_url_key
  on public.mentor_media (media_url);

alter table public.mentor_media enable row level security;
revoke select on public.mentor_media from public, anon, authenticated;
