CREATE INDEX `comments_thread_id_created_at_idx` ON `comments` (`thread_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `thread_overrides_thread_id_idx` ON `thread_overrides` (`thread_id`);--> statement-breakpoint
CREATE INDEX `threads_room_slug_last_activity_at_idx` ON `threads` (`room_slug`,`last_activity_at`);--> statement-breakpoint
CREATE INDEX `threads_last_activity_at_idx` ON `threads` (`last_activity_at`);