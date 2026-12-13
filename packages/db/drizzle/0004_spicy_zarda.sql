CREATE TABLE `AuditLog` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` DATETIME NOT NULL,
	`userId` integer,
	`action` text NOT NULL,
	`entityId` integer,
	`detail` text,
	FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON UPDATE cascade ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `AuditLog_at_idx` ON `AuditLog` (`at`);--> statement-breakpoint
ALTER TABLE `Payment` ADD `userId` integer REFERENCES User(id) ON DELETE SET NULL ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE `Payment` ADD `createdAt` DATETIME;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `Payment_settlement_saleId_key` ON `Payment` (`saleId`) WHERE kind = 'SETTLEMENT';