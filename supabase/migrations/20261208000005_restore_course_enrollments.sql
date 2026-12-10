-- The original schema omitted the enrollment table used by payments and
-- member progress. Existing production installations already have it.
do $$
begin
  if to_regclass('public.user_course_enrollments') is not null then
    return;
  end if;

  create table public.user_course_enrollments (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    course_version_id uuid not null references public.course_versions(id) on delete cascade,
    personal_goal text,
    started_at timestamptz not null default now(),
    completed_at timestamptz,
    status text not null default 'active',
    unique (user_id, course_version_id)
  );

  alter table public.user_course_enrollments enable row level security;
  grant select, insert on public.user_course_enrollments to authenticated;

  create policy "Members read own enrollments"
    on public.user_course_enrollments for select to authenticated
    using ((select auth.uid()) = user_id);

  create policy "Members create own enrollments"
    on public.user_course_enrollments for insert to authenticated
    with check ((select auth.uid()) = user_id);
end;
$$;
