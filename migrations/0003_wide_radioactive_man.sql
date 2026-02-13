CREATE TABLE `files` (
	`id` text PRIMARY KEY NOT NULL,
	`sheetId` text NOT NULL,
	`mimeType` text NOT NULL,
	`fileName` text,
	`r2Key` text NOT NULL,
	`retryCount` integer DEFAULT 0 NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`sheetId`) REFERENCES `sheets`(`id`) ON UPDATE no action ON DELETE no action
);
