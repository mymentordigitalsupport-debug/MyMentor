-- Preserve required payment records and other members' replies when an Auth
-- account is removed. Only the service role may prepare a deletion.
alter table public.payment_requests alter column user_id drop not null;
alter table public.payment_requests drop constraint if exists payment_requests_user_id_fkey;
alter table public.payment_requests add constraint payment_requests_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

alter table public.payment_proofs alter column user_id drop not null;
alter table public.payment_proofs drop constraint if exists payment_proofs_user_id_fkey;
alter table public.payment_proofs add constraint payment_proofs_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

alter table public.threads_entries drop constraint if exists threads_entries_author_id_fkey;
alter table public.threads_entries add constraint threads_entries_author_id_fkey
  foreign key (author_id) references auth.users(id) on delete set null;
alter table public.threads_entries drop constraint if exists threads_entries_one_author;
alter table public.threads_entries add constraint threads_entries_one_author check (
  (author_id is not null) <> (commenter_id is not null)
  or (author_id is null and commenter_id is null and author_name = 'Deleted member')
);

do $$
begin
  if exists (
    select 1 from pg_constraint
    where contype = 'f'
      and confrelid = 'auth.users'::regclass
      and conrelid in (
        'public.payment_requests'::regclass,
        'public.payment_proofs'::regclass,
        'public.threads_entries'::regclass
      )
      and confdeltype = 'c'
  ) then
    raise exception 'Account-deletion migration left a destructive Auth cascade';
  end if;
end;
$$;

create or replace function public.prepare_account_deletion(p_user_id uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  actual_email text;
  guest_id uuid;
begin
  select email into actual_email from auth.users where id = p_user_id for update;
  if not found or coalesce(lower(actual_email), '') <> coalesce(lower(p_email), '') then
    raise exception 'Account does not match deletion request';
  end if;

  -- A failed later Auth deletion can be retried, while portal access is blocked.
  update public.profiles
    set status = 'disabled', updated_at = now()
    where user_id = p_user_id;

  -- Payment totals, references, private proof files, and audit events survive.
  -- Free-text notes and filenames may contain personal details, so clear them.
  update public.payment_audit_log
    set note = null
    where payment_request_id in (
      select id from public.payment_requests where user_id = p_user_id
    );
  update public.payment_proofs
    set user_id = null, original_filename = 'retained-payment-proof'
    where user_id = p_user_id;
  update public.payment_requests
    set user_id = null, user_note = null, admin_note = null, updated_at = now()
    where user_id = p_user_id;

  -- Retain thread structure so other members' replies are not cascaded away.
  update public.threads_entries
    set author_id = null,
        author_name = 'Deleted member',
        is_anonymous = true,
        body = '[Deleted account]',
        media_path = null,
        media_type = null
    where author_id = p_user_id;

  select id into guest_id
    from public.threads_commenters
    where normalized_email = lower(trim(actual_email))
    for update;
  if guest_id is not null then
    update public.threads_entries
      set commenter_id = null,
          author_name = 'Deleted member',
          is_anonymous = true,
          body = '[Deleted account]',
          media_path = null,
          media_type = null
      where commenter_id = guest_id;
    delete from public.threads_commenters where id = guest_id;
  end if;

  delete from public.threads_commenter_verifications
    where normalized_email = lower(trim(actual_email));
  delete from public.threads_comment_bans
    where normalized_email = lower(trim(actual_email));
  delete from public.transactional_email_events
    where lower(recipient_email) = lower(trim(actual_email));
  delete from public.article_reviews where reviewer_id = p_user_id;
  delete from public.article_articles where author_id = p_user_id;
end;
$$;

revoke all on function public.prepare_account_deletion(uuid, text) from public, anon, authenticated;
grant execute on function public.prepare_account_deletion(uuid, text) to service_role;
