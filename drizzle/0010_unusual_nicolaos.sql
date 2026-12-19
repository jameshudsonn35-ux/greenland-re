CREATE TABLE "website_project_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"sender_id" uuid NOT NULL,
	"sender_role" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "website_project_quotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" text NOT NULL,
	"request_id" uuid NOT NULL,
	"created_by_admin_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"status" text DEFAULT 'sent' NOT NULL,
	"scope" text NOT NULL,
	"deliverables" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency_code" text NOT NULL,
	"delivery_days" integer NOT NULL,
	"revision_limit" integer DEFAULT 2 NOT NULL,
	"customer_note" text DEFAULT '' NOT NULL,
	"expires_at" timestamp,
	"sent_at" timestamp DEFAULT now() NOT NULL,
	"accepted_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "website_project_quotes_reference_unique" UNIQUE("reference"),
	CONSTRAINT "website_project_quotes_amount_positive_check" CHECK ("website_project_quotes"."amount_cents" > 0)
);
--> statement-breakpoint
CREATE TABLE "website_project_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" text NOT NULL,
	"idempotency_key" text,
	"user_id" uuid NOT NULL,
	"website_type_id" integer NOT NULL,
	"name" text NOT NULL,
	"business_name" text DEFAULT '' NOT NULL,
	"domain" text DEFAULT '' NOT NULL,
	"description" text NOT NULL,
	"expected_pages" integer,
	"reference_urls" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"preferred_colors" text DEFAULT '' NOT NULL,
	"budget_min_cents" integer,
	"budget_max_cents" integer,
	"currency_code" text DEFAULT 'USD' NOT NULL,
	"preferred_delivery_date" date,
	"customer_notes" text DEFAULT '' NOT NULL,
	"answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'submitted' NOT NULL,
	"assigned_admin_id" uuid,
	"paid_at" timestamp,
	"started_at" timestamp,
	"expected_delivery_at" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "website_project_requests_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
CREATE TABLE "website_project_types" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "website_project_types_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "website_project_messages" ADD CONSTRAINT "website_project_messages_request_id_website_project_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."website_project_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "website_project_messages" ADD CONSTRAINT "website_project_messages_sender_id_users_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "website_project_quotes" ADD CONSTRAINT "website_project_quotes_request_id_website_project_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."website_project_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "website_project_quotes" ADD CONSTRAINT "website_project_quotes_created_by_admin_id_users_id_fk" FOREIGN KEY ("created_by_admin_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "website_project_requests" ADD CONSTRAINT "website_project_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "website_project_requests" ADD CONSTRAINT "website_project_requests_website_type_id_website_project_types_id_fk" FOREIGN KEY ("website_type_id") REFERENCES "public"."website_project_types"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "website_project_requests" ADD CONSTRAINT "website_project_requests_assigned_admin_id_users_id_fk" FOREIGN KEY ("assigned_admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "website_project_messages_request_created_idx" ON "website_project_messages" USING btree ("request_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "website_project_quotes_request_version_idx" ON "website_project_quotes" USING btree ("request_id","version");--> statement-breakpoint
CREATE INDEX "website_project_quotes_request_status_idx" ON "website_project_quotes" USING btree ("request_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "website_project_requests_user_idempotency_idx" ON "website_project_requests" USING btree ("user_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "website_project_requests_user_created_idx" ON "website_project_requests" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "website_project_requests_status_created_idx" ON "website_project_requests" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "website_project_types_active_sort_idx" ON "website_project_types" USING btree ("is_active","sort_order");