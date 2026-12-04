-- Errors real people hit (server 5xx + browser errors), read by the daily health watch.
CREATE TABLE `app_errors` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `source` text NOT NULL,
  `status` integer,
  `method` text,
  `path` text NOT NULL,
  `message` text NOT NULL,
  `detail` text,
  `org_id` integer,
  `device` text,
  `created_at` text NOT NULL
);
CREATE INDEX `app_errors_created_idx` ON `app_errors` (`created_at`);
