ALTER TABLE `events` ADD `end_date` text;--> statement-breakpoint
CREATE UNIQUE INDEX `events_ladvId_unique` ON `events` (`ladv_id`);