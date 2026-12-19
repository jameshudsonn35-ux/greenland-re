CREATE TABLE "number_orders" (
	"service_order_id" uuid PRIMARY KEY NOT NULL,
	"provider_id" uuid NOT NULL,
	"provider_order_id" text,
	"idempotency_key" text NOT NULL,
	"country_code" char(2) NOT NULL,
	"service_code" text NOT NULL,
	"service_name" text NOT NULL,
	"operator_id" integer,
	"phone_number" text DEFAULT '' NOT NULL,
	"provider_price_cents" integer NOT NULL,
	"provider_status" text DEFAULT 'provisioning' NOT NULL,
	"status" text DEFAULT 'provisioning' NOT NULL,
	"otp_code" text DEFAULT '' NOT NULL,
	"expires_at" timestamp NOT NULL,
	"refunded_cents" integer DEFAULT 0 NOT NULL,
	"last_checked_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "number_orders_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "number_providers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"protocol" text NOT NULL,
	"adapter" text NOT NULL,
	"api_key_env" text NOT NULL,
	"base_url" text DEFAULT '' NOT NULL,
	"is_enabled" boolean DEFAULT false NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"priority" integer DEFAULT 100 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "number_providers_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "number_orders" ADD CONSTRAINT "number_orders_service_order_id_service_orders_id_fk" FOREIGN KEY ("service_order_id") REFERENCES "public"."service_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "number_orders" ADD CONSTRAINT "number_orders_provider_id_number_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."number_providers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "number_orders_provider_order_idx" ON "number_orders" USING btree ("provider_id","provider_order_id") WHERE "number_orders"."provider_order_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "number_orders_status_expiry_idx" ON "number_orders" USING btree ("status","expires_at");--> statement-breakpoint
CREATE INDEX "number_providers_enabled_order_idx" ON "number_providers" USING btree ("is_enabled","is_default","priority");--> statement-breakpoint
CREATE UNIQUE INDEX "number_providers_single_default_idx" ON "number_providers" USING btree ("is_default") WHERE "number_providers"."is_default" = true;
--> statement-breakpoint
INSERT INTO "number_providers" ("slug", "name", "protocol", "adapter", "api_key_env", "base_url", "is_enabled", "is_default", "priority")
VALUES
	('pvapins', 'PVAPins', 'REST API v1', 'pvapins-v1', 'PVAPINS_API_KEY', 'https://api.pvapins.com/api/v1', true, true, 1),
	('herosms', 'HeroSMS', 'A + B / REST v1', 'herosms', 'HEROSMS_API_KEY', '', false, false, 10),
	('5sim', '5SIM', 'B', '5sim', 'FIVESIM_API_KEY', '', false, false, 20),
	('sms-man', 'SMS-Man', 'A', 'sms-man', 'SMSMAN_API_KEY', '', false, false, 30),
	('smspva', 'SMSPVA', 'B', 'smspva', 'SMSPVA_API_KEY', '', false, false, 40),
	('smspool', 'SMSPool', 'B', 'smspool', 'SMSPOOL_API_KEY', '', false, false, 50),
	('smspool-tier', 'SMSPool-tier pools', 'B / pool tier', 'smspool-tier', 'SMSPOOL_API_KEY', '', false, false, 51),
	('grizzlysms', 'GrizzlySMS', 'A', 'grizzlysms', 'GRIZZLYSMS_API_KEY', '', false, false, 60),
	('smsbower', 'SMSBower', 'A', 'smsbower', 'SMSBOWER_API_KEY', '', false, false, 70),
	('onlinesim', 'OnlineSIM', 'A', 'onlinesim', 'ONLINESIM_API_KEY', '', false, false, 80),
	('smsbulk', 'SMSBulk', 'A + REST v1 + email', 'smsbulk', 'SMSBULK_API_KEY', '', false, false, 90),
	('virtualsms', 'VirtualSMS', 'A / handler_api.php', 'virtualsms', 'VIRTUALSMS_API_KEY', '', false, false, 100),
	('dualsms', 'DualSMS', 'A / polling or signed webhooks', 'dualsms', 'DUALSMS_API_KEY', '', false, false, 110),
	('flash-sms', 'Flash SMS', 'A / reseller pricing', 'flash-sms', 'FLASHSMS_API_KEY', '', false, false, 120),
	('kartesim', 'kartesim', 'A + JSON v2', 'kartesim', 'KARTESIM_API_KEY', '', false, false, 130),
	('smscash', 'SMScash', 'A / getStatusV2', 'smscash', 'SMS_CASH_API_KEY', '', false, false, 140),
	('authsms', 'AuthSMS', 'A / activation status API', 'authsms', 'AUTHSMS_API_KEY', '', false, false, 150),
	('vak-sms', 'VAK-SMS', 'B / HeroSMS-compatible', 'vak-sms', 'VAKSMS_API_KEY', '', false, false, 160),
	('smsotp', 'SMSOTP', 'A + v2', 'smsotp', 'SMSOTP_API_KEY', '', false, false, 170),
	('verifyhub-otpkita', 'VerifyHub / OtpKita', 'A / handler_api.php', 'verifyhub-otpkita', 'VERIFYHUB_API_KEY', '', false, false, 180),
	('turonay', 'Turonay', 'C / reseller', 'turonay', 'TURONAY_API_KEY', '', false, false, 190),
	('proxnum', 'Proxnum', 'C / reseller', 'proxnum', 'PROXNUM_API_KEY', '', false, false, 200),
	('numberotp', 'NumberOTP', 'C / reseller', 'numberotp', 'NUMBEROTP_API_KEY', '', false, false, 210),
	('textverified', 'TextVerified', 'D / US non-VoIP', 'textverified', 'TEXTVERIFIED_API_KEY', '', false, false, 220),
	('fetchsms', 'FetchSMS', 'D / US non-VoIP', 'fetchsms', 'FETCHSMS_API_KEY', '', false, false, 230),
	('mobilesms-io', 'MobileSMS.io', 'D / physical SIM rental', 'mobilesms-io', 'MOBILESMS_API_KEY', '', false, false, 240),
	('joltsms', 'JoltSMS', 'D / US physical SIM', 'joltsms', 'JOLTSMS_API_KEY', '', false, false, 250)
ON CONFLICT ("slug") DO NOTHING;