CREATE TABLE "boost_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"service_order_id" uuid NOT NULL,
	"service_mapping_id" uuid NOT NULL,
	"provider_id" uuid NOT NULL,
	"provider_order_id" text,
	"target_url" text NOT NULL,
	"quantity" integer NOT NULL,
	"delivered_quantity" integer DEFAULT 0 NOT NULL,
	"remaining_quantity" integer,
	"status" text DEFAULT 'submitting' NOT NULL,
	"provider_status" text,
	"refunded_cents" integer DEFAULT 0 NOT NULL,
	"last_checked_at" timestamp,
	"cancellation_requested_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "boost_orders_service_order_id_unique" UNIQUE("service_order_id")
);
--> statement-breakpoint
CREATE TABLE "boost_providers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"adapter" text NOT NULL,
	"is_enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "boost_providers_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "boost_service_mappings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_id" uuid NOT NULL,
	"provider_product_code" text NOT NULL,
	"provider_service_name" text NOT NULL,
	"display_name" text DEFAULT '' NOT NULL,
	"provider_category" text DEFAULT '' NOT NULL,
	"platform_code" text DEFAULT 'unclassified' NOT NULL,
	"service_type" text DEFAULT 'other' NOT NULL,
	"provider_rate" numeric(18, 8) NOT NULL,
	"currency_code" text DEFAULT 'USD' NOT NULL,
	"min_quantity" integer NOT NULL,
	"max_quantity" integer NOT NULL,
	"refill_supported" boolean DEFAULT false NOT NULL,
	"cancel_supported" boolean DEFAULT false NOT NULL,
	"policy_status" text DEFAULT 'pending_review' NOT NULL,
	"policy_reviewed_by" uuid,
	"policy_reviewed_at" timestamp,
	"test_status" text DEFAULT 'untested' NOT NULL,
	"test_reviewed_by" uuid,
	"test_reviewed_at" timestamp,
	"is_active" boolean DEFAULT false NOT NULL,
	"last_synced_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "social_platforms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"color" text NOT NULL,
	"image_path" text NOT NULL,
	"placeholder" text NOT NULL,
	"allowed_hosts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "social_platforms_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "boost_orders" ADD CONSTRAINT "boost_orders_service_order_id_service_orders_id_fk" FOREIGN KEY ("service_order_id") REFERENCES "public"."service_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "boost_orders" ADD CONSTRAINT "boost_orders_service_mapping_id_boost_service_mappings_id_fk" FOREIGN KEY ("service_mapping_id") REFERENCES "public"."boost_service_mappings"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "boost_orders" ADD CONSTRAINT "boost_orders_provider_id_boost_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."boost_providers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "boost_service_mappings" ADD CONSTRAINT "boost_service_mappings_provider_id_boost_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."boost_providers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "boost_service_mappings" ADD CONSTRAINT "boost_service_mappings_policy_reviewed_by_users_id_fk" FOREIGN KEY ("policy_reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "boost_service_mappings" ADD CONSTRAINT "boost_service_mappings_test_reviewed_by_users_id_fk" FOREIGN KEY ("test_reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "boost_orders_provider_status_idx" ON "boost_orders" USING btree ("provider_id","status");--> statement-breakpoint
CREATE INDEX "boost_orders_provider_order_idx" ON "boost_orders" USING btree ("provider_order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "boost_service_mappings_provider_code_idx" ON "boost_service_mappings" USING btree ("provider_id","provider_product_code");--> statement-breakpoint
CREATE INDEX "boost_service_mappings_sellable_idx" ON "boost_service_mappings" USING btree ("is_active","platform_code","service_type");--> statement-breakpoint
CREATE UNIQUE INDEX "service_orders_boost_idempotency_idx" ON "service_orders" USING btree ("idempotency_key") WHERE "service_orders"."service_type" = 'boost' AND "service_orders"."idempotency_key" IS NOT NULL;