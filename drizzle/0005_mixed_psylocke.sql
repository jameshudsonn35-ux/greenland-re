CREATE TABLE "p2p_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"sender_id" uuid NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "p2p_offers" ADD COLUMN "network" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "p2p_offers" ADD COLUMN "payment_instructions" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "p2p_offers" ADD COLUMN "receive_address" text;--> statement-breakpoint
ALTER TABLE "service_orders" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
ALTER TABLE "p2p_messages" ADD CONSTRAINT "p2p_messages_order_id_service_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."service_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "p2p_messages" ADD CONSTRAINT "p2p_messages_sender_id_users_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "p2p_messages_order_created_idx" ON "p2p_messages" USING btree ("order_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "service_orders_p2p_idempotency_idx" ON "service_orders" USING btree ("idempotency_key") WHERE "service_orders"."service_type" = 'p2p' AND "service_orders"."idempotency_key" IS NOT NULL;