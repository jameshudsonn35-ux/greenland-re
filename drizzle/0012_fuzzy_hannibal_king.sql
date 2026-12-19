ALTER TABLE "website_project_requests" ALTER COLUMN "website_type_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "website_project_requests" ADD COLUMN "kind" text DEFAULT 'custom' NOT NULL;--> statement-breakpoint
ALTER TABLE "website_project_requests" ADD COLUMN "order_id" uuid;--> statement-breakpoint
ALTER TABLE "website_project_requests" ADD CONSTRAINT "website_project_requests_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "website_project_requests_order_id_idx" ON "website_project_requests" USING btree ("order_id");
--> statement-breakpoint
INSERT INTO "website_project_requests" (
  "reference",
  "kind",
  "order_id",
  "user_id",
  "website_type_id",
  "name",
  "description",
  "currency_code",
  "status",
  "paid_at",
  "created_at",
  "updated_at"
)
SELECT
  'WEB-' || o."order_number",
  'ready_made',
  o."id",
  o."buyer_id",
  NULL,
  o."listing_title",
  COALESCE(NULLIF(o."listing_snapshot"->>'summary', ''), o."listing_title"),
  COALESCE(w."currency", 'USD'),
  CASE o."status"
    WHEN 'paid' THEN 'paid'
    WHEN 'delivered' THEN 'delivered'
    WHEN 'completed' THEN 'completed'
    WHEN 'disputed' THEN 'disputed'
    WHEN 'refunded' THEN 'refunded'
    ELSE 'paid'
  END,
  o."created_at",
  o."created_at",
  o."updated_at"
FROM "orders" o
LEFT JOIN "wallets" w ON w."user_id" = o."buyer_id"
WHERE (
  lower(o."listing_category") LIKE '%website%template%'
  OR lower(COALESCE(o."listing_snapshot"->>'category', '')) LIKE '%website%template%'
)
AND NOT EXISTS (
  SELECT 1
  FROM "website_project_requests" wpr
  WHERE wpr."order_id" = o."id"
);
--> statement-breakpoint
INSERT INTO "website_project_messages" ("request_id", "sender_id", "sender_role", "body", "created_at")
SELECT
  wpr."id",
  wpr."user_id",
  'customer',
  'Your paid website template is now managed here. The original order and escrow remain unchanged.',
  wpr."created_at"
FROM "website_project_requests" wpr
WHERE wpr."kind" = 'ready_made'
AND NOT EXISTS (
  SELECT 1
  FROM "website_project_messages" wpm
  WHERE wpm."request_id" = wpr."id"
);
--> statement-breakpoint
INSERT INTO "notifications" ("user_id", "category", "title", "body", "url")
SELECT
  admin."id",
  'order',
  'Website template project ready · ' || wpr."reference",
  wpr."name" || ' is available in the website project queue.',
  '/dashboard/websites/requests'
FROM "website_project_requests" wpr
CROSS JOIN "users" admin
WHERE wpr."kind" = 'ready_made'
AND admin."role" = 'admin';
--> statement-breakpoint
INSERT INTO "notifications" ("user_id", "category", "title", "body", "url")
SELECT
  wpr."user_id",
  'order',
  'Website template workspace · ' || wpr."reference",
  'Continue your purchase conversation and access delivered files from this project page.',
  '/dashboard/websites/projects/' || wpr."reference"
FROM "website_project_requests" wpr
WHERE wpr."kind" = 'ready_made';