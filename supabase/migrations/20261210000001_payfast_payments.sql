-- PayFast checkout shares the existing payment ledger and entitlement model.
alter table public.payment_requests add column if not exists provider text not null default 'eft';
alter table public.payment_requests add column if not exists payfast_payment_id text;
alter table public.payment_requests drop constraint if exists payment_requests_provider_check;
alter table public.payment_requests add constraint payment_requests_provider_check
  check (provider in ('eft', 'payfast'));
create unique index if not exists payment_requests_payfast_payment_id_key
  on public.payment_requests (payfast_payment_id) where payfast_payment_id is not null;

-- A member cannot forge or change a PayFast order through the Data API.
drop policy if exists "Members create own payment requests" on public.payment_requests;
create policy "Members create own payment requests" on public.payment_requests
  for insert to authenticated with check (
    (select auth.uid()) = user_id and provider = 'eft' and payfast_payment_id is null
    and status = 'pending' and exists (
      select 1 from public.payment_products p
      where p.code = payment_requests.product_code and p.is_active
        and p.amount_cents = payment_requests.amount_cents
        and ((p.access_level = 'full_course' and payment_requests.chapter_id is null)
          or (p.access_level = 'chapter_1' and exists (
            select 1 from public.chapters c where c.id = payment_requests.chapter_id
              and c.course_version_id = payment_requests.course_version_id
          )))
    ) and exists (select 1 from public.course_versions cv where cv.id = payment_requests.course_version_id)
  );
drop policy if exists "Members update own pending payment requests" on public.payment_requests;
create policy "Members update own pending payment requests" on public.payment_requests
  for update to authenticated using (
    (select auth.uid()) = user_id and provider = 'eft' and status in ('pending', 'needs_resubmission')
  ) with check (
    (select auth.uid()) = user_id and provider = 'eft'
    and status in ('pending', 'needs_resubmission', 'under_review')
  );

drop policy if exists "Members upload own payment proofs" on public.payment_proofs;
create policy "Members upload own payment proofs" on public.payment_proofs
  for insert to authenticated with check (
    (select auth.uid()) = user_id and exists (
      select 1 from public.payment_requests p
      where p.id = payment_proofs.payment_request_id and p.user_id = (select auth.uid())
        and p.provider = 'eft' and p.status in ('pending', 'needs_resubmission')
    )
  );

create or replace function public.record_payfast_notification(
  p_payment_id uuid,
  p_payfast_payment_id text,
  p_amount_cents integer,
  p_status text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  payment_row public.payment_requests;
  product_row public.payment_products;
  now_value timestamptz := now();
begin
  if p_status not in ('COMPLETE', 'CANCELLED') then raise exception 'Invalid PayFast status'; end if;
  if p_payfast_payment_id !~ '^[0-9]{1,30}$' then raise exception 'Invalid PayFast payment ID'; end if;
  select * into payment_row from public.payment_requests where id = p_payment_id for update;
  if not found or payment_row.provider <> 'payfast' then raise exception 'PayFast order not found'; end if;
  if payment_row.amount_cents <> p_amount_cents then raise exception 'PayFast amount mismatch'; end if;
  if payment_row.user_id is null then raise exception 'PayFast account was deleted'; end if;
  if payment_row.payfast_payment_id is not null and payment_row.payfast_payment_id <> p_payfast_payment_id then
    raise exception 'PayFast transaction mismatch';
  end if;

  if payment_row.status = 'approved' then
    if p_status = 'COMPLETE' and payment_row.payfast_payment_id = p_payfast_payment_id then
      return jsonb_build_object('changed', false, 'status', 'approved');
    end if;
    raise exception 'PayFast order already completed';
  end if;

  if p_status = 'CANCELLED' then
    if payment_row.status = 'cancelled' then return jsonb_build_object('changed', false, 'status', 'cancelled'); end if;
    if payment_row.status <> 'pending' then raise exception 'PayFast order cannot be cancelled'; end if;
    update public.payment_requests set status = 'cancelled', payfast_payment_id = p_payfast_payment_id,
      updated_at = now_value where id = payment_row.id;
    insert into public.payment_audit_log (payment_request_id, action, previous_status, new_status)
      values (payment_row.id, 'payfast_cancelled', payment_row.status, 'cancelled');
    return jsonb_build_object('changed', true, 'status', 'cancelled');
  end if;

  -- A notification may arrive after the member returned to the site or
  -- cancelled the local request. A real completed payment still grants access.
  if payment_row.status not in ('pending', 'cancelled') then raise exception 'PayFast order cannot be completed'; end if;
  select * into product_row from public.payment_products where code = payment_row.product_code;
  if not found then raise exception 'Payment product missing'; end if;
  if product_row.access_level = 'full_course' then
    update public.course_entitlements set active = true, payment_request_id = payment_row.id,
      granted_at = now_value
      where user_id = payment_row.user_id and course_version_id = payment_row.course_version_id
        and access_level = 'full_course' and chapter_id is null;
    if not found then
      insert into public.course_entitlements
        (user_id, course_version_id, chapter_id, access_level, payment_request_id, active)
        values (payment_row.user_id, payment_row.course_version_id, null, 'full_course', payment_row.id, true);
    end if;
  else
    if payment_row.chapter_id is null then raise exception 'Chapter 1 is missing'; end if;
    insert into public.course_entitlements
      (user_id, course_version_id, chapter_id, access_level, payment_request_id, active)
      values (payment_row.user_id, payment_row.course_version_id, payment_row.chapter_id, 'chapter_1', payment_row.id, true)
      on conflict (user_id, course_version_id, chapter_id, access_level)
      do update set active = true, payment_request_id = excluded.payment_request_id, granted_at = now_value;
  end if;
  insert into public.user_course_enrollments (user_id, course_version_id, status, started_at)
    values (payment_row.user_id, payment_row.course_version_id, 'active', now_value)
    on conflict (user_id, course_version_id) do update set status = 'active';
  update public.payment_requests set status = 'approved', payfast_payment_id = p_payfast_payment_id,
    submitted_at = now_value, reviewed_at = now_value, updated_at = now_value,
    admin_note = 'Confirmed by PayFast notification.' where id = payment_row.id;
  insert into public.payment_audit_log (payment_request_id, action, previous_status, new_status)
    values (payment_row.id, 'payfast_complete', payment_row.status, 'approved');
  return jsonb_build_object('changed', true, 'status', 'approved');
end;
$$;
revoke all on function public.record_payfast_notification(uuid, text, integer, text) from public, anon, authenticated;
grant execute on function public.record_payfast_notification(uuid, text, integer, text) to service_role;
