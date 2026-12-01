-- Online joining (membership) form: a business shares /join/<token>; filled forms wait for the owner's OK.
ALTER TABLE `organizations` ADD `join_form_token` text;
ALTER TABLE `organizations` ADD `join_form_settings` text;
CREATE UNIQUE INDEX `organizations_join_form_token_unique` ON `organizations` (`join_form_token`);

CREATE TABLE `join_requests` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `org_id` integer NOT NULL REFERENCES `organizations`(`id`),
  `name` text NOT NULL,
  `phone` text NOT NULL,
  `email` text,
  `gender` text,
  `birth_date` text,
  `address` text,
  `plan_id` integer,
  `start_date` text,
  `goal` text,
  `health` text,
  `health_note` text,
  `emergency_name` text,
  `emergency_relation` text,
  `emergency_phone` text,
  `whatsapp_consent` integer DEFAULT false NOT NULL,
  `rules_accepted_at` text,
  `answers` text,
  `photo_key` text,
  `status` text DEFAULT 'pending' NOT NULL,
  `member_id` integer,
  `handled_at` text,
  `created_at` text NOT NULL
);
CREATE INDEX `join_requests_org_status_idx` ON `join_requests` (`org_id`, `status`, `created_at`);

-- Uses of free tools (downloads, "use online" taps) and online-form milestones. No personal data.
CREATE TABLE `tool_events` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `tool` text NOT NULL,
  `action` text NOT NULL,
  `visitor_id` text,
  `org_id` integer,
  `day` text NOT NULL,
  `created_at` text NOT NULL
);
CREATE INDEX `tool_events_tool_day_idx` ON `tool_events` (`tool`, `day`);
