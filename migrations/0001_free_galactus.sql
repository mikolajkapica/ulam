ALTER TABLE `problems` ADD `sourceUploadId` text REFERENCES uploads(id);--> statement-breakpoint
ALTER TABLE `problems` ADD `sourceFileName` text;