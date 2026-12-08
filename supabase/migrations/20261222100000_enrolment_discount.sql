-- Changing an enrolment's discount after the student has joined.
-- docs/SPEC.md → "Business rules → Changing a discount".
--
-- The owner and managers can add, change or remove the discount of an active
-- enrolment at any time. The monthly fees already written for the current
-- billing month and later ones are recalculated in the same transaction:
--   full month        fee − discount
--   prorated          (fee − discount) × lessons counted ÷ lessons in the month
--   with a voucher    the same, then the voucher is taken off again
--   custom amount     typed by hand at enrolment: left as it is
-- Earlier months stay as they were billed. Each charge keeps the fee it was
-- billed with (base_amount), so a later fee change does not leak into it.
--
-- This is the one edit of a charge besides archiving. Nobody can make it from
-- the API: people hold no update right on these columns, and the guard lets
-- the change through only inside set_enrolment_discount().

-- What a monthly fee comes to under another discount. by_hand: the amount was
-- typed at enrolment and is returned unchanged. Internal.
create function public.charge_under_discount(p_charge public.charges, p_kind text, p_value bigint)
returns table (discount_amount bigint, amount bigint, by_hand boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.vouchers;
  discount bigint;
  after_discount bigint;
  before_voucher bigint;
begin
  if p_charge.note is not null then
    select * into v from public.vouchers x
    where x.enrollment_id = p_charge.enrollment_id and p_charge.note = 'Voucher ' || x.code;
    if v.id is null then
      return query select p_charge.discount_amount, p_charge.amount, true;
      return;
    end if;
  end if;

  discount := public.discount_amount(p_charge.base_amount, p_kind, p_value);
  after_discount := p_charge.base_amount - discount;
  before_voucher := case
    when p_charge.is_prorated and coalesce(p_charge.lessons_in_month, 0) > 0
      then public.round_to_thousand(after_discount * coalesce(p_charge.lessons_counted, 0), p_charge.lessons_in_month)
    -- Joined with no lessons left in the month: nothing was charged, and nothing is now.
    when p_charge.lessons_counted = 0 and p_charge.amount = 0 and p_charge.discount_amount < p_charge.base_amount
      then 0
    else after_discount
  end;

  return query select
    discount,
    case
      when v.id is not null and v.type <> 'trial_week'
        then before_voucher - public.voucher_discount(before_voucher, v.type, v.value)
      else before_voucher
    end,
    false;
end;
$$;

revoke execute on function public.charge_under_discount(public.charges, text, bigint) from public, anon, authenticated;

create function public.check_discount(p_kind text, p_value bigint)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_kind is null and p_value is null then
    return;
  end if;
  if (p_kind = 'percent' and p_value between 1 and 100) or (p_kind = 'amount' and p_value > 0) then
    return;
  end if;
  raise exception 'Invalid discount' using errcode = '22023';
end;
$$;

-- The charges a new discount would touch, for the sheet's preview and for
-- set_enrolment_discount() itself: this month's and later monthly fees.
create function public.preview_enrolment_discount(p_enrollment_id uuid, p_kind text default null, p_value bigint default null)
returns table (charge_id uuid, billing_month date, old_amount bigint, new_discount_amount bigint, new_amount bigint, by_hand boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'Only the owner and managers change a discount' using errcode = '42501';
  end if;
  perform public.check_discount(p_kind, p_value);

  return query
  select c.id, c.billing_month, c.amount, n.discount_amount, n.amount, n.by_hand
  from public.charges c
  cross join lateral public.charge_under_discount(c, p_kind, p_value) n
  where c.enrollment_id = p_enrollment_id
    and c.type = 'monthly_fee'
    and c.archived_at is null
    and c.billing_month >= date_trunc('month', public.tashkent_today())::date
  order by c.billing_month;
end;
$$;

revoke execute on function public.preview_enrolment_discount(uuid, text, bigint) from public, anon;
grant execute on function public.preview_enrolment_discount(uuid, text, bigint) to authenticated;

-- A charge is still never edited by people. The discount change below is the
-- one exception, and it touches the two amounts only.
create or replace function public.guard_charge_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (to_jsonb(new) - 'archived_at') is not distinct from (to_jsonb(old) - 'archived_at') then
    return new;
  end if;
  if coalesce(current_setting('seon.discount_change', true), '') = 'on'
    and (to_jsonb(new) - 'discount_amount' - 'amount') = (to_jsonb(old) - 'discount_amount' - 'amount')
  then
    return new;
  end if;
  raise exception 'A charge cannot be edited' using errcode = 'EA001';
end;
$$;

-- Sets (or, with nulls, removes) the discount and recalculates the charges
-- preview_enrolment_discount() lists. Returns how many charges changed.
create function public.set_enrolment_discount(p_enrollment_id uuid, p_kind text default null, p_value bigint default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  if not public.is_staff() then
    raise exception 'Only the owner and managers change a discount' using errcode = '42501';
  end if;
  perform public.check_discount(p_kind, p_value);

  -- One change at a time per enrolment.
  perform 1 from public.enrollments e where e.id = p_enrollment_id and e.status = 'active' for update;
  if not found then
    raise exception 'Enrolment not found' using errcode = 'P0002';
  end if;

  update public.enrollments set discount_kind = p_kind, discount_value = p_value where id = p_enrollment_id;

  perform set_config('seon.discount_change', 'on', true);
  update public.charges c
  set discount_amount = p.new_discount_amount, amount = p.new_amount
  from public.preview_enrolment_discount(p_enrollment_id, p_kind, p_value) p
  where c.id = p.charge_id
    and not p.by_hand
    and (c.discount_amount, c.amount) is distinct from (p.new_discount_amount, p.new_amount);
  get diagnostics changed = row_count;
  perform set_config('seon.discount_change', 'off', true);

  return changed;
end;
$$;

revoke execute on function public.set_enrolment_discount(uuid, text, bigint) from public, anon;
grant execute on function public.set_enrolment_discount(uuid, text, bigint) to authenticated;
