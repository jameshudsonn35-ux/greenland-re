CREATE TABLE "categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"parent_id" integer,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"service_type" text NOT NULL,
	"icon" text,
	"image_url" text,
	"banner_image" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"requires_seller_kyc" boolean DEFAULT true NOT NULL,
	"requires_provider" boolean DEFAULT false NOT NULL,
	"is_admin_fulfilled" boolean DEFAULT false NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"meta_title" text,
	"meta_description" text,
	"products_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp,
	CONSTRAINT "categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
INSERT INTO "categories" ("slug", "name", "description", "service_type", "icon", "image_url", "banner_image", "sort_order", "is_featured", "requires_seller_kyc", "is_admin_fulfilled")
VALUES
	('social', 'Social marketing', 'Marketplace listings for social media promotion services.', 'boost', 'users', '/images/hero-social.jpg', '/images/hero-social.jpg', 1, true, true, false),
	('numbers', 'Temporary numbers', 'Marketplace listings for temporary phone numbers and SMS verification.', 'number', 'smartphone', '/images/hero-numbers.jpg', '/images/hero-numbers.jpg', 2, true, true, false),
	('esim', 'eSIM and data', 'Marketplace listings for digital SIM plans and mobile data.', 'esim', 'signal', '/images/hero-esim.jpg', '/images/hero-esim.jpg', 3, true, true, false),
	('gift-cards', 'Gift cards', 'Marketplace listings for gift cards and digital subscriptions.', 'giftcard', 'gift', '/images/hero-giftcards.jpg', '/images/hero-giftcards.jpg', 4, true, true, false),
	('proxies', 'Proxies', 'Marketplace listings for residential, datacenter, and ISP proxies.', 'proxy', 'shield-check', '/images/hero-proxies.jpg', '/images/hero-proxies.jpg', 5, true, true, false),
	('domains', 'Domains', 'Marketplace listings for domain registration and DNS services.', 'domain', 'globe', '/images/listing-domains.jpg', '/images/listing-domains.jpg', 6, true, true, false),
	('websites', 'Websites built for you', 'Custom website projects fulfilled by Greenland or approved providers.', 'website_project', 'pencil', '/images/listing-websites.jpg', '/images/listing-websites.jpg', 7, true, false, true),
	('freelance', 'Freelance work', 'Marketplace listings for freelance digital services.', 'freelance', 'users', '/images/listing-freelance.jpg', '/images/listing-freelance.jpg', 8, true, true, false),
	('top-ups', 'Mobile top-ups', 'Marketplace listings for airtime and mobile data top-ups.', 'topup', 'zap', '/images/listing-topups.jpg', '/images/listing-topups.jpg', 9, true, true, false)
ON CONFLICT ("slug") DO UPDATE SET
	"name" = EXCLUDED."name",
	"service_type" = EXCLUDED."service_type",
	"icon" = EXCLUDED."icon",
	"image_url" = EXCLUDED."image_url",
	"banner_image" = EXCLUDED."banner_image",
	"sort_order" = EXCLUDED."sort_order";
--> statement-breakpoint
CREATE TABLE "category_attributes" (
	"id" serial PRIMARY KEY NOT NULL,
	"category_id" integer NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"input_type" text DEFAULT 'text' NOT NULL,
	"options" jsonb,
	"is_required" boolean DEFAULT false NOT NULL,
	"is_filterable" boolean DEFAULT false NOT NULL,
	"is_visible_to_buyer" boolean DEFAULT true NOT NULL,
	"icon" text,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "listing_attribute_values" (
	"id" serial PRIMARY KEY NOT NULL,
	"listing_id" uuid NOT NULL,
	"category_attribute_id" integer NOT NULL,
	"value" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "category_id" integer;--> statement-breakpoint
UPDATE "listings" AS l
SET "category_id" = c."id"
FROM "categories" AS c
WHERE c."slug" = l."category";--> statement-breakpoint
ALTER TABLE "listings" ALTER COLUMN "category_id" SET NOT NULL;--> statement-breakpoint
UPDATE "categories" AS c
SET "products_count" = (
	SELECT count(*)::int
	FROM "listings" AS l
	WHERE l."category_id" = c."id"
);--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "platform" text;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "fulfillment_mode" text DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "min_quantity" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "max_quantity" integer;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "currency_code" text DEFAULT 'USD' NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "terms" text;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "views_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "published_at" timestamp;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "reviewed_by" integer;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "reviewed_at" timestamp;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "rejection_reason" text;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "category_attributes" ADD CONSTRAINT "category_attributes_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listing_attribute_values" ADD CONSTRAINT "listing_attribute_values_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listing_attribute_values" ADD CONSTRAINT "listing_attribute_values_category_attribute_id_category_attributes_id_fk" FOREIGN KEY ("category_attribute_id") REFERENCES "public"."category_attributes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "categories_parent_active_sort_idx" ON "categories" USING btree ("parent_id","is_active","sort_order");--> statement-breakpoint
CREATE INDEX "categories_service_active_idx" ON "categories" USING btree ("service_type","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "category_attributes_category_key_idx" ON "category_attributes" USING btree ("category_id","key");--> statement-breakpoint
CREATE INDEX "category_attributes_category_sort_idx" ON "category_attributes" USING btree ("category_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "listing_attribute_values_listing_attribute_idx" ON "listing_attribute_values" USING btree ("listing_id","category_attribute_id");--> statement-breakpoint
CREATE INDEX "listing_attribute_values_attribute_idx" ON "listing_attribute_values" USING btree ("category_attribute_id");--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_reviewed_by_admins_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "listings_status_category_published_idx" ON "listings" USING btree ("status","category_id","published_at");--> statement-breakpoint
CREATE INDEX "listings_seller_status_idx" ON "listings" USING btree ("seller_id","status");--> statement-breakpoint
CREATE INDEX "listings_featured_status_idx" ON "listings" USING btree ("is_featured","status");