CREATE TABLE `calendar_subscriptions` (
	`user_id` integer PRIMARY KEY NOT NULL,
	`token` text NOT NULL,
	`competition` text NOT NULL,
	`training` text NOT NULL,
	`social` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `calendar_subscriptions_token_unique` ON `calendar_subscriptions` (`token`);