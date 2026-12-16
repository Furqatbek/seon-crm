-- Two more messages to parents (the next migration uses them): a missed
-- lesson, and the notice before the payment day.
alter type public.message_type add value if not exists 'absence';
alter type public.message_type add value if not exists 'payment_upcoming';
