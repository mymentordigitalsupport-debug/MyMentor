-- Reject progress for unavailable lessons or incomplete earlier lessons and chapters.
create or replace function public.validate_sequential_lesson_progress()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  current_chapter_id uuid;
  current_version_id uuid;
  current_chapter_order integer;
  current_lesson_order integer;
begin
  if new.status not in ('in_progress', 'completed') and new.completed_at is null then
    return new;
  end if;

  select chapter.id, chapter.course_version_id, chapter.sort_order, lesson.sort_order
    into current_chapter_id, current_version_id, current_chapter_order, current_lesson_order
  from public.lessons lesson
  join public.chapters chapter on chapter.id = lesson.chapter_id
  where lesson.id = new.lesson_id and lesson.is_published and chapter.is_published;

  if not found then
    raise exception 'Lesson is unavailable';
  end if;

  if exists (
    select 1
    from public.chapters prerequisite_chapter
    join public.lessons prerequisite on prerequisite.chapter_id = prerequisite_chapter.id
    left join public.user_lesson_progress progress
      on progress.lesson_id = prerequisite.id and progress.user_id = new.user_id
    where prerequisite_chapter.course_version_id = current_version_id
      and prerequisite_chapter.is_published and prerequisite.is_published
      and (prerequisite_chapter.sort_order < current_chapter_order
        or (prerequisite_chapter.id = current_chapter_id and prerequisite.sort_order < current_lesson_order))
      and progress.completed_at is null
  ) then
    raise exception 'Complete previous lessons before continuing';
  end if;

  return new;
end;
$$;

create or replace trigger validate_sequential_lesson_progress
before insert or update on public.user_lesson_progress
for each row execute function public.validate_sequential_lesson_progress();
