-- Per-member checks ("does this member have a fee period?") look up member_subscriptions
-- by member_id alone. The only index started with org_id, so each check scanned the whole
-- table once per member: ~90% of all D1 rows read (owner Home, health watch). See PR notes.
CREATE INDEX IF NOT EXISTS `member_subscriptions_member_idx` ON `member_subscriptions` (`member_id`);
