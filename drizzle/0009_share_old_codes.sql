CREATE TABLE `share_old_codes` (
	`code` varchar(40) NOT NULL,
	`share_id` bigint NOT NULL,
	CONSTRAINT `share_old_codes_code` PRIMARY KEY(`code`)
);
--> statement-breakpoint
ALTER TABLE `share_old_codes` ADD CONSTRAINT `share_old_codes_share_id_shares_id_fk` FOREIGN KEY (`share_id`) REFERENCES `shares`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `share_old_codes_share_idx` ON `share_old_codes` (`share_id`);