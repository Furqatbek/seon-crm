-- New enum values for topic tests (20261224100100_topic_tests.sql). They are
-- added in their own migration because a value cannot be used in the
-- transaction that adds it.

alter type public.points_source add value if not exists 'test';

alter type public.message_type add value if not exists 'test_assigned';
alter type public.message_type add value if not exists 'test_result';
alter type public.message_type add value if not exists 'staff_test_finished';
