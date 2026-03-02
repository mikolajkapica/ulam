ALTER TABLE `problems` ADD COLUMN `exerciseKey` text;
ALTER TABLE `problems` ADD COLUMN `orderIndex` integer DEFAULT 0 NOT NULL;
ALTER TABLE `problems` ADD COLUMN `statementStructure` text;
CREATE INDEX `problems_userId_sheetId_orderIndex_idx` ON `problems` (`userId`,`sheetId`,`orderIndex`);
