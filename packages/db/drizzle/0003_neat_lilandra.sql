CREATE INDEX `Cheque_clientId_idx` ON `Cheque` (`clientId`);--> statement-breakpoint
CREATE INDEX `Cheque_saleId_idx` ON `Cheque` (`saleId`);--> statement-breakpoint
CREATE INDEX `Cheque_status_dueDate_idx` ON `Cheque` (`status`,`dueDate`);--> statement-breakpoint
CREATE INDEX `Payment_clientId_idx` ON `Payment` (`clientId`);--> statement-breakpoint
CREATE INDEX `Payment_saleId_idx` ON `Payment` (`saleId`);--> statement-breakpoint
CREATE INDEX `SaleItem_saleId_idx` ON `SaleItem` (`saleId`);--> statement-breakpoint
CREATE INDEX `Sale_clientId_idx` ON `Sale` (`clientId`);--> statement-breakpoint
CREATE INDEX `Sale_date_idx` ON `Sale` (`date`);--> statement-breakpoint
CREATE INDEX `Sale_type_status_idx` ON `Sale` (`type`,`status`);--> statement-breakpoint
CREATE INDEX `StockMove_productId_idx` ON `StockMove` (`productId`);--> statement-breakpoint
CREATE INDEX `StockMove_saleId_idx` ON `StockMove` (`saleId`);