-- WhatsApp AI front desk for coaching centres and libraries (server/utils/front-desk.ts).
CREATE TABLE `front_desk_bots` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `code` text NOT NULL,
  `org_id` integer REFERENCES `organizations`(`id`),
  `outreach_lead_id` integer REFERENCES `outreach_leads`(`id`),
  `business_name` text NOT NULL,
  `business_type` text NOT NULL,
  `city` text,
  `sheet` text NOT NULL,
  `source_urls` text,
  `status` text DEFAULT 'draft' NOT NULL,
  `verify_report` text,
  `verified_at` text,
  `samples` text,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL
);
CREATE UNIQUE INDEX `front_desk_bots_code_unique` ON `front_desk_bots` (`code`);
CREATE TABLE `front_desk_chats` (
  `phone` text PRIMARY KEY NOT NULL,
  `bot_id` integer NOT NULL REFERENCES `front_desk_bots`(`id`),
  `started_at` text NOT NULL,
  `last_at` text NOT NULL
);
CREATE TABLE `front_desk_leads` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `bot_id` integer NOT NULL REFERENCES `front_desk_bots`(`id`),
  `phone` text NOT NULL,
  `whatsapp_name` text,
  `name` text,
  `for_whom` text,
  `interest` text,
  `wants_visit` integer DEFAULT 0 NOT NULL,
  `last_question` text,
  `handoff_reason` text,
  `messages` integer DEFAULT 0 NOT NULL,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL
);
CREATE UNIQUE INDEX `front_desk_leads_bot_phone_unique` ON `front_desk_leads` (`bot_id`,`phone`);
