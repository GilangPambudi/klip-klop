CREATE TABLE `announcement_recipients` (
	`announcement_id` int NOT NULL,
	`user_id` varchar(80) NOT NULL,
	`read_at` datetime,
	CONSTRAINT `announcement_recipients_announcement_id_user_id_pk` PRIMARY KEY(`announcement_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `announcements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(100) NOT NULL,
	`body` varchar(1000) NOT NULL DEFAULT '',
	`user_id` varchar(80),
	`credits` int NOT NULL DEFAULT 0,
	`created_at` datetime NOT NULL,
	`expires_at` datetime,
	CONSTRAINT `announcements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `downloads` ADD `height` int;--> statement-breakpoint
ALTER TABLE `downloads` ADD `file_downloads` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `announcement_recipients` ADD CONSTRAINT `announcement_recipients_announcement_fk` FOREIGN KEY (`announcement_id`) REFERENCES `announcements`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `announcement_recipients` ADD CONSTRAINT `announcement_recipients_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `announcements` ADD CONSTRAINT `announcements_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;