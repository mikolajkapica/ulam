DROP INDEX `collections_path_unique`;--> statement-breakpoint
ALTER TABLE `collections` ADD COLUMN `userId` text REFERENCES `user`(`id`);--> statement-breakpoint
UPDATE `collections`
SET `userId` = (SELECT `id` FROM `user` ORDER BY `createdAt` LIMIT 1)
WHERE `userId` IS NULL;--> statement-breakpoint
CREATE INDEX `collections_userId_idx` ON `collections` (`userId`);--> statement-breakpoint
CREATE UNIQUE INDEX `collections_userId_path_unique` ON `collections` (`userId`,`path`);--> statement-breakpoint
ALTER TABLE `sheets` ADD COLUMN `userId` text REFERENCES `user`(`id`);--> statement-breakpoint
UPDATE `sheets`
SET `userId` = COALESCE(
	(SELECT `userId` FROM `collections` WHERE `collections`.`id` = `sheets`.`collectionId`),
	(SELECT `id` FROM `user` ORDER BY `createdAt` LIMIT 1)
)
WHERE `userId` IS NULL;--> statement-breakpoint
CREATE INDEX `sheets_userId_idx` ON `sheets` (`userId`);--> statement-breakpoint
CREATE INDEX `sheets_userId_collectionId_idx` ON `sheets` (`userId`,`collectionId`);--> statement-breakpoint
ALTER TABLE `uploads` ADD COLUMN `userId` text REFERENCES `user`(`id`);--> statement-breakpoint
UPDATE `uploads`
SET `userId` = COALESCE(
	(SELECT `userId` FROM `sheets` WHERE `sheets`.`id` = `uploads`.`sheetId`),
	(SELECT `id` FROM `user` ORDER BY `createdAt` LIMIT 1)
)
WHERE `userId` IS NULL;--> statement-breakpoint
CREATE INDEX `uploads_userId_idx` ON `uploads` (`userId`);--> statement-breakpoint
CREATE INDEX `uploads_userId_sheetId_idx` ON `uploads` (`userId`,`sheetId`);--> statement-breakpoint
ALTER TABLE `problems` ADD COLUMN `userId` text REFERENCES `user`(`id`);--> statement-breakpoint
UPDATE `problems`
SET `userId` = COALESCE(
	(SELECT `userId` FROM `sheets` WHERE `sheets`.`id` = `problems`.`sheetId`),
	(SELECT `id` FROM `user` ORDER BY `createdAt` LIMIT 1)
)
WHERE `userId` IS NULL;--> statement-breakpoint
CREATE INDEX `problems_userId_idx` ON `problems` (`userId`);--> statement-breakpoint
CREATE INDEX `problems_userId_sheetId_idx` ON `problems` (`userId`,`sheetId`);
