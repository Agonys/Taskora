CREATE TABLE `token_projects` (
	`token_id` integer NOT NULL,
	`project_id` integer NOT NULL,
	PRIMARY KEY(`token_id`, `project_id`),
	FOREIGN KEY (`token_id`) REFERENCES `tokens`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `tokens` ADD `all_projects` integer DEFAULT false NOT NULL;
--> statement-breakpoint
-- Tokens made before access could be chosen keep reaching every project.
UPDATE `tokens` SET `all_projects` = true;
