-- Keep the text of each fee reminder so admins can see exactly what members got.
ALTER TABLE `reminder_logs` ADD `body` text;
