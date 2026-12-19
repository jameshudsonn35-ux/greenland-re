CREATE TABLE "premium_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"icon" text DEFAULT 'sparkles' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "premium_categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "premium_order_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"premium_order_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"old_status" text,
	"new_status" text,
	"actor_user_id" uuid,
	"message" text DEFAULT '' NOT NULL,
	"is_customer_visible" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "premium_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"service_order_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"fulfillment_method" text DEFAULT 'manual_fulfillment' NOT NULL,
	"recipient_ciphertext" text NOT NULL,
	"request_hash" text NOT NULL,
	"primary_identifier_type" text NOT NULL,
	"primary_identifier_masked" text NOT NULL,
	"region_code" char(2),
	"activation_guide_snapshot" jsonb NOT NULL,
	"instructions_snapshot" text DEFAULT '' NOT NULL,
	"estimated_fulfillment_minutes" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "premium_orders_service_order_id_unique" UNIQUE("service_order_id")
);
--> statement-breakpoint
CREATE TABLE "premium_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"service_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"duration_value" smallint NOT NULL,
	"duration_unit" text NOT NULL,
	"duration_label" text NOT NULL,
	"currency_code" text DEFAULT 'USD' NOT NULL,
	"price_cents" integer NOT NULL,
	"compare_at_cents" integer,
	"service_fee_cents" integer DEFAULT 0 NOT NULL,
	"recipient_fields" jsonb NOT NULL,
	"supported_regions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"instructions" text DEFAULT '' NOT NULL,
	"estimated_fulfillment_minutes" integer,
	"max_quantity" smallint DEFAULT 1 NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "premium_services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid,
	"code" text NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"short_description" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"image_url" text NOT NULL,
	"icon" text DEFAULT 'sparkles' NOT NULL,
	"color" text DEFAULT '#16a34a' NOT NULL,
	"recipient_types" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"eligibility_rules" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"restrictions" text DEFAULT '' NOT NULL,
	"activation_guide" jsonb NOT NULL,
	"fulfillment_method" text DEFAULT 'manual_fulfillment' NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "premium_services_code_unique" UNIQUE("code"),
	CONSTRAINT "premium_services_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "premium_order_events" ADD CONSTRAINT "premium_order_events_premium_order_id_premium_orders_id_fk" FOREIGN KEY ("premium_order_id") REFERENCES "public"."premium_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "premium_order_events" ADD CONSTRAINT "premium_order_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "premium_orders" ADD CONSTRAINT "premium_orders_service_order_id_service_orders_id_fk" FOREIGN KEY ("service_order_id") REFERENCES "public"."service_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "premium_orders" ADD CONSTRAINT "premium_orders_plan_id_premium_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."premium_plans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "premium_plans" ADD CONSTRAINT "premium_plans_service_id_premium_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."premium_services"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "premium_services" ADD CONSTRAINT "premium_services_category_id_premium_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."premium_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "premium_categories_active_order_idx" ON "premium_categories" USING btree ("is_active","sort_order");--> statement-breakpoint
CREATE INDEX "premium_order_events_timeline_idx" ON "premium_order_events" USING btree ("premium_order_id","created_at");--> statement-breakpoint
CREATE INDEX "premium_orders_status_created_idx" ON "premium_orders" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "premium_orders_plan_idx" ON "premium_orders" USING btree ("plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "premium_plans_service_code_idx" ON "premium_plans" USING btree ("service_id","code");--> statement-breakpoint
CREATE INDEX "premium_plans_active_order_idx" ON "premium_plans" USING btree ("service_id","is_active","sort_order");--> statement-breakpoint
CREATE INDEX "premium_services_active_category_order_idx" ON "premium_services" USING btree ("is_active","category_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "service_orders_premium_idempotency_idx" ON "service_orders" USING btree ("idempotency_key") WHERE "service_orders"."service_type" = 'premium' AND "service_orders"."idempotency_key" IS NOT NULL;