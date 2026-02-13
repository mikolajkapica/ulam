PRAGMA foreign_keys=OFF;--> statement-breakpoint
DROP TABLE IF EXISTS `sheets`;--> statement-breakpoint
DROP TABLE IF EXISTS `problems`;--> statement-breakpoint
DROP TABLE IF EXISTS `collections`;--> statement-breakpoint
CREATE TABLE `collections` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`path` text,
	`colorHue` integer NOT NULL,
	`createdAt` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `collections_name_unique` ON `collections` (`name`);--> statement-breakpoint
CREATE TABLE `sheets` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`collectionId` text,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`collectionId`) REFERENCES `collections`(`id`) ON UPDATE no action ON DELETE no action
);--> statement-breakpoint
CREATE TABLE `problems` (
	`id` text PRIMARY KEY NOT NULL,
	`sheetId` text NOT NULL,
	`statement` text NOT NULL,
	`state` text DEFAULT 'normal' NOT NULL,
	`userSolution` text,
	`agentSolution` text,
	`hintSteps` text,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`sheetId`) REFERENCES `sheets`(`id`) ON UPDATE no action ON DELETE no action
);--> statement-breakpoint
PRAGMA foreign_keys=ON;