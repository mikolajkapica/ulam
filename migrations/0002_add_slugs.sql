ALTER TABLE `collections` ADD COLUMN `slug` text NOT NULL DEFAULT '';
--> statement-breakpoint
UPDATE `collections` SET `slug` =
  LOWER(
    REPLACE(
      REPLACE(
        REPLACE(
          REPLACE(
            SUBSTR(`name`, 1, 255),
            ' ', '-'
          ),
          '_', '-'
        ),
        '&', 'and'
      ),
      '''', ''
    )
  );
--> statement-breakpoint
CREATE UNIQUE INDEX `collections_slug_unique` ON `collections`(`slug`);
--> statement-breakpoint
CREATE UNIQUE INDEX `collections_name_unique` ON `collections`(`name`);
--> statement-breakpoint
ALTER TABLE `sheets` ADD COLUMN `slug` text NOT NULL DEFAULT '';
--> statement-breakpoint
UPDATE `sheets` SET `slug` =
  LOWER(
    REPLACE(
      REPLACE(
        REPLACE(
          REPLACE(
            SUBSTR(`name`, 1, 255),
            ' ', '-'
          ),
          '_', '-'
        ),
        '&', 'and'
      ),
      '''', ''
    )
  );
