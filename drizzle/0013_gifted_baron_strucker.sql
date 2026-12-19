CREATE TABLE "gift_catalog_items" (
	"id" text PRIMARY KEY NOT NULL,
	"category_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"image_url" text NOT NULL,
	"fulfillment_mode" text DEFAULT 'physical' NOT NULL,
	"currency_code" text DEFAULT 'USD' NOT NULL,
	"price_cents" integer NOT NULL,
	"stock_quantity" integer,
	"delivery_min_days" integer DEFAULT 1 NOT NULL,
	"delivery_countries" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"sold_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "gift_catalog_items_price_positive" CHECK ("gift_catalog_items"."price_cents" > 0),
	CONSTRAINT "gift_catalog_items_stock_nonnegative" CHECK ("gift_catalog_items"."stock_quantity" IS NULL OR "gift_catalog_items"."stock_quantity" >= 0)
);
--> statement-breakpoint
CREATE TABLE "gift_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "gift_categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "gift_delivery_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gift_order_id" uuid NOT NULL,
	"previous_status" text,
	"status" text NOT NULL,
	"actor_id" uuid,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gift_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"service_order_id" uuid NOT NULL,
	"buyer_id" uuid NOT NULL,
	"gift_id" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_hash" text NOT NULL,
	"product_name_snapshot" text NOT NULL,
	"image_url_snapshot" text NOT NULL,
	"fulfillment_mode_snapshot" text NOT NULL,
	"recipient_ciphertext" text NOT NULL,
	"requested_delivery_date" date,
	"status" text DEFAULT 'pending' NOT NULL,
	"shipped_at" timestamp,
	"delivered_at" timestamp,
	"cancelled_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "gift_orders_service_order_id_unique" UNIQUE("service_order_id")
);
--> statement-breakpoint
ALTER TABLE "gift_catalog_items" ADD CONSTRAINT "gift_catalog_items_category_id_gift_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."gift_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_delivery_events" ADD CONSTRAINT "gift_delivery_events_gift_order_id_gift_orders_id_fk" FOREIGN KEY ("gift_order_id") REFERENCES "public"."gift_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_delivery_events" ADD CONSTRAINT "gift_delivery_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_orders" ADD CONSTRAINT "gift_orders_service_order_id_service_orders_id_fk" FOREIGN KEY ("service_order_id") REFERENCES "public"."service_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_orders" ADD CONSTRAINT "gift_orders_buyer_id_users_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_orders" ADD CONSTRAINT "gift_orders_gift_id_gift_catalog_items_id_fk" FOREIGN KEY ("gift_id") REFERENCES "public"."gift_catalog_items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "gift_catalog_items_active_sort_idx" ON "gift_catalog_items" USING btree ("is_active","sort_order");--> statement-breakpoint
CREATE INDEX "gift_categories_active_sort_idx" ON "gift_categories" USING btree ("is_active","sort_order");--> statement-breakpoint
CREATE INDEX "gift_delivery_events_order_created_idx" ON "gift_delivery_events" USING btree ("gift_order_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "gift_orders_buyer_idempotency_idx" ON "gift_orders" USING btree ("buyer_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "gift_orders_status_created_idx" ON "gift_orders" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "gift_orders_gift_created_idx" ON "gift_orders" USING btree ("gift_id","created_at");