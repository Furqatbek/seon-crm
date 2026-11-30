-- Whether an SMS really arrived. The SMS service accepts a message first
-- ("sent") and reports the delivery later, by calling the CRM back or when
-- the CRM asks. provider_id is the service's id for the message; for one of
-- a batch it is "<request id>/<its number in the batch>".

alter table public.messages
  add column provider_id text,
  add column delivered_at timestamptz;

create index messages_provider_idx on public.messages (provider_id) where provider_id is not null;
-- SMS sent and not yet known to have arrived: what the delivery check reads.
create index messages_undelivered_idx on public.messages (sent_at)
  where channel = 'sms' and status = 'sent' and delivered_at is null and provider_id is not null;

-- The latest bulk sends, now with how many arrived.
drop function public.bulk_sms_history(integer);

create function public.bulk_sms_history(p_limit integer default 10)
returns table (
  id uuid, created_at timestamptz, template_name text, group_names text[], sender text,
  recipients integer, sent integer, delivered integer, failed integer, waiting integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'Only the owner and managers send bulk SMS' using errcode = '42501';
  end if;
  return query
  select b.id, b.created_at, b.template_name,
         (select array_agg(g.name order by g.name) from public.groups g where g.id = any (b.group_ids)),
         (select p.full_name from public.profiles p where p.id = b.created_by),
         b.recipients,
         (select count(*)::integer from public.messages m where m.broadcast_id = b.id and m.status = 'sent'),
         (select count(*)::integer from public.messages m where m.broadcast_id = b.id and m.status = 'sent' and m.delivered_at is not null),
         (select count(*)::integer from public.messages m where m.broadcast_id = b.id and m.status = 'failed'),
         (select count(*)::integer from public.messages m where m.broadcast_id = b.id and m.status = 'queued')
  from public.sms_broadcasts b
  order by b.created_at desc
  limit least(greatest(coalesce(p_limit, 10), 1), 100);
end;
$$;

revoke execute on function public.bulk_sms_history(integer) from public, anon;
grant execute on function public.bulk_sms_history(integer) to authenticated;
