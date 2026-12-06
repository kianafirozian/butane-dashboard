CREATE TABLE `Category` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`isSystem` BOOLEAN DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `Category_name_key` ON `Category` (`name`);--> statement-breakpoint
CREATE TABLE `Cheque` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`clientId` integer NOT NULL,
	`saleId` integer,
	`amount` BIGINT NOT NULL,
	`dueDate` DATETIME NOT NULL,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`note` text,
	`createdAt` DATETIME NOT NULL,
	FOREIGN KEY (`clientId`) REFERENCES `Client`(`id`) ON UPDATE cascade ON DELETE restrict,
	FOREIGN KEY (`saleId`) REFERENCES `Sale`(`id`) ON UPDATE cascade ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `Client` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`phone2` text,
	`region` text,
	`address` text,
	`tankModelId` integer,
	`tankCapacity` text,
	`note` text,
	`active` BOOLEAN DEFAULT true NOT NULL,
	`createdAt` DATETIME NOT NULL,
	FOREIGN KEY (`tankModelId`) REFERENCES `TankModel`(`id`) ON UPDATE cascade ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `Payment` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`clientId` integer NOT NULL,
	`saleId` integer,
	`amount` BIGINT NOT NULL,
	`method` text DEFAULT 'CASH' NOT NULL,
	`date` DATETIME NOT NULL,
	`note` text,
	FOREIGN KEY (`clientId`) REFERENCES `Client`(`id`) ON UPDATE cascade ON DELETE restrict,
	FOREIGN KEY (`saleId`) REFERENCES `Sale`(`id`) ON UPDATE cascade ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `Product` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`categoryId` integer NOT NULL,
	`tankModelId` integer,
	`salePrice` BIGINT DEFAULT 0 NOT NULL,
	`purchasePrice` BIGINT,
	`stock` integer DEFAULT 0 NOT NULL,
	`lowStock` integer DEFAULT 3 NOT NULL,
	`isService` BOOLEAN DEFAULT false NOT NULL,
	`active` BOOLEAN DEFAULT true NOT NULL,
	`createdAt` DATETIME NOT NULL,
	FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON UPDATE cascade ON DELETE restrict,
	FOREIGN KEY (`tankModelId`) REFERENCES `TankModel`(`id`) ON UPDATE cascade ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `SaleItem` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`saleId` integer NOT NULL,
	`productId` integer,
	`name` text NOT NULL,
	`qty` real DEFAULT 1 NOT NULL,
	`unitPrice` BIGINT DEFAULT 0 NOT NULL,
	`lineTotal` BIGINT DEFAULT 0 NOT NULL,
	FOREIGN KEY (`saleId`) REFERENCES `Sale`(`id`) ON UPDATE cascade ON DELETE cascade,
	FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON UPDATE cascade ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `Sale` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`clientId` integer NOT NULL,
	`userId` integer,
	`type` text NOT NULL,
	`date` DATETIME NOT NULL,
	`gasKg` real,
	`gasRate` BIGINT,
	`total` BIGINT DEFAULT 0 NOT NULL,
	`note` text,
	`status` text,
	FOREIGN KEY (`clientId`) REFERENCES `Client`(`id`) ON UPDATE cascade ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `StockMove` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`productId` integer NOT NULL,
	`qty` integer NOT NULL,
	`note` text,
	`createdAt` DATETIME NOT NULL,
	FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON UPDATE cascade ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `TankModel` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`brand` text,
	`usage` text,
	`capacity` text,
	`note` text
);
--> statement-breakpoint
CREATE TABLE `User` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`phone` text NOT NULL,
	`passwordHash` text NOT NULL,
	`name` text,
	`role` text DEFAULT 'USER' NOT NULL,
	`active` BOOLEAN DEFAULT true NOT NULL,
	`createdAt` DATETIME NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `User_phone_key` ON `User` (`phone`);