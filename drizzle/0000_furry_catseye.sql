CREATE TABLE `duels` (
	`code` text PRIMARY KEY NOT NULL,
	`map` integer NOT NULL,
	`startAt` integer,
	`expiresAt` integer NOT NULL,
	`leftBy` integer,
	`pilot0` integer NOT NULL,
	`pilot1` integer,
	`auth0` text NOT NULL,
	`auth1` text,
	`seen0` integer NOT NULL,
	`seen1` integer,
	`seq0` integer DEFAULT 0 NOT NULL,
	`seq1` integer DEFAULT 0 NOT NULL,
	`hp0` integer NOT NULL,
	`hp1` integer,
	`bank0` integer NOT NULL,
	`bank1` integer,
	`pose0` text,
	`pose1` text,
	`signal0` text,
	`signal1` text
);
--> statement-breakpoint
CREATE INDEX `duels_expiry` ON `duels` (`expiresAt`);