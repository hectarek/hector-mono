ALTER TABLE "grocery_cleanups" ALTER COLUMN "answer" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "grocery_cleanups" ALTER COLUMN "after" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "grocery_cleanups" ADD COLUMN "outcome" text DEFAULT 'applied' NOT NULL;--> statement-breakpoint
ALTER TABLE "grocery_items" DROP COLUMN "source_note";--> statement-breakpoint
ALTER TABLE "grocery_cleanups" ADD CONSTRAINT "grocery_cleanups_outcome_check" CHECK ("grocery_cleanups"."outcome" in ('applied', 'list-changed', 'no-answer', 'budget-paused', 'service-unavailable'));