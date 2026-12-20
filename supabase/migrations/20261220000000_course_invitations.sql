create table public.course_invitations (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  course_id uuid not null references public.courses(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null check (expires_at > created_at),
  revoked_at timestamptz,
  redeemed_at timestamptz,
  redeemed_by uuid references auth.users(id) on delete set null,
  registration_id uuid unique,
  registration_email_hash bytea,
  registration_expires_at timestamptz
);

create index course_invitations_redeemed_by_idx on public.course_invitations(redeemed_by)
  where redeemed_by is not null;

alter table public.course_invitations enable row level security;
revoke all on public.course_invitations from public, anon, authenticated, service_role;
grant select on public.course_invitations to service_role;

create function public.course_invitation_target() returns uuid
language sql stable set search_path = '' as $$
  select course.id
  from public.courses course
  where course.slug = 'uprooting-drug-abuse' and course.is_published
    and (select count(distinct version.guidance_path) from public.course_versions version
         where version.course_id = course.id and version.status = 'published'
           and version.guidance_path in ('christian', 'religious')) = 2;
$$;

create function public.create_course_invitations(p_token_hashes text[], p_expires_at timestamptz)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  target_id uuid := public.course_invitation_target();
begin
  if target_id is null then raise exception 'Published invitation course and both guidance versions are required'; end if;
  if cardinality(p_token_hashes) is distinct from 16 or p_expires_at is null or p_expires_at <= now() then
    raise exception 'Invitation batch requires 16 hashes and a future expiration';
  end if;
  insert into public.course_invitations (token_hash, course_id, expires_at)
    select hash, target_id, p_expires_at from unnest(p_token_hashes) as entries(hash);
  return 16;
end;
$$;

create function public.course_invitation_is_open(p_token_hash text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.course_invitations
    where token_hash = p_token_hash and course_id = public.course_invitation_target()
      and redeemed_at is null and revoked_at is null and expires_at > now()
  );
$$;

create function public.prepare_course_invitation(p_token_hash text, p_email text, p_registration_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not public.course_invitation_is_open(p_token_hash) then return 'unavailable'; end if;
  if exists (select 1 from auth.users where lower(email) = lower(p_email)) then return 'existing_account'; end if;

  update public.course_invitations
  set registration_id = p_registration_id,
      registration_email_hash = sha256(convert_to(lower(p_email), 'UTF8')),
      registration_expires_at = clock_timestamp() + interval '5 minutes'
  where token_hash = p_token_hash and course_id = public.course_invitation_target()
    and redeemed_at is null and revoked_at is null and expires_at > clock_timestamp()
    and (registration_expires_at is null or registration_expires_at <= clock_timestamp());
  if found then return 'ready'; end if;
  return 'unavailable';
end;
$$;

create function public.release_course_invitation(p_registration_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.course_invitations
  set registration_id = null, registration_email_hash = null, registration_expires_at = null
  where registration_id = p_registration_id and redeemed_at is null;
$$;

create function public.revoke_course_invitations(p_token_hashes text[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  revoked integer;
begin
  update public.course_invitations
  set revoked_at = clock_timestamp(),
      registration_id = null, registration_email_hash = null, registration_expires_at = null
  where token_hash = any(p_token_hashes) and redeemed_at is null and revoked_at is null;
  get diagnostics revoked = row_count;
  return revoked;
end;
$$;

-- Runs only on a new Auth account, in the same transaction as profile creation.
-- The signup marker is issued privately by the server for one email and attempt.
create function public.redeem_course_invitation_on_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  marker text := new.raw_user_meta_data->>'course_invitation_registration';
  target_id uuid := public.course_invitation_target();
  version_count integer;
begin
  if marker is null then return new; end if;
  if marker !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    raise exception 'Invitation is unavailable';
  end if;

  update public.course_invitations
  set redeemed_at = clock_timestamp(), redeemed_by = new.id,
      registration_email_hash = null, registration_expires_at = null
  where registration_id = marker::uuid and course_id = target_id
    and registration_email_hash = sha256(convert_to(lower(new.email), 'UTF8'))
    and registration_expires_at > clock_timestamp() and expires_at > clock_timestamp()
    and revoked_at is null and redeemed_at is null;
  if not found then raise exception 'Invitation is unavailable'; end if;

  with granted as (
    insert into public.course_entitlements (user_id, course_version_id, access_level)
    select new.id, version.id, 'full_course'
    from public.course_versions version
    where version.course_id = target_id and version.status = 'published'
      and version.guidance_path in ('christian', 'religious')
    returning course_version_id
  )
  insert into public.user_course_enrollments (user_id, course_version_id, status, started_at)
    select new.id, course_version_id, 'active', now() from granted;
  get diagnostics version_count = row_count;
  if version_count <> 2 then raise exception 'Invitation course versions are unavailable'; end if;

  update public.profiles set selected_course_id = target_id, display_name = null, username = null
    where user_id = new.id and role = 'user';
  if not found then raise exception 'Invitation profile is unavailable'; end if;
  return new;
end;
$$;

create trigger zz_redeem_course_invitation after insert on auth.users
  for each row when (new.raw_user_meta_data ? 'course_invitation_registration')
  execute function public.redeem_course_invitation_on_signup();

revoke all on function public.course_invitation_target(), public.create_course_invitations(text[], timestamptz),
  public.course_invitation_is_open(text), public.prepare_course_invitation(text, text, uuid),
  public.release_course_invitation(uuid), public.revoke_course_invitations(text[]),
  public.redeem_course_invitation_on_signup() from public, anon, authenticated, service_role;
grant execute on function public.course_invitation_target(), public.create_course_invitations(text[], timestamptz),
  public.course_invitation_is_open(text), public.prepare_course_invitation(text, text, uuid),
  public.release_course_invitation(uuid), public.revoke_course_invitations(text[]) to service_role;
