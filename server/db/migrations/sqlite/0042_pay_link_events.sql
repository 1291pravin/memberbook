-- What a member did on their pay link (/pay/<token>): opened it, tapped to pay by UPI, said they paid.
CREATE TABLE `pay_link_events` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `org_id` integer NOT NULL REFERENCES `organizations`(`id`),
  `link_id` integer NOT NULL REFERENCES `payment_links`(`id`),
  `type` text NOT NULL,
  `detail` text,
  `device` text,
  `created_at` text NOT NULL
);
CREATE INDEX `pay_link_events_link_idx` ON `pay_link_events` (`link_id`, `created_at`);
CREATE INDEX `pay_link_events_org_idx` ON `pay_link_events` (`org_id`, `created_at`);
