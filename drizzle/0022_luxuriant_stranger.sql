CREATE TABLE "topup_orders" (
	"service_order_id" uuid PRIMARY KEY NOT NULL,
	"provider" text DEFAULT 'reloadly' NOT NULL,
	"provider_transaction_id" text,
	"operator_transaction_id" text,
	"custom_identifier" text NOT NULL,
	"operator_id" text NOT NULL,
	"operator_name" text NOT NULL,
	"country_code" char(2) NOT NULL,
	"product_type" text NOT NULL,
	"recipient_masked" text NOT NULL,
	"provider_amount" numeric(18, 8) NOT NULL,
	"provider_currency_code" char(3) DEFAULT 'USD' NOT NULL,
	"destination_amount" numeric(18, 8),
	"destination_currency_code" char(3) NOT NULL,
	"status" text DEFAULT 'submitting' NOT NULL,
	"provider_status" text,
	"refunded_cents" integer DEFAULT 0 NOT NULL,
	"last_checked_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "topup_orders_custom_identifier_unique" UNIQUE("custom_identifier")
);
--> statement-breakpoint
ALTER TABLE "topup_orders" ADD CONSTRAINT "topup_orders_service_order_id_service_orders_id_fk" FOREIGN KEY ("service_order_id") REFERENCES "public"."service_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "topup_orders_provider_transaction_idx" ON "topup_orders" USING btree ("provider","provider_transaction_id") WHERE "topup_orders"."provider_transaction_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "topup_orders_status_created_idx" ON "topup_orders" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "topup_orders_country_created_idx" ON "topup_orders" USING btree ("country_code","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "service_orders_topup_idempotency_idx" ON "service_orders" USING btree ("idempotency_key") WHERE "service_orders"."service_type" = 'topup' AND "service_orders"."idempotency_key" IS NOT NULL;