-- Keep the unfinished book material as draft content until the courses are ready.
update public.lessons
set is_published = false
where chapter_id in (
  select ch.id
  from public.chapters ch
  join public.course_versions cv on cv.id = ch.course_version_id
  join public.courses c on c.id = cv.course_id
  where c.slug in ('from-addicts-to-leaders', 'protecting-the-next-generation')
);

update public.chapters
set is_published = false
where course_version_id in (
  select cv.id
  from public.course_versions cv
  join public.courses c on c.id = cv.course_id
  where c.slug in ('from-addicts-to-leaders', 'protecting-the-next-generation')
);
