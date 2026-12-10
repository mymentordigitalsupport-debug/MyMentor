-- The two unfinished books remain available as resources, not as courses.
update public.course_versions
set status = 'draft'
where course_id in (
  select id from public.courses
  where slug in ('from-addicts-to-leaders', 'protecting-the-next-generation')
);

update public.courses
set is_published = false
where slug in ('from-addicts-to-leaders', 'protecting-the-next-generation');
