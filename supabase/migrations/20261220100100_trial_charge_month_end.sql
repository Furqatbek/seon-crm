-- A manager could not enrol with a free-trial-week voucher when the trial
-- ended on the very last day of the month (joined on the 25th of a 31-day
-- month): the fee of the month after, which starts on its first day, was
-- refused. The week may end on the last day as well as run past it.
drop policy charges_insert on public.charges;

create policy charges_insert on public.charges
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (
      (select public.is_owner())
      or ((select public.is_staff()) and (
        (
          type = 'monthly_fee'
          and exists (
            select 1 from public.enrollments e
            where e.id = charges.enrollment_id
              and e.student_id = charges.student_id
              and e.group_id = charges.group_id
              and date_trunc('month', e.joined_on)::date = charges.billing_month
          )
        )
        -- a free trial week that runs into the next month: that month's
        -- reduced fee, written in the same transaction as the enrolment
        or (
          type = 'monthly_fee'
          and is_prorated
          and exists (
            select 1 from public.enrollments e
            where e.id = charges.enrollment_id
              and e.student_id = charges.student_id
              and e.group_id = charges.group_id
              and (date_trunc('month', e.joined_on) + interval '1 month')::date = charges.billing_month
              and e.joined_on + 7 >= charges.billing_month
              and e.created_at = now()
          )
        )
        -- a credit: negative, and the table already requires its note
        or (type = 'adjustment' and amount < 0)
      ))
    )
  );
