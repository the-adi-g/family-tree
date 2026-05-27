DROP TABLE IF EXISTS "verificationToken";
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "access_requests" (
	"email" text PRIMARY KEY NOT NULL,
	"name" text,
	"image" text,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL
);
