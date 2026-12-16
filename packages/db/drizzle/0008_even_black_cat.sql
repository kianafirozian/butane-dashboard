CREATE TABLE `GasProvider` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`active` BOOLEAN DEFAULT true NOT NULL,
	`createdAt` DATETIME NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `GasProvider_name_key` ON `GasProvider` (`name`);--> statement-breakpoint
ALTER TABLE `Sale` ADD `gasProviderId` integer REFERENCES GasProvider(id);--> statement-breakpoint
CREATE INDEX `Sale_gasProviderId_idx` ON `Sale` (`gasProviderId`);