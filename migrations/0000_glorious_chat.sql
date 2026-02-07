CREATE TABLE `sheets` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`createdAt` integer NOT NULL
);
--> statement-breakpoint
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
);
