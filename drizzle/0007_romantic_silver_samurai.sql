CREATE TABLE "gift_card_brands" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"image_url" text NOT NULL,
	"color" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "gift_card_brands_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
INSERT INTO "gift_card_brands" ("slug", "name", "category", "image_url", "color", "sort_order")
VALUES
	('adidas', 'Adidas', 'Shopping', '/images/gift-cards/brands/adidas.svg', '#111827', 10),
	('airbnb', 'Airbnb', 'Travel', '/images/gift-cards/brands/airbnb.svg', '#ff5a5f', 20),
	('amazon', 'Amazon', 'Shopping', '/images/gift-cards/brands/amazon.svg', '#f59e0b', 25),
	('apple', 'Apple', 'Software', '/images/gift-cards/brands/apple.svg', '#334155', 30),
	('doordash', 'DoorDash', 'Shopping', '/images/gift-cards/brands/doordash.svg', '#eb1700', 40),
	('ebay', 'eBay', 'Shopping', '/images/gift-cards/brands/ebay.svg', '#3665f3', 50),
	('etsy', 'Etsy', 'Shopping', '/images/gift-cards/brands/etsy.svg', '#f1641e', 60),
	('google-play', 'Google Play', 'Software', '/images/gift-cards/brands/google-play.svg', '#01875f', 70),
	('ikea', 'IKEA', 'Shopping', '/images/gift-cards/brands/ikea.svg', '#0058a3', 80),
	('netflix', 'Netflix', 'Streaming', '/images/gift-cards/brands/netflix.svg', '#e50914', 90),
	('nike', 'Nike', 'Shopping', '/images/gift-cards/brands/nike.svg', '#111827', 100),
	('playstation', 'PlayStation', 'Gaming', '/images/gift-cards/brands/playstation.svg', '#003791', 110),
	('razer', 'Razer Gold', 'Gaming', '/images/gift-cards/brands/razer.svg', '#44d62c', 120),
	('roblox', 'Roblox', 'Gaming', '/images/gift-cards/brands/roblox.svg', '#e2231a', 130),
	('spotify', 'Spotify', 'Streaming', '/images/gift-cards/brands/spotify.svg', '#1db954', 140),
	('starbucks', 'Starbucks', 'Shopping', '/images/gift-cards/brands/starbucks.svg', '#00704a', 150),
	('steam', 'Steam', 'Gaming', '/images/gift-cards/brands/steam.svg', '#171a21', 160),
	('target', 'Target', 'Shopping', '/images/gift-cards/brands/target.svg', '#cc0000', 170),
	('twitch', 'Twitch', 'Streaming', '/images/gift-cards/brands/twitch.svg', '#9146ff', 180),
	('uber', 'Uber', 'Travel', '/images/gift-cards/brands/uber.svg', '#111827', 190),
	('visa', 'Visa', 'Prepaid', '/images/gift-cards/brands/visa.svg', '#1a1f71', 200)
ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_card_brands" ("slug", "name", "category", "image_url", "color", "sort_order")
SELECT
	'legacy-' || md5(lower(trim(offer."brand"))),
	trim(offer."brand"),
	offer."category",
	'/images/service/gift-card.png',
	offer."color",
	1000
FROM "gift_card_offers" offer
WHERE NOT EXISTS (
	SELECT 1 FROM "gift_card_brands" brand
	WHERE lower(brand."name") = lower(trim(offer."brand"))
)
GROUP BY lower(trim(offer."brand")), trim(offer."brand"), offer."category", offer."color"
ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
ALTER TABLE "gift_card_offers" ADD COLUMN "brand_id" integer;--> statement-breakpoint
UPDATE "gift_card_offers" AS offer
SET "brand_id" = brand."id"
FROM "gift_card_brands" AS brand
WHERE lower(brand."name") = lower(trim(offer."brand"));
--> statement-breakpoint
ALTER TABLE "gift_card_offers" ALTER COLUMN "brand_id" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "gift_card_brands_active_sort_idx" ON "gift_card_brands" USING btree ("is_active","sort_order");--> statement-breakpoint
ALTER TABLE "gift_card_offers" ADD CONSTRAINT "gift_card_offers_brand_id_gift_card_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."gift_card_brands"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
