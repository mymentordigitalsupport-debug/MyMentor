-- Keep the EFT proof state machine and allow only confirmed PayFast transitions.
create or replace function public.enforce_manual_payment_status_transition()
returns trigger
language plpgsql security invoker set search_path = public, pg_temp
as $$
declare
  has_current_proof boolean;
begin
  if new.provider is distinct from old.provider then raise exception 'Payment provider cannot change'; end if;
  if new.status is not distinct from old.status then return new; end if;

  if old.provider = 'payfast' then
    if old.status in ('pending', 'cancelled') and new.status = 'approved'
      and nullif(new.payfast_payment_id, '') is not null then return new; end if;
    if old.status = 'pending' and new.status = 'cancelled' then return new; end if;
    raise exception 'Invalid PayFast status transition from % to %', old.status, new.status;
  end if;

  select exists (
    select 1 from public.payment_proofs proof
    where proof.payment_request_id = old.id and proof.user_id = old.user_id
      and (old.status <> 'needs_resubmission'
        or proof.created_at > coalesce(old.reviewed_at, '-infinity'::timestamptz))
  ) into has_current_proof;
  if old.status in ('pending', 'needs_resubmission') and new.status = 'under_review' then
    if not has_current_proof or new.submitted_at is null then
      raise exception 'Upload a new proof of payment before submitting this EFT request';
    end if;
    return new;
  end if;
  if old.status = 'under_review' and new.status in ('approved', 'rejected', 'needs_resubmission') then
    if not has_current_proof then raise exception 'This EFT request has no valid proof of payment'; end if;
    if new.status in ('rejected', 'needs_resubmission') and nullif(btrim(new.admin_note), '') is null then
      raise exception 'A reviewer reason is required';
    end if;
    return new;
  end if;
  if old.status in ('pending', 'needs_resubmission') and new.status = 'cancelled' then return new; end if;
  raise exception 'Invalid EFT status transition from % to %', old.status, new.status;
end;
$$;
