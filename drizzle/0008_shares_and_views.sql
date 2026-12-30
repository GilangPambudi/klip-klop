CREATE TABLE `share_views` (
	`share_id` bigint NOT NULL,
	`ip_hash` varchar(64) NOT NULL,
	`seen_at` datetime NOT NULL,
	CONSTRAINT `share_views_share_id_ip_hash_pk` PRIMARY KEY(`share_id`,`ip_hash`)
);
--> statement-breakpoint
CREATE TABLE `shares` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`code` varchar(40) NOT NULL,
	`active_code` varchar(40),
	`user_id` varchar(80) NOT NULL,
	`download_token` varchar(24) NOT NULL,
	`title` varchar(200) NOT NULL,
	`storage_key` varchar(24) NOT NULL,
	`size` bigint NOT NULL DEFAULT 0,
	`sha256` varchar(64) NOT NULL DEFAULT '',
	`duration_ms` int NOT NULL DEFAULT 0,
	`width` int NOT NULL DEFAULT 0,
	`height` int NOT NULL DEFAULT 0,
	`allow_download` boolean NOT NULL DEFAULT true,
	`views` int NOT NULL DEFAULT 0,
	`status` varchar(10) NOT NULL,
	`purge_pending` boolean NOT NULL DEFAULT false,
	`created_at` datetime NOT NULL,
	`expires_at` datetime,
	`ended_at` datetime,
	CONSTRAINT `shares_id` PRIMARY KEY(`id`),
	CONSTRAINT `shares_active_code_unique` UNIQUE(`active_code`),
	CONSTRAINT `shares_storage_key_unique` UNIQUE(`storage_key`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `can_share` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `shares` ADD CONSTRAINT `shares_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `share_views_seen_idx` ON `share_views` (`seen_at`);--> statement-breakpoint
CREATE INDEX `shares_user_idx` ON `shares` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `shares_status_idx` ON `shares` (`status`,`expires_at`);--> statement-breakpoint
CREATE INDEX `shares_download_idx` ON `shares` (`download_token`);