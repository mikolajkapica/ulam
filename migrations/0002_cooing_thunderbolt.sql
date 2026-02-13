PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_collections` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`path` text NOT NULL,
	`colorHue` integer NOT NULL,
	`createdAt` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_collections`("id", "name", "path", "colorHue", "createdAt") SELECT "id", "name", "path", "colorHue", "createdAt" FROM `collections`;--> statement-breakpoint
DROP TABLE `collections`;--> statement-breakpoint
ALTER TABLE `__new_collections` RENAME TO `collections`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `collections_name_unique` ON `collections` (`name`);--> statement-breakpoint
CREATE TABLE `__new_problems` (
	`id` text PRIMARY KEY NOT NULL,
	`sheetId` text NOT NULL,
	`statement` text NOT NULL,
	`state` text NOT NULL,
	`errorMessage` text,
	`userSolution` text,
	`agentSolution` text,
	`hintSteps` text,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`sheetId`) REFERENCES `sheets`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_problems`("id", "sheetId", "statement", "state", "errorMessage", "userSolution", "agentSolution", "hintSteps", "createdAt") SELECT "id", "sheetId", "statement", "state", "errorMessage", "userSolution", "agentSolution", "hintSteps", "createdAt" FROM `problems`;--> statement-breakpoint
DROP TABLE `problems`;--> statement-breakpoint
ALTER TABLE `__new_problems` RENAME TO `problems`;--> statement-breakpoint
ALTER TABLE `sheets` ADD `state` text NOT NULL;--> statement-breakpoint
ALTER TABLE `sheets` ADD `errorMessage` text;