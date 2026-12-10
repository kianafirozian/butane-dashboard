CREATE TABLE `LoginAttempt` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`key` text NOT NULL,
	`at` DATETIME NOT NULL
);
--> statement-breakpoint
CREATE INDEX `LoginAttempt_key_at` ON `LoginAttempt` (`key`,`at`);--> statement-breakpoint
ALTER TABLE `User` ADD `sessionVersion` integer DEFAULT 0 NOT NULL;