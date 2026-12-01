-- Owner-chosen reminder schedule. Defaults change every business to: first
-- reminder on the due date (not before it), up to 3, 3 days apart.
ALTER TABLE `organizations` ADD `reminder_start_day` integer DEFAULT 0 NOT NULL;
ALTER TABLE `organizations` ADD `reminder_max_count` integer DEFAULT 3 NOT NULL;
ALTER TABLE `organizations` ADD `reminder_gap_days` integer DEFAULT 3 NOT NULL;
-- Pause automatic fee reminders until this IST date (exclusive); '9999-12-31' = until the owner resumes.
ALTER TABLE `organizations` ADD `reminders_paused_until` text;
-- The owner stopped automatic fee reminders for this member.
ALTER TABLE `members` ADD `reminders_stopped_at` text;
