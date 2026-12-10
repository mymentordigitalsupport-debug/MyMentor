-- Direct Auth deletion must not cascade payment history or other users' replies.
-- Clean email-linked operational records even when Auth is removed elsewhere.
create or replace function public.guard_and_scrub_auth_deletion()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  account_email text := lower(trim(coalesce(old.email, '')));
begin
  if exists (select 1 from public.payment_requests where user_id = old.id)
    or exists (select 1 from public.payment_proofs where user_id = old.id)
    or exists (select 1 from public.threads_entries where author_id = old.id)
    or exists (select 1 from public.article_articles where author_id = old.id)
    or exists (select 1 from public.article_reviews where reviewer_id = old.id)
    or (account_email <> '' and exists (
      select 1 from public.threads_commenters commenter where commenter.normalized_email = account_email
    ))
  then
    raise exception 'Prepare account deletion before removing Auth user';
  end if;

  delete from public.transactional_email_events
    where (account_email <> '' and (
      lower(recipient_email) = account_email
      or strpos(lower(payload::text), account_email) > 0
      or strpos(lower(event_key), account_email) > 0
      or strpos(lower(coalesce(last_error, '')), account_email) > 0
    ))
    or strpos(payload::text, old.id::text) > 0
    or strpos(event_key, old.id::text) > 0;

  delete from public.security_rate_limits
    where strpos(bucket, old.id::text) > 0
      or (account_email <> '' and strpos(lower(bucket), account_email) > 0);

  return old;
end;
$$;

revoke all on function public.guard_and_scrub_auth_deletion() from public, anon, authenticated;
drop trigger if exists guard_and_scrub_auth_deletion on auth.users;
create trigger guard_and_scrub_auth_deletion
before delete on auth.users
for each row execute function public.guard_and_scrub_auth_deletion();
