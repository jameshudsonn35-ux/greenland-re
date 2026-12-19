ALTER TABLE "number_providers" ADD COLUMN "coverage" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "number_providers" ADD COLUMN "cost_from" text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = '200+ countries', "cost_from" = 'Live provider route price' WHERE "slug" = 'pvapins';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = '180+ countries', "cost_from" = 'From $0.10' WHERE "slug" = 'herosms';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = '180+ countries', "cost_from" = 'Varies by route' WHERE "slug" = '5sim';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = '170-250 countries', "cost_from" = 'From $0.05' WHERE "slug" = 'sms-man';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = '60+ countries; 300+ services', "cost_from" = 'From $0.05' WHERE "slug" = 'smspva';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = '150+ countries', "cost_from" = 'From $0.05' WHERE "slug" = 'smspool';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'Mixed non-VoIP and VoIP pools', "cost_from" = 'Varies by pool tier' WHERE "slug" = 'smspool-tier';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = '150+ countries', "cost_from" = 'Budget routes' WHERE "slug" = 'grizzlysms';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = '260+ countries', "cost_from" = 'Budget routes' WHERE "slug" = 'smsbower';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = '60+ countries', "cost_from" = 'From $0.10' WHERE "slug" = 'onlinesim';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'Broad coverage', "cost_from" = 'Usage-based' WHERE "slug" = 'smsbulk';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = '145+ countries', "cost_from" = 'From $0.05' WHERE "slug" = 'virtualsms';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'Not specified', "cost_from" = 'Not specified' WHERE "slug" = 'dualsms';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'Not specified', "cost_from" = 'Reseller price' WHERE "slug" = 'flash-sms';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'Not specified', "cost_from" = 'Not specified' WHERE "slug" = 'kartesim';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'Not specified', "cost_from" = 'Not specified' WHERE "slug" = 'smscash';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'Not specified', "cost_from" = 'Not specified' WHERE "slug" = 'authsms';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'Not specified', "cost_from" = 'Not specified' WHERE "slug" = 'vak-sms';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'Not specified', "cost_from" = 'Not specified' WHERE "slug" = 'smsotp';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'Not specified', "cost_from" = 'Not specified' WHERE "slug" = 'verifyhub-otpkita';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = '210 countries; 195 services', "cost_from" = 'Set own markup' WHERE "slug" = 'turonay';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'Not specified', "cost_from" = 'Wholesale' WHERE "slug" = 'proxnum';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'Not specified', "cost_from" = 'Wholesale' WHERE "slug" = 'numberotp';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'US only; non-VoIP', "cost_from" = 'From $0.25' WHERE "slug" = 'textverified';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'US only; non-VoIP', "cost_from" = 'From $0.10' WHERE "slug" = 'fetchsms';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = '100+ countries; physical SIM rental', "cost_from" = 'From $3.50/week' WHERE "slug" = 'mobilesms-io';--> statement-breakpoint
UPDATE "number_providers" SET "coverage" = 'US', "cost_from" = '$50/month' WHERE "slug" = 'joltsms';