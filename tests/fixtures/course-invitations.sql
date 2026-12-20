create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text unique not null, raw_user_meta_data jsonb not null default '{}');
create table public.courses (id uuid primary key, slug text not null unique, is_published boolean not null);
create table public.course_versions (
  id uuid primary key, course_id uuid references public.courses, guidance_path text not null, status text not null,
  unique (course_id, guidance_path)
);
create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade, role text default 'user',
  selected_course_id uuid references public.courses, display_name text, username text, onboarding_completed boolean default false
);
create function public.create_test_profile() returns trigger language plpgsql as $$
begin
  insert into public.profiles (user_id, display_name, username) values (new.id, split_part(new.email, '@', 1), split_part(new.email, '@', 1));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.create_test_profile();
create table public.payment_requests (id uuid primary key, user_id uuid references auth.users);
create table public.course_entitlements (
  user_id uuid references auth.users on delete cascade, course_version_id uuid references public.course_versions,
  chapter_id uuid, access_level text check (access_level in ('chapter_1', 'full_course')),
  payment_request_id uuid references public.payment_requests, active boolean not null default true
);
create unique index idx_entitlements_full_unique on public.course_entitlements(user_id, course_version_id, access_level) where chapter_id is null;
create table public.user_course_enrollments (
  user_id uuid references auth.users on delete cascade, course_version_id uuid references public.course_versions,
  status text, started_at timestamptz, unique (user_id, course_version_id)
);
grant select on public.courses, public.course_versions to service_role;

insert into public.courses values
  ('00000000-0000-0000-0000-000000000010', 'uprooting-drug-abuse', true),
  ('00000000-0000-0000-0000-000000000011', 'other-course', true);
insert into public.course_versions values
  ('00000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000010', 'religious', 'published'),
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000010', 'christian', 'published'),
  ('00000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000011', 'religious', 'published');
