-- AI review helper (/review/<token>): owner settings as JSON (off, own chips). Null = helper on.
ALTER TABLE `organizations` ADD `review_helper` text;
