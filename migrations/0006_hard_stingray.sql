CREATE TABLE `user_settings` (
	`userId` text PRIMARY KEY NOT NULL,
	`themeMode` text DEFAULT 'system' NOT NULL,
	`colorTheme` text DEFAULT 'neutral' NOT NULL,
	`font` text DEFAULT 'instrument-sans' NOT NULL,
	`defaultInputMode` text DEFAULT 'text' NOT NULL,
	`defaultHighlighting` text DEFAULT 'text' NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
