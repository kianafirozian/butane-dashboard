ALTER TABLE `Payment` ADD `kind` text DEFAULT 'MANUAL' NOT NULL;--> statement-breakpoint
ALTER TABLE `StockMove` ADD `saleId` integer REFERENCES Sale(id) ON DELETE SET NULL ON UPDATE CASCADE;--> statement-breakpoint
UPDATE `Payment` SET `kind` = 'SETTLEMENT' WHERE `note` = 'تسویه گاز' AND `saleId` IS NOT NULL;--> statement-breakpoint
UPDATE `StockMove` SET `saleId` = CAST(substr(`note`, instr(`note`, '#') + 1) AS INTEGER) WHERE `note` LIKE 'فروش فاکتور #%' AND EXISTS (SELECT 1 FROM `Sale` WHERE `Sale`.`id` = CAST(substr(`StockMove`.`note`, instr(`StockMove`.`note`, '#') + 1) AS INTEGER));--> statement-breakpoint
UPDATE `Payment` SET `amount` = (SELECT `total` FROM `Sale` WHERE `Sale`.`id` = `Payment`.`saleId`) WHERE `kind` = 'SETTLEMENT' AND EXISTS (SELECT 1 FROM `Sale` WHERE `Sale`.`id` = `Payment`.`saleId`);--> statement-breakpoint
DELETE FROM `Payment` WHERE `kind` = 'SETTLEMENT' AND `saleId` IS NOT NULL AND `id` NOT IN (SELECT min(`id`) FROM `Payment` WHERE `kind` = 'SETTLEMENT' AND `saleId` IS NOT NULL GROUP BY `saleId`);--> statement-breakpoint
CREATE UNIQUE INDEX `Payment_settlement_saleId_key` ON `Payment` (`saleId`) WHERE `kind` = 'SETTLEMENT';
