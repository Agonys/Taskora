CREATE TABLE `upload_limits` (
	`project_id` integer PRIMARY KEY NOT NULL,
	`max_file_bytes` integer NOT NULL,
	`uploads_per_window` integer NOT NULL,
	`max_files_per_ticket` integer NOT NULL,
	`max_storage_bytes` integer NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE no action
);
