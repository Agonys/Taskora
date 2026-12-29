CREATE TABLE `labels` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`project_id` integer NOT NULL,
	`name` text NOT NULL,
	`color` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `labels_project_name` ON `labels` (`project_id`,`name`);--> statement-breakpoint
CREATE TABLE `ticket_labels` (
	`ticket_id` integer NOT NULL,
	`label_id` integer NOT NULL,
	PRIMARY KEY(`ticket_id`, `label_id`),
	FOREIGN KEY (`ticket_id`) REFERENCES `tickets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`label_id`) REFERENCES `labels`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ticket_labels_label` ON `ticket_labels` (`label_id`);
--> statement-breakpoint
-- Every label on a ticket becomes a label of its project, spelled as it was, with a color in turn.
INSERT INTO `labels` (`project_id`, `name`, `color`)
SELECT `project_id`, `name`,
	CASE (row_number() OVER (PARTITION BY `project_id` ORDER BY `name`) - 1) % 7
		WHEN 0 THEN 'violet'
		WHEN 1 THEN 'teal'
		WHEN 2 THEN 'green'
		WHEN 3 THEN 'red'
		WHEN 4 THEN 'amber'
		WHEN 5 THEN 'orange'
		ELSE 'pink'
	END
FROM (
	SELECT DISTINCT `tickets`.`project_id` AS `project_id`, `each`.`value` AS `name`
	FROM `tickets`, json_each(`tickets`.`labels`) AS `each`
);--> statement-breakpoint
INSERT INTO `ticket_labels` (`ticket_id`, `label_id`)
SELECT DISTINCT `tickets`.`id`, `labels`.`id`
FROM `tickets`, json_each(`tickets`.`labels`) AS `each`
INNER JOIN `labels`
	ON `labels`.`project_id` = `tickets`.`project_id` AND `labels`.`name` = `each`.`value`;--> statement-breakpoint
ALTER TABLE `tickets` DROP COLUMN `labels`;