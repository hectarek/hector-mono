CREATE TABLE "grocery_cleanups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"space_id" uuid NOT NULL,
	"space_type" text DEFAULT 'meal-plan' NOT NULL,
	"user_id" uuid NOT NULL,
	"model" text NOT NULL,
	"instructions_version" text NOT NULL,
	"input_tokens" integer,
	"output_tokens" integer,
	"duration_ms" integer NOT NULL,
	"request" jsonb NOT NULL,
	"answer" jsonb NOT NULL,
	"before" jsonb NOT NULL,
	"after" jsonb NOT NULL,
	"undone_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "grocery_cleanups_space_type_check" CHECK ("grocery_cleanups"."space_type" = 'meal-plan')
);
--> statement-breakpoint
ALTER TABLE "ingredients" ADD COLUMN "same_as_id" uuid;--> statement-breakpoint
ALTER TABLE "ingredients" ADD COLUMN "shopping_unit" text;--> statement-breakpoint
ALTER TABLE "ingredients" ADD COLUMN "conversions" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "grocery_cleanups" ADD CONSTRAINT "grocery_cleanups_space_id_space_type_spaces_id_type_fk" FOREIGN KEY ("space_id","space_type") REFERENCES "public"."spaces"("id","type") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "grocery_cleanups_space_time_idx" ON "grocery_cleanups" USING btree ("space_id","created_at");--> statement-breakpoint
ALTER TABLE "ingredients" ADD CONSTRAINT "ingredients_same_as_id_ingredients_id_fk" FOREIGN KEY ("same_as_id") REFERENCES "public"."ingredients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ingredients_same_as_idx" ON "ingredients" USING btree ("same_as_id");--> statement-breakpoint
ALTER TABLE "ingredients" ADD CONSTRAINT "ingredients_shopping_unit_check" CHECK ("ingredients"."shopping_unit" in ('tsp', 'tbsp', 'cup', 'pint', 'fl-oz', 'oz', 'lb', 'g', 'kg', 'ml', 'l', 'pinch', 'dash', 'clove', 'sprig', 'stalk', 'can', 'bunch', 'slice', 'stick', 'head', 'package', 'each'));--> statement-breakpoint
ALTER TABLE "ingredients" ADD CONSTRAINT "ingredients_same_as_check" CHECK ("ingredients"."same_as_id" <> "ingredients"."id");