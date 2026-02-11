-- Migrate from color string to colorHue integer
-- First, add the new colorHue column with default value
ALTER TABLE `collections` ADD COLUMN `colorHue` integer NOT NULL DEFAULT 0;

-- Map existing color IDs to their hue values
UPDATE `collections` SET `colorHue` = 346 WHERE `color` = 'rose';
UPDATE `collections` SET `colorHue` = 160 WHERE `color` = 'emerald';
UPDATE `collections` SET `colorHue` = 239 WHERE `color` = 'indigo';
UPDATE `collections` SET `colorHue` = 38 WHERE `color` = 'amber';
UPDATE `collections` SET `colorHue` = 199 WHERE `color` = 'sky';
UPDATE `collections` SET `colorHue` = 263 WHERE `color` = 'violet';
UPDATE `collections` SET `colorHue` = 25 WHERE `color` = 'orange';
-- For any custom colors that were stored as "custom:HUE", extract the hue
UPDATE `collections` SET `colorHue` = CAST(SUBSTR(`color`, 8) AS INTEGER) WHERE `color` LIKE 'custom:%';

-- Drop the old color column
ALTER TABLE `collections` DROP COLUMN `color`;
