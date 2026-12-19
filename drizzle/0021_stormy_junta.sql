CREATE TABLE "boost_service_tests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"service_mapping_id" uuid NOT NULL,
	"provider_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"idempotency_key" text NOT NULL,
	"provider_order_id" text,
	"target_url" text NOT NULL,
	"quantity" integer NOT NULL,
	"delivered_quantity" integer DEFAULT 0 NOT NULL,
	"remaining_quantity" integer,
	"status" text DEFAULT 'submitting' NOT NULL,
	"provider_status" text,
	"last_checked_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "boost_service_tests_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
ALTER TABLE "boost_service_tests" ADD CONSTRAINT "boost_service_tests_service_mapping_id_boost_service_mappings_id_fk" FOREIGN KEY ("service_mapping_id") REFERENCES "public"."boost_service_mappings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "boost_service_tests" ADD CONSTRAINT "boost_service_tests_provider_id_boost_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."boost_providers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "boost_service_tests" ADD CONSTRAINT "boost_service_tests_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "boost_service_tests_mapping_created_idx" ON "boost_service_tests" USING btree ("service_mapping_id","created_at");--> statement-breakpoint
CREATE INDEX "boost_service_tests_provider_order_idx" ON "boost_service_tests" USING btree ("provider_order_id");