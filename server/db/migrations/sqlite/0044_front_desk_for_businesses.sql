-- WhatsApp assistant for a MemberBook business (/dashboard/assistant): the facts the owner typed,
-- and on each enquiry the visit time asked for, the Enquiries row it feeds and when the owner was emailed.
ALTER TABLE `front_desk_bots` ADD `owner_facts` text;
ALTER TABLE `front_desk_leads` ADD `visit_time` text;
ALTER TABLE `front_desk_leads` ADD `inquiry_id` integer;
ALTER TABLE `front_desk_leads` ADD `owner_emailed_at` text;
CREATE UNIQUE INDEX IF NOT EXISTS `front_desk_bots_org_unique` ON `front_desk_bots` (`org_id`) WHERE `org_id` IS NOT NULL;
