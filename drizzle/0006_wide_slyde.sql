CREATE TABLE "p2p_asset_networks" (
	"asset_symbol" text NOT NULL,
	"network_code" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "p2p_asset_networks_pk" PRIMARY KEY("asset_symbol","network_code")
);
--> statement-breakpoint
CREATE TABLE "p2p_assets" (
	"symbol" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"logo_url" text NOT NULL,
	"color" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "p2p_networks" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"native_token" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "p2p_assets" ("symbol", "name", "logo_url", "color", "is_active", "sort_order")
VALUES
	('USDT', 'Tether', '/images/crypto/usdt.svg', '#26a17b', true, 10),
	('BTC', 'Bitcoin', '/images/crypto/btc.svg', '#f7931a', true, 20),
	('ETH', 'Ethereum', '/images/crypto/eth.svg', '#627eea', true, 30)
ON CONFLICT ("symbol") DO NOTHING;
--> statement-breakpoint
INSERT INTO "p2p_networks" ("code", "name", "native_token", "is_active", "sort_order")
VALUES
	('TRC20', 'Tron (TRC20)', 'TRX', true, 10),
	('ERC20', 'Ethereum (ERC20)', 'ETH', true, 20),
	('Polygon', 'Polygon', 'POL', true, 30),
	('BEP20', 'BNB Smart Chain (BEP20)', 'BNB', true, 40),
	('Bitcoin', 'Bitcoin', 'BTC', true, 50),
	('Ethereum', 'Ethereum', 'ETH', true, 60),
	('Arbitrum', 'Arbitrum One', 'ETH', true, 70),
	('Optimism', 'Optimism', 'ETH', true, 80),
	('Base', 'Base', 'ETH', true, 90)
ON CONFLICT ("code") DO NOTHING;
--> statement-breakpoint
INSERT INTO "p2p_asset_networks" ("asset_symbol", "network_code", "is_active", "sort_order")
VALUES
	('USDT', 'TRC20', true, 10),
	('USDT', 'ERC20', true, 20),
	('USDT', 'Polygon', true, 30),
	('USDT', 'BEP20', true, 40),
	('BTC', 'Bitcoin', true, 10),
	('ETH', 'Ethereum', true, 10),
	('ETH', 'Arbitrum', true, 20),
	('ETH', 'Optimism', true, 30),
	('ETH', 'Base', true, 40)
ON CONFLICT ("asset_symbol", "network_code") DO NOTHING;
--> statement-breakpoint
ALTER TABLE "p2p_asset_networks" ADD CONSTRAINT "p2p_asset_networks_asset_symbol_p2p_assets_symbol_fk" FOREIGN KEY ("asset_symbol") REFERENCES "public"."p2p_assets"("symbol") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "p2p_asset_networks" ADD CONSTRAINT "p2p_asset_networks_network_code_p2p_networks_code_fk" FOREIGN KEY ("network_code") REFERENCES "public"."p2p_networks"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "p2p_asset_networks_network_idx" ON "p2p_asset_networks" USING btree ("network_code");--> statement-breakpoint
CREATE INDEX "p2p_assets_active_sort_idx" ON "p2p_assets" USING btree ("is_active","sort_order");--> statement-breakpoint
CREATE INDEX "p2p_networks_active_sort_idx" ON "p2p_networks" USING btree ("is_active","sort_order");--> statement-breakpoint
ALTER TABLE "p2p_offers" ADD CONSTRAINT "p2p_offers_asset_p2p_assets_symbol_fk" FOREIGN KEY ("asset") REFERENCES "public"."p2p_assets"("symbol") ON DELETE restrict ON UPDATE no action;