CREATE TABLE `project_icons` (
	`project_id` integer PRIMARY KEY NOT NULL,
	`png` blob NOT NULL,
	`tinted` integer NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE no action
);
