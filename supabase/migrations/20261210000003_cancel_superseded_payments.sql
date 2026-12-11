-- A delayed PayFast notification can arrive after the member switched to EFT.
-- Close any new unpaid request after the real PayFast payment unlocks access.
create or replace function public.cancel_unpaid_requests_after_payfast()
returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  other_request record;
begin
  if old.provider <> 'payfast' or new.status <> 'approved' or old.status = 'approved' then
    return new;
  end if;
  for other_request in
    select id, status from public.payment_requests
    where user_id = new.user_id and id <> new.id
      and status in ('pending', 'needs_resubmission')
    for update
  loop
    update public.payment_requests
      set status = 'cancelled', admin_note = 'Superseded by confirmed PayFast payment.', updated_at = now()
      where id = other_request.id;
    insert into public.payment_audit_log
      (payment_request_id, action, previous_status, new_status, note)
      values (other_request.id, 'superseded_by_payfast', other_request.status, 'cancelled',
        'Confirmed PayFast payment for this account.');
  end loop;
  return new;
end;
$$;
revoke all on function public.cancel_unpaid_requests_after_payfast() from public, anon, authenticated;
drop trigger if exists cancel_unpaid_requests_after_payfast on public.payment_requests;
create trigger cancel_unpaid_requests_after_payfast
after update of status on public.payment_requests
for each row when (new.provider = 'payfast' and new.status = 'approved')
execute function public.cancel_unpaid_requests_after_payfast();
