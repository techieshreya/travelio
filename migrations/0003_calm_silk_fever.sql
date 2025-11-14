CREATE TABLE "share" (
	"id" text PRIMARY KEY NOT NULL,
	"itinerary_id" serial NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"destination" text,
	"days" jsonb NOT NULL,
	"messages" jsonb,
	"map_location" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "share" ADD CONSTRAINT "share_itinerary_id_itinerary_id_fk" FOREIGN KEY ("itinerary_id") REFERENCES "public"."itinerary"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "share" ADD CONSTRAINT "share_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;