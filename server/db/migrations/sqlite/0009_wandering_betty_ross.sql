ALTER TABLE `notification_deliveries` ADD `attempts` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `notification_deliveries` ADD `last_attempt_at` integer;--> statement-breakpoint
CREATE INDEX `notification_deliveries_status_idx` ON `notification_deliveries` (`status`);--> statement-breakpoint
CREATE INDEX `notification_deliveries_job_id_idx` ON `notification_deliveries` (`job_id`);--> statement-breakpoint
CREATE INDEX `notification_jobs_status_idx` ON `notification_jobs` (`status`);