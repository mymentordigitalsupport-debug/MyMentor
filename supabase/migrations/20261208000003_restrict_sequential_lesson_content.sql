-- Add a restrictive layer to the existing entitlement policies. Do not apply
-- until tested against the target schema and authenticated member/admin roles.
create or replace function public.can_read_lesson_in_sequence(target_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when (select auth.uid()) is null then false
    when exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'admin'
        and coalesce(p.status, '') not in ('paused', 'blocked', 'suspended', 'disabled', 'anonymized')
    ) then true
    else exists (
      select 1
      from public.lessons target
      join public.chapters chapter on chapter.id = target.chapter_id
      join public.course_versions version on version.id = chapter.course_version_id
      join public.courses course on course.id = version.course_id
      join public.course_entitlements entitlement
        on entitlement.course_version_id = version.id
        and entitlement.user_id = (select auth.uid())
        and entitlement.active
        and (entitlement.access_level = 'full_course' or entitlement.chapter_id = chapter.id)
      where target.id = target_lesson_id
        and target.is_published and chapter.is_published and course.is_published
        and version.status = 'published'
        and not exists (
          select 1
          from public.chapters earlier_chapter
          join public.lessons earlier on earlier.chapter_id = earlier_chapter.id
          left join public.user_lesson_progress progress
            on progress.lesson_id = earlier.id and progress.user_id = (select auth.uid())
          where earlier_chapter.course_version_id = version.id
            and earlier_chapter.is_published and earlier.is_published
            and (earlier_chapter.sort_order < chapter.sort_order
              or (earlier_chapter.id = chapter.id and earlier.sort_order < target.sort_order))
            and progress.completed_at is null
        )
    )
  end;
$$;

revoke all on function public.can_read_lesson_in_sequence(uuid) from public, anon;
grant execute on function public.can_read_lesson_in_sequence(uuid) to authenticated;

create policy "Enforce lesson sequence on blocks" on public.lesson_content_blocks
  as restrictive for select to authenticated using (public.can_read_lesson_in_sequence(lesson_id));
create policy "Enforce lesson sequence on reflections" on public.reflection_prompts
  as restrictive for select to authenticated using (public.can_read_lesson_in_sequence(lesson_id));
create policy "Enforce lesson sequence on pause cards" on public.pause_reflect_cards
  as restrictive for select to authenticated using (public.can_read_lesson_in_sequence(lesson_id));
create policy "Enforce lesson sequence on quizzes" on public.quizzes
  as restrictive for select to authenticated using (public.can_read_lesson_in_sequence(lesson_id));
create policy "Enforce lesson sequence on quiz questions" on public.quiz_questions
  as restrictive for select to authenticated using (
    exists (select 1 from public.quizzes q where q.id = quiz_questions.quiz_id and public.can_read_lesson_in_sequence(q.lesson_id))
  );
