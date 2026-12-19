ALTER TABLE "referrals" ALTER COLUMN "event" SET DEFAULT 'signup';--> statement-breakpoint
ALTER TABLE "referrals" ALTER COLUMN "reward_cents" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "referrals" ADD COLUMN "qualification_reference" text;--> statement-breakpoint
ALTER TABLE "referrals" ADD COLUMN "qualified_at" timestamp;--> statement-breakpoint
ALTER TABLE "referrals" ADD COLUMN "payout_at" timestamp;--> statement-breakpoint
ALTER TABLE "referrals" ADD COLUMN "reversed_at" timestamp;--> statement-breakpoint
ALTER TABLE "wallet_transactions" ADD COLUMN "related_reference" text;--> statement-breakpoint
CREATE UNIQUE INDEX "referrals_referred_user_unique_idx" ON "referrals" USING btree ("referred_user_id") WHERE "referrals"."referred_user_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "referrals_referrer_created_idx" ON "referrals" USING btree ("referrer_id","created_at");--> statement-breakpoint
CREATE INDEX "referrals_status_qualified_idx" ON "referrals" USING btree ("status","qualified_at");