import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  real,
  numeric,
  timestamp,
  jsonb,
  serial,
  smallint,
  bigint,
  char,
  AnyPgColumn,
  index,
  uniqueIndex,
  primaryKey,
  date,
  check,
} from "drizzle-orm/pg-core";
import type { PremiumActivationGuide, PremiumRecipientField } from "@/lib/premium-types";

export const admins = pgTable(
  "admins",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerifiedAt: timestamp("email_verified_at"),
    password: text("password").notNull(),
    avatar: text("avatar"),
    phone: text("phone"),
    status: text("status").notNull().default("active"), // active | suspended | disabled
    twoFactorSecret: text("two_factor_secret"),
    twoFactorRecoveryCodes: text("two_factor_recovery_codes"),
    twoFactorConfirmedAt: timestamp("two_factor_confirmed_at"),
    lastLoginAt: timestamp("last_login_at"),
    lastLoginIp: text("last_login_ip"),
    failedLoginAttempts: smallint("failed_login_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until"),
    passwordChangedAt: timestamp("password_changed_at"),
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    rememberToken: text("remember_token"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    deletedAt: timestamp("deleted_at"),
  },
  (table) => [index("admins_status_idx").on(table.status)]
);

export const announcements = pgTable(
  "announcements",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    type: text("type").notNull().default("info"), // info | warning | maintenance | success | promo
    audience: text("audience").notNull().default("all"), // all | customers | sellers
    ctaLabel: text("cta_label"),
    ctaUrl: text("cta_url"),
    imageUrl: text("image_url"),
    isDismissible: boolean("is_dismissible").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    startsAt: timestamp("starts_at"),
    endsAt: timestamp("ends_at"),
    sortOrder: smallint("sort_order").notNull().default(0),
    createdBy: integer("created_by").references(() => admins.id, { onDelete: "set null" }),
    updatedBy: integer("updated_by").references(() => admins.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("announcements_active_schedule_idx").on(table.isActive, table.startsAt, table.endsAt),
    index("announcements_audience_order_idx").on(table.audience, table.sortOrder),
  ]
);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("customer"), // customer | seller | admin
  country: text("country").notNull().default("United States"),
  preferredCurrency: text("preferred_currency").notNull().default("USD"),
  avatarColor: text("avatar_color").notNull().default("#16a34a"),
  avatarPicture: text("avatar_picture"),
  isVerified: boolean("is_verified").notNull().default(false),
  emailVerifiedAt: timestamp("email_verified_at"),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  twoFactorRecoveryCodes: jsonb("two_factor_recovery_codes").$type<string[]>().notNull().default([]),
  referralCode: text("referral_code").unique(),
  referredById: uuid("referred_by_id"),
  kycStatus: text("kyc_status").notNull().default("none"), // none | pending | approved | rejected
  kycLevel: integer("kyc_level").notNull().default(0),
  businessKycStatus: text("business_kyc_status").notNull().default("none"),
  bio: text("bio").notNull().default(""),
  storeName: text("store_name"),
  storeSlug: text("store_slug").unique(),
  sellerPlan: text("seller_plan").notNull().default("none"), // none | starter | professional | business
  sellerRating: real("seller_rating").notNull().default(4.9),
  sellerSalesCount: integer("seller_sales_count").notNull().default(0),
  p2pDisplayName: text("p2p_display_name"),
  p2pBio: text("p2p_bio").notNull().default(""),
  vacationMode: boolean("vacation_mode").notNull().default(false),
  autoReply: text("auto_reply").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const countries = pgTable(
  "countries",
  {
    id: serial("id").primaryKey(),
    sourceId: integer("source_id").unique(),
    iso2: char("iso2", { length: 2 }).notNull().unique(),
    iso3: char("iso3", { length: 3 }).unique(),
    numericCode: text("numeric_code"),
    name: text("name").notNull(),
    nativeName: text("native_name"),
    officialName: text("official_name"),
    nationality: text("nationality"),
    capital: text("capital"),
    phoneCode: text("phone_code"),
    currencyCode: text("currency_code"),
    currencyName: text("currency_name"),
    currencySymbol: text("currency_symbol"),
    tld: text("tld"),
    region: text("region"),
    subregion: text("subregion"),
    languages: jsonb("languages").$type<Record<string, string> | string[] | null>(),
    timezones: jsonb("timezones").$type<string[] | null>(),
    translations: jsonb("translations").$type<Record<string, string> | null>(),
    borders: jsonb("borders").$type<string[] | null>(),
    latitude: real("latitude"),
    longitude: real("longitude"),
    independent: boolean("independent"),
    unMember: boolean("un_member"),
    population: bigint("population", { mode: "number" }),
    areaKm2: real("area_km2"),
    flagImage: text("flag_image"),
    flagEmoji: text("flag_emoji"),
    isActive: boolean("is_active").notNull().default(true),
    allowRegistration: boolean("allow_registration").notNull().default(false),
    allowSelling: boolean("allow_selling").notNull().default(false),
    allowCheckout: boolean("allow_checkout").notNull().default(false),
    allowDeposits: boolean("allow_deposits").notNull().default(false),
    allowWithdrawals: boolean("allow_withdrawals").notNull().default(false),
    riskLevel: text("risk_level").notNull().default("standard"),
    launchStatus: text("launch_status").notNull().default("planned"),
    sortOrder: smallint("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("countries_active_sort_idx").on(table.isActive, table.sortOrder),
    index("countries_region_idx").on(table.region),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    parentId: integer("parent_id").references((): AnyPgColumn => categories.id, { onDelete: "set null" }),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description"),
    serviceType: text("service_type").notNull(),
    icon: text("icon"),
    imageUrl: text("image_url"),
    bannerImage: text("banner_image"),
    isActive: boolean("is_active").notNull().default(true),
    isFeatured: boolean("is_featured").notNull().default(false),
    requiresSellerKyc: boolean("requires_seller_kyc").notNull().default(true),
    requiresProvider: boolean("requires_provider").notNull().default(false),
    isAdminFulfilled: boolean("is_admin_fulfilled").notNull().default(false),
    sortOrder: smallint("sort_order").notNull().default(0),
    metaTitle: text("meta_title"),
    metaDescription: text("meta_description"),
    productsCount: integer("products_count").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    deletedAt: timestamp("deleted_at"),
  },
  (table) => [
    index("categories_parent_active_sort_idx").on(table.parentId, table.isActive, table.sortOrder),
    index("categories_service_active_idx").on(table.serviceType, table.isActive),
  ]
);

export const categoryAttributes = pgTable(
  "category_attributes",
  {
    id: serial("id").primaryKey(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    label: text("label").notNull(),
    inputType: text("input_type").notNull().default("text"),
    options: jsonb("options").$type<string[] | Record<string, string>>(),
    isRequired: boolean("is_required").notNull().default(false),
    isFilterable: boolean("is_filterable").notNull().default(false),
    isVisibleToBuyer: boolean("is_visible_to_buyer").notNull().default(true),
    icon: text("icon"),
    sortOrder: smallint("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("category_attributes_category_key_idx").on(table.categoryId, table.key),
    index("category_attributes_category_sort_idx").on(table.categoryId, table.sortOrder),
  ]
);

export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const wallets = pgTable("wallets", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  currency: text("currency").notNull().default("USD"),
  balanceCents: integer("balance_cents").notNull().default(0),
  pendingCents: integer("pending_cents").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const walletTransactions = pgTable(
  "wallet_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    type: text("type").notNull(), // deposit | withdraw | purchase | sale_release | refund | plan_fee | referral | referral_reversal
    amountCents: integer("amount_cents").notNull(),
    status: text("status").notNull().default("completed"), // completed | pending | failed | cancelled
    reference: text("reference").notNull(),
    relatedReference: text("related_reference"),
    description: text("description").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("wallet_transactions_user_type_status_created_idx").on(
      table.userId,
      table.type,
      table.status,
      table.createdAt
    ),
    index("wallet_transactions_user_reference_idx").on(table.userId, table.reference),
    index("wallet_transactions_user_related_reference_idx").on(
      table.userId,
      table.relatedReference
    ),
  ]
);

export const payoutAccounts = pgTable("payout_accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  method: text("method").notNull().default("bank"), // bank | wise | mobile_money | crypto
  accountName: text("account_name").notNull(),
  accountNumber: text("account_number").notNull(),
  bankName: text("bank_name").notNull(),
  currency: text("currency").notNull().default("USD"),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const listings = pgTable(
  "listings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    sellerId: uuid("seller_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdByAdminId: uuid("created_by_admin_id").references(() => users.id, { onDelete: "set null" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    category: text("category").notNull(),
    categoryLabel: text("category_label").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    description: text("description").notNull(),
    imageUrl: text("image_url").notNull(),
    platform: text("platform"),
    previewUrl: text("preview_url"),
    fulfillmentMode: text("fulfillment_mode").notNull().default("manual"),
    deliveryEstimate: text("delivery_estimate").notNull().default("Instant"),
    minQuantity: integer("min_quantity").notNull().default(1),
    maxQuantity: integer("max_quantity"),
    priceCents: integer("price_cents").notNull(),
    compareAtCents: integer("compare_at_cents"),
    currencyCode: text("currency_code").notNull().default("USD"),
    stock: integer("stock"),
    unitLabel: text("unit_label").notNull().default(""),
    badge: text("badge"),
    terms: text("terms"),
    isInstant: boolean("is_instant").notNull().default(false),
    isFeatured: boolean("is_featured").notNull().default(false),
    salesCount: integer("sales_count").notNull().default(0),
    viewsCount: integer("views_count").notNull().default(0),
    rating: real("rating").notNull().default(4.9),
    reviewCount: integer("review_count").notNull().default(0),
    highlights: jsonb("highlights").$type<string[]>().notNull().default([]),
    status: text("status").notNull().default("active"), // draft | pending_review | active | paused | sold_out | rejected | archived
    publishedAt: timestamp("published_at"),
    reviewedBy: integer("reviewed_by").references(() => admins.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at"),
    rejectionReason: text("rejection_reason"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    deletedAt: timestamp("deleted_at"),
  },
  (table) => [
    index("listings_status_category_published_idx").on(table.status, table.categoryId, table.publishedAt),
    index("listings_seller_status_idx").on(table.sellerId, table.status),
    index("listings_featured_status_idx").on(table.isFeatured, table.status),
    index("listings_creator_admin_idx").on(table.createdByAdminId),
  ]
);

export const listingAttributeValues = pgTable(
  "listing_attribute_values",
  {
    id: serial("id").primaryKey(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    categoryAttributeId: integer("category_attribute_id")
      .notNull()
      .references(() => categoryAttributes.id, { onDelete: "cascade" }),
    value: text("value"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("listing_attribute_values_listing_attribute_idx").on(table.listingId, table.categoryAttributeId),
    index("listing_attribute_values_attribute_idx").on(table.categoryAttributeId),
  ]
);

export const favorites = pgTable(
  "favorites",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("favorites_user_listing_idx").on(table.userId, table.listingId)]
);

export const orders = pgTable("orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderNumber: text("order_number").notNull().unique(),
  buyerId: uuid("buyer_id")
    .references(() => users.id, { onDelete: "set null" }),
  sellerId: uuid("seller_id")
    .references(() => users.id, { onDelete: "set null" }),
  listingId: uuid("listing_id").references(() => listings.id, { onDelete: "set null" }),
  listingTitle: text("listing_title").notNull(),
  listingCategory: text("listing_category").notNull(),
  quantity: integer("quantity").notNull().default(1),
  unitPriceCents: integer("unit_price_cents").notNull(),
  totalCents: integer("total_cents").notNull(),
  feeCents: integer("fee_cents").notNull().default(0),
  status: text("status").notNull().default("paid"), // paid | delivered | completed | disputed | refunded
  buyerNote: text("buyer_note").notNull().default(""),
  listingSnapshot: jsonb("listing_snapshot").$type<Partial<ListingOrderSnapshot>>().notNull().default({}),
  deliveryPayload: text("delivery_payload").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const orderDeliveryFiles = pgTable(
  "order_delivery_files",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    originalName: text("original_name").notNull(),
    storageKey: text("storage_key").notNull().unique(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("order_delivery_files_order_created_idx").on(table.orderId, table.createdAt)]
);

export interface ListingOrderSnapshot {
  sellerName: string;
  category: string;
  summary: string;
  description: string;
  imageUrl: string;
  platform: string | null;
  fulfillmentMode: string;
  deliveryEstimate: string;
  unitLabel: string;
  terms: string | null;
  attributes: Array<{ label: string; value: string | null }>;
}

export const orderMessages = pgTable("order_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  senderId: uuid("sender_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  senderRole: text("sender_role").notNull(), // buyer | seller | system
  body: text("body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const reviews = pgTable("reviews", {
  id: uuid("id").defaultRandom().primaryKey(),
  listingId: uuid("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  orderId: uuid("order_id")
    .unique()
    .references(() => orders.id, { onDelete: "set null" }),
  authorId: uuid("author_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  rating: integer("rating").notNull(),
  comment: text("comment").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const p2pAssets = pgTable(
  "p2p_assets",
  {
    symbol: text("symbol").primaryKey(),
    name: text("name").notNull(),
    logoUrl: text("logo_url").notNull(),
    color: text("color").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("p2p_assets_active_sort_idx").on(table.isActive, table.sortOrder)]
);

export const p2pNetworks = pgTable(
  "p2p_networks",
  {
    code: text("code").primaryKey(),
    name: text("name").notNull(),
    nativeToken: text("native_token").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("p2p_networks_active_sort_idx").on(table.isActive, table.sortOrder)]
);

export const p2pAssetNetworks = pgTable(
  "p2p_asset_networks",
  {
    assetSymbol: text("asset_symbol")
      .notNull()
      .references(() => p2pAssets.symbol, { onDelete: "cascade" }),
    networkCode: text("network_code")
      .notNull()
      .references(() => p2pNetworks.code, { onDelete: "restrict" }),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.assetSymbol, table.networkCode], name: "p2p_asset_networks_pk" }),
    index("p2p_asset_networks_network_idx").on(table.networkCode),
  ]
);

export const p2pOffers = pgTable("p2p_offers", {
  id: uuid("id").defaultRandom().primaryKey(),
  sellerId: uuid("seller_id").references(() => users.id, { onDelete: "set null" }),
  merchantName: text("merchant_name").notNull(),
  merchantInitials: text("merchant_initials").notNull(),
  merchantColor: text("merchant_color").notNull().default("#16a34a"),
  side: text("side").notNull(), // buy | sell
  asset: text("asset")
    .notNull()
    .default("USDT")
    .references(() => p2pAssets.symbol, { onDelete: "restrict" }),
  fiatCurrency: text("fiat_currency").notNull().default("NGN"), // NGN | USD | EUR | GBP
  pricePerUnit: real("price_per_unit").notNull(),
  minAmount: integer("min_amount").notNull(),
  maxAmount: integer("max_amount").notNull(),
  availableAmount: real("available_amount").notNull(),
  paymentMethod: text("payment_method").notNull(),
  completionRate: integer("completion_rate").notNull().default(98),
  tradesCount: integer("trades_count").notNull().default(120),
  isVerified: boolean("is_verified").notNull().default(true),
  status: text("status").notNull().default("active"), // active | paused
  terms: text("terms").notNull().default("Fast release once payment reflects. No third-party transfers."),
  network: text("network").notNull().default(""),
  paymentInstructions: text("payment_instructions").notNull().default(""),
  receiveAddress: text("receive_address"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const giftCardBrands = pgTable(
  "gift_card_brands",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    imageUrl: text("image_url").notNull(),
    color: text("color").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("gift_card_brands_active_sort_idx").on(table.isActive, table.sortOrder),
  ]
);

export const giftCardOffers = pgTable("gift_card_offers", {
  id: uuid("id").defaultRandom().primaryKey(),
  sellerId: uuid("seller_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  brandId: integer("brand_id")
    .notNull()
    .references(() => giftCardBrands.id, { onDelete: "restrict" }),
  brand: text("brand").notNull(),
  category: text("category").notNull().default("Shopping"), // Shopping | Gaming | Streaming | Software
  region: text("region").notNull().default("US"),
  faceValueCents: integer("face_value_cents").notNull(),
  priceCents: integer("price_cents").notNull(),
  stock: integer("stock").notNull().default(20),
  color: text("color").notNull().default("#f59e0b"),
  isInstant: boolean("is_instant").notNull().default(true),
  status: text("status").notNull().default("active"), // active | paused
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/**
 * Unified persisted orders for all domain-specific service hubs:
 * boost | number | proxy | topup | bill | premium | gift | domain | giftcard | gaming | p2p | website_project | package
 */
export const serviceOrders = pgTable("service_orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  reference: text("reference").notNull().unique(),
  idempotencyKey: text("idempotency_key"),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  merchantId: uuid("merchant_id").references(() => users.id, { onDelete: "set null" }),
  serviceType: text("service_type").notNull(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull().default(""),
  amountCents: integer("amount_cents").notNull(),
  status: text("status").notNull().default("active"), // pending | active | processing | delivered | completed | cancelled | refunded | disputed
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
  deliveryPayload: text("delivery_payload").notNull().default(""),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("service_orders_p2p_idempotency_idx")
    .on(table.idempotencyKey)
    .where(sql`${table.serviceType} = 'p2p' AND ${table.idempotencyKey} IS NOT NULL`),
 uniqueIndex("service_orders_giftcard_idempotency_idx")
   .on(table.idempotencyKey)
   .where(sql`${table.serviceType} = 'giftcard' AND ${table.idempotencyKey} IS NOT NULL`),
 uniqueIndex("service_orders_premium_idempotency_idx")
   .on(table.idempotencyKey)
   .where(sql`${table.serviceType} = 'premium' AND ${table.idempotencyKey} IS NOT NULL`),
  uniqueIndex("service_orders_boost_idempotency_idx")
    .on(table.idempotencyKey)
    .where(sql`${table.serviceType} = 'boost' AND ${table.idempotencyKey} IS NOT NULL`),
  uniqueIndex("service_orders_topup_idempotency_idx")
    .on(table.idempotencyKey)
    .where(sql`${table.serviceType} = 'topup' AND ${table.idempotencyKey} IS NOT NULL`),
]);

export const topupOrders = pgTable(
  "topup_orders",
  {
    serviceOrderId: uuid("service_order_id")
      .primaryKey()
      .references(() => serviceOrders.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("reloadly"),
    providerTransactionId: text("provider_transaction_id"),
    operatorTransactionId: text("operator_transaction_id"),
    customIdentifier: text("custom_identifier").notNull().unique(),
    operatorId: text("operator_id").notNull(),
    operatorName: text("operator_name").notNull(),
    countryCode: char("country_code", { length: 2 }).notNull(),
    productType: text("product_type").notNull(),
    recipientMasked: text("recipient_masked").notNull(),
    providerAmount: numeric("provider_amount", { precision: 18, scale: 8 }).notNull(),
    providerCurrencyCode: char("provider_currency_code", { length: 3 }).notNull().default("USD"),
    destinationAmount: numeric("destination_amount", { precision: 18, scale: 8 }),
    destinationCurrencyCode: char("destination_currency_code", { length: 3 }).notNull(),
    status: text("status").notNull().default("submitting"),
    providerStatus: text("provider_status"),
    refundedCents: integer("refunded_cents").notNull().default(0),
    lastCheckedAt: timestamp("last_checked_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("topup_orders_provider_transaction_idx")
      .on(table.provider, table.providerTransactionId)
      .where(sql`${table.providerTransactionId} IS NOT NULL`),
    index("topup_orders_status_created_idx").on(table.status, table.createdAt),
    index("topup_orders_country_created_idx").on(table.countryCode, table.createdAt),
  ],
);

export const numberProviders = pgTable(
  "number_providers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    protocol: text("protocol").notNull(),
    adapter: text("adapter").notNull(),
    coverage: text("coverage").notNull().default(""),
    costFrom: text("cost_from").notNull().default(""),
    apiKeyEnv: text("api_key_env").notNull(),
    baseUrl: text("base_url").notNull().default(""),
    isEnabled: boolean("is_enabled").notNull().default(false),
    isDefault: boolean("is_default").notNull().default(false),
    priority: integer("priority").notNull().default(100),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("number_providers_enabled_order_idx").on(table.isEnabled, table.isDefault, table.priority),
    uniqueIndex("number_providers_single_default_idx")
      .on(table.isDefault)
      .where(sql`${table.isDefault} = true`),
  ],
);

export const numberOrders = pgTable(
  "number_orders",
  {
    serviceOrderId: uuid("service_order_id")
      .primaryKey()
      .references(() => serviceOrders.id, { onDelete: "cascade" }),
    providerId: uuid("provider_id").notNull().references(() => numberProviders.id, { onDelete: "restrict" }),
    providerOrderId: text("provider_order_id"),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    countryCode: char("country_code", { length: 2 }).notNull(),
    serviceCode: text("service_code").notNull(),
    serviceName: text("service_name").notNull(),
    operatorId: integer("operator_id"),
    phoneNumber: text("phone_number").notNull().default(""),
    providerPriceCents: integer("provider_price_cents").notNull(),
    providerStatus: text("provider_status").notNull().default("provisioning"),
    status: text("status").notNull().default("provisioning"),
    otpCode: text("otp_code").notNull().default(""),
    expiresAt: timestamp("expires_at").notNull(),
    refundedCents: integer("refunded_cents").notNull().default(0),
    lastCheckedAt: timestamp("last_checked_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("number_orders_provider_order_idx")
      .on(table.providerId, table.providerOrderId)
      .where(sql`${table.providerOrderId} IS NOT NULL`),
    index("number_orders_status_expiry_idx").on(table.status, table.expiresAt),
  ],
);

export const socialPlatforms = pgTable("social_platforms", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  color: text("color").notNull(),
  imagePath: text("image_path").notNull(),
  placeholder: text("placeholder").notNull(),
  allowedHosts: jsonb("allowed_hosts").$type<string[]>().notNull().default([]),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const boostProviders = pgTable("boost_providers", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  adapter: text("adapter").notNull(),
  isEnabled: boolean("is_enabled").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const boostServiceMappings = pgTable(
  "boost_service_mappings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    providerId: uuid("provider_id").notNull().references(() => boostProviders.id, { onDelete: "cascade" }),
    providerProductCode: text("provider_product_code").notNull(),
    providerServiceName: text("provider_service_name").notNull(),
    displayName: text("display_name").notNull().default(""),
    providerCategory: text("provider_category").notNull().default(""),
    platformCode: text("platform_code").notNull().default("unclassified"),
    serviceType: text("service_type").notNull().default("other"),
    providerRate: numeric("provider_rate", { precision: 18, scale: 8 }).notNull(),
    currencyCode: text("currency_code").notNull().default("USD"),
    minQuantity: integer("min_quantity").notNull(),
    maxQuantity: integer("max_quantity").notNull(),
    refillSupported: boolean("refill_supported").notNull().default(false),
    cancelSupported: boolean("cancel_supported").notNull().default(false),
    policyStatus: text("policy_status").notNull().default("pending_review"),
    policyReviewedBy: uuid("policy_reviewed_by").references(() => users.id, { onDelete: "set null" }),
    policyReviewedAt: timestamp("policy_reviewed_at"),
    testStatus: text("test_status").notNull().default("untested"),
    testReviewedBy: uuid("test_reviewed_by").references(() => users.id, { onDelete: "set null" }),
    testReviewedAt: timestamp("test_reviewed_at"),
    isActive: boolean("is_active").notNull().default(false),
    lastSyncedAt: timestamp("last_synced_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("boost_service_mappings_provider_code_idx").on(table.providerId, table.providerProductCode),
    index("boost_service_mappings_sellable_idx").on(table.isActive, table.platformCode, table.serviceType),
  ],
);

export const boostOrders = pgTable(
  "boost_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    serviceOrderId: uuid("service_order_id").notNull().unique().references(() => serviceOrders.id, { onDelete: "cascade" }),
    serviceMappingId: uuid("service_mapping_id").notNull().references(() => boostServiceMappings.id, { onDelete: "restrict" }),
    providerId: uuid("provider_id").notNull().references(() => boostProviders.id, { onDelete: "restrict" }),
    providerOrderId: text("provider_order_id"),
    targetUrl: text("target_url").notNull(),
    quantity: integer("quantity").notNull(),
    deliveredQuantity: integer("delivered_quantity").notNull().default(0),
    remainingQuantity: integer("remaining_quantity"),
    status: text("status").notNull().default("submitting"),
    providerStatus: text("provider_status"),
    refundedCents: integer("refunded_cents").notNull().default(0),
    lastCheckedAt: timestamp("last_checked_at"),
    cancellationRequestedAt: timestamp("cancellation_requested_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("boost_orders_provider_status_idx").on(table.providerId, table.status),
    index("boost_orders_provider_order_idx").on(table.providerOrderId),
  ],
);

export const boostServiceTests = pgTable(
  "boost_service_tests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    serviceMappingId: uuid("service_mapping_id").notNull().references(() => boostServiceMappings.id, { onDelete: "cascade" }),
    providerId: uuid("provider_id").notNull().references(() => boostProviders.id, { onDelete: "restrict" }),
    createdBy: uuid("created_by").notNull().references(() => users.id, { onDelete: "cascade" }),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    providerOrderId: text("provider_order_id"),
    targetUrl: text("target_url").notNull(),
    quantity: integer("quantity").notNull(),
    deliveredQuantity: integer("delivered_quantity").notNull().default(0),
    remainingQuantity: integer("remaining_quantity"),
    status: text("status").notNull().default("submitting"),
    providerStatus: text("provider_status"),
    lastCheckedAt: timestamp("last_checked_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("boost_service_tests_mapping_created_idx").on(table.serviceMappingId, table.createdAt),
    index("boost_service_tests_provider_order_idx").on(table.providerOrderId),
  ],
);

export const premiumCategories = pgTable(
 "premium_categories",
 {
   id: uuid("id").defaultRandom().primaryKey(),
   slug: text("slug").notNull().unique(),
   name: text("name").notNull(),
   description: text("description").notNull().default(""),
   icon: text("icon").notNull().default("sparkles"),
   isActive: boolean("is_active").notNull().default(true),
   sortOrder: integer("sort_order").notNull().default(0),
   createdAt: timestamp("created_at").defaultNow().notNull(),
   updatedAt: timestamp("updated_at").defaultNow().notNull(),
 },
 (table) => [index("premium_categories_active_order_idx").on(table.isActive, table.sortOrder)],
);

export const premiumServices = pgTable(
 "premium_services",
 {
   id: uuid("id").defaultRandom().primaryKey(),
   categoryId: uuid("category_id").references(() => premiumCategories.id, { onDelete: "set null" }),
   code: text("code").notNull().unique(),
   slug: text("slug").notNull().unique(),
   name: text("name").notNull(),
   shortDescription: text("short_description").notNull().default(""),
   description: text("description").notNull().default(""),
   imageUrl: text("image_url").notNull(),
   icon: text("icon").notNull().default("sparkles"),
   color: text("color").notNull().default("#16a34a"),
   recipientTypes: jsonb("recipient_types").$type<string[]>().notNull().default([]),
   eligibilityRules: jsonb("eligibility_rules").$type<string[]>().notNull().default([]),
   restrictions: text("restrictions").notNull().default(""),
   activationGuide: jsonb("activation_guide").$type<PremiumActivationGuide>().notNull(),
   fulfillmentMethod: text("fulfillment_method").notNull().default("manual_fulfillment"),
   isActive: boolean("is_active").notNull().default(false),
   isFeatured: boolean("is_featured").notNull().default(false),
   sortOrder: integer("sort_order").notNull().default(0),
   createdAt: timestamp("created_at").defaultNow().notNull(),
   updatedAt: timestamp("updated_at").defaultNow().notNull(),
 },
 (table) => [index("premium_services_active_category_order_idx").on(table.isActive, table.categoryId, table.sortOrder)],
);

export const premiumPlans = pgTable(
 "premium_plans",
 {
   id: uuid("id").defaultRandom().primaryKey(),
   serviceId: uuid("service_id").notNull().references(() => premiumServices.id, { onDelete: "restrict" }),
   code: text("code").notNull(),
   name: text("name").notNull(),
   durationValue: smallint("duration_value").notNull(),
   durationUnit: text("duration_unit").notNull(),
   durationLabel: text("duration_label").notNull(),
   currencyCode: text("currency_code").notNull().default("USD"),
   priceCents: integer("price_cents").notNull(),
   compareAtCents: integer("compare_at_cents"),
   serviceFeeCents: integer("service_fee_cents").notNull().default(0),
   recipientFields: jsonb("recipient_fields").$type<PremiumRecipientField[]>().notNull(),
   supportedRegions: jsonb("supported_regions").$type<string[]>().notNull().default([]),
   instructions: text("instructions").notNull().default(""),
   estimatedFulfillmentMinutes: integer("estimated_fulfillment_minutes"),
   maxQuantity: smallint("max_quantity").notNull().default(1),
   isActive: boolean("is_active").notNull().default(false),
   isFeatured: boolean("is_featured").notNull().default(false),
   sortOrder: integer("sort_order").notNull().default(0),
   createdAt: timestamp("created_at").defaultNow().notNull(),
   updatedAt: timestamp("updated_at").defaultNow().notNull(),
 },
 (table) => [
   uniqueIndex("premium_plans_service_code_idx").on(table.serviceId, table.code),
   index("premium_plans_active_order_idx").on(table.serviceId, table.isActive, table.sortOrder),
 ],
);

export const premiumOrders = pgTable(
 "premium_orders",
 {
   id: uuid("id").defaultRandom().primaryKey(),
   serviceOrderId: uuid("service_order_id").notNull().unique().references(() => serviceOrders.id, { onDelete: "cascade" }),
   planId: uuid("plan_id").notNull().references(() => premiumPlans.id, { onDelete: "restrict" }),
   status: text("status").notNull().default("queued"),
   fulfillmentMethod: text("fulfillment_method").notNull().default("manual_fulfillment"),
   recipientCiphertext: text("recipient_ciphertext").notNull(),
   requestHash: text("request_hash").notNull(),
   primaryIdentifierType: text("primary_identifier_type").notNull(),
   primaryIdentifierMasked: text("primary_identifier_masked").notNull(),
   regionCode: char("region_code", { length: 2 }),
   activationGuideSnapshot: jsonb("activation_guide_snapshot").$type<PremiumActivationGuide>().notNull(),
   instructionsSnapshot: text("instructions_snapshot").notNull().default(""),
   estimatedFulfillmentMinutes: integer("estimated_fulfillment_minutes"),
   createdAt: timestamp("created_at").defaultNow().notNull(),
   updatedAt: timestamp("updated_at").defaultNow().notNull(),
 },
 (table) => [
   index("premium_orders_status_created_idx").on(table.status, table.createdAt),
   index("premium_orders_plan_idx").on(table.planId),
 ],
);

export const premiumOrderEvents = pgTable(
 "premium_order_events",
 {
   id: uuid("id").defaultRandom().primaryKey(),
   premiumOrderId: uuid("premium_order_id").notNull().references(() => premiumOrders.id, { onDelete: "cascade" }),
   eventType: text("event_type").notNull(),
   oldStatus: text("old_status"),
   newStatus: text("new_status"),
   actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
   message: text("message").notNull().default(""),
   isCustomerVisible: boolean("is_customer_visible").notNull().default(false),
   createdAt: timestamp("created_at").defaultNow().notNull(),
 },
 (table) => [index("premium_order_events_timeline_idx").on(table.premiumOrderId, table.createdAt)],
);

export const giftCategories = pgTable(
  "gift_categories",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("gift_categories_active_sort_idx").on(table.isActive, table.sortOrder),
  ]
);

export const giftCatalogItems = pgTable(
  "gift_catalog_items",
  {
    id: text("id").primaryKey(),
    categoryId: text("category_id")
      .notNull()
      .references(() => giftCategories.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description").notNull(),
    imageUrl: text("image_url").notNull(),
    fulfillmentMode: text("fulfillment_mode").notNull().default("physical"),
    currencyCode: text("currency_code").notNull().default("USD"),
    priceCents: integer("price_cents").notNull(),
    stockQuantity: integer("stock_quantity"),
    deliveryMinDays: integer("delivery_min_days").notNull().default(1),
    deliveryCountries: jsonb("delivery_countries").$type<string[]>().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    soldCount: integer("sold_count").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("gift_catalog_items_active_sort_idx").on(table.isActive, table.sortOrder),
    check("gift_catalog_items_price_positive", sql`${table.priceCents} > 0`),
    check("gift_catalog_items_stock_nonnegative", sql`${table.stockQuantity} IS NULL OR ${table.stockQuantity} >= 0`),
  ]
);

export const giftOrders = pgTable(
  "gift_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    serviceOrderId: uuid("service_order_id")
      .notNull()
      .unique()
      .references(() => serviceOrders.id, { onDelete: "cascade" }),
    buyerId: uuid("buyer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    giftId: text("gift_id")
      .notNull()
      .references(() => giftCatalogItems.id, { onDelete: "restrict" }),
    idempotencyKey: text("idempotency_key").notNull(),
    requestHash: text("request_hash").notNull(),
    productNameSnapshot: text("product_name_snapshot").notNull(),
    imageUrlSnapshot: text("image_url_snapshot").notNull(),
    fulfillmentModeSnapshot: text("fulfillment_mode_snapshot").notNull(),
    recipientCiphertext: text("recipient_ciphertext").notNull(),
    deliveryPayloadCiphertext: text("delivery_payload_ciphertext"),
    stockReserved: boolean("stock_reserved").notNull().default(false),
    requestedDeliveryDate: date("requested_delivery_date"),
    trackingNumber: text("tracking_number"),
    trackingUrl: text("tracking_url"),
    status: text("status").notNull().default("pending"),
    shippedAt: timestamp("shipped_at"),
    deliveredAt: timestamp("delivered_at"),
    cancelledAt: timestamp("cancelled_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("gift_orders_buyer_idempotency_idx").on(table.buyerId, table.idempotencyKey),
    index("gift_orders_status_created_idx").on(table.status, table.createdAt),
    index("gift_orders_gift_created_idx").on(table.giftId, table.createdAt),
  ]
);

export const giftDeliveryEvents = pgTable(
  "gift_delivery_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    giftOrderId: uuid("gift_order_id")
      .notNull()
      .references(() => giftOrders.id, { onDelete: "cascade" }),
    previousStatus: text("previous_status"),
    status: text("status").notNull(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("gift_delivery_events_order_created_idx").on(table.giftOrderId, table.createdAt),
  ]
);

export interface WebsiteProjectTypeField {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "select" | "checkbox";
  required: boolean;
  options?: string[];
  placeholder?: string;
  hint?: string;
}

export const websiteProjectTypes = pgTable(
  "website_project_types",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    fields: jsonb("fields").$type<WebsiteProjectTypeField[]>().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("website_project_types_active_sort_idx").on(table.isActive, table.sortOrder)]
);

export const websiteProjectRequests = pgTable(
  "website_project_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reference: text("reference").notNull().unique(),
    idempotencyKey: text("idempotency_key"),
    kind: text("kind").notNull().default("custom"),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    websiteTypeId: integer("website_type_id")
      .references(() => websiteProjectTypes.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    businessName: text("business_name").notNull().default(""),
    domain: text("domain").notNull().default(""),
    description: text("description").notNull(),
    expectedPages: integer("expected_pages"),
    referenceUrls: jsonb("reference_urls").$type<string[]>().notNull().default([]),
    preferredColors: text("preferred_colors").notNull().default(""),
    budgetMinCents: integer("budget_min_cents"),
    budgetMaxCents: integer("budget_max_cents"),
    currencyCode: text("currency_code").notNull().default("USD"),
    preferredDeliveryDate: date("preferred_delivery_date", { mode: "string" }),
    customerNotes: text("customer_notes").notNull().default(""),
    answers: jsonb("answers").$type<Record<string, string | number | boolean>>().notNull().default({}),
    status: text("status").notNull().default("submitted"),
    assignedAdminId: uuid("assigned_admin_id").references(() => users.id, { onDelete: "set null" }),
    paidAt: timestamp("paid_at"),
    startedAt: timestamp("started_at"),
    expectedDeliveryAt: timestamp("expected_delivery_at"),
    completedAt: timestamp("completed_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("website_project_requests_user_idempotency_idx").on(table.userId, table.idempotencyKey),
    uniqueIndex("website_project_requests_order_id_idx").on(table.orderId),
    index("website_project_requests_user_created_idx").on(table.userId, table.createdAt),
    index("website_project_requests_status_created_idx").on(table.status, table.createdAt),
  ]
);

export const websiteProjectQuotes = pgTable(
  "website_project_quotes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reference: text("reference").notNull().unique(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => websiteProjectRequests.id, { onDelete: "cascade" }),
    createdByAdminId: uuid("created_by_admin_id").references(() => users.id, { onDelete: "set null" }),
    version: integer("version").notNull(),
    status: text("status").notNull().default("sent"),
    scope: text("scope").notNull(),
    deliverables: jsonb("deliverables").$type<string[]>().notNull().default([]),
    amountCents: integer("amount_cents").notNull(),
    currencyCode: text("currency_code").notNull(),
    deliveryDays: integer("delivery_days").notNull(),
    revisionLimit: integer("revision_limit").notNull().default(2),
    customerNote: text("customer_note").notNull().default(""),
    expiresAt: timestamp("expires_at"),
    sentAt: timestamp("sent_at").defaultNow().notNull(),
    acceptedAt: timestamp("accepted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("website_project_quotes_request_version_idx").on(table.requestId, table.version),
    index("website_project_quotes_request_status_idx").on(table.requestId, table.status),
    check("website_project_quotes_amount_positive_check", sql`${table.amountCents} > 0`),
  ]
);

export const websiteProjectMessages = pgTable(
  "website_project_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => websiteProjectRequests.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    senderRole: text("sender_role").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("website_project_messages_request_created_idx").on(table.requestId, table.createdAt)]
);

export const p2pMessages = pgTable(
  "p2p_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => serviceOrders.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("p2p_messages_order_created_idx").on(table.orderId, table.createdAt)]
);

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  category: text("category").notNull().default("general"), // order | wallet | security | promo | general
  title: text("title").notNull(),
  body: text("body").notNull(),
  url: text("url").notNull().default("/dashboard"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const kycSubmissions = pgTable("kyc_submissions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  scope: text("scope").notNull().default("personal"), // personal | business
  fullName: text("full_name").notNull(),
  documentType: text("document_type").notNull(), // passport | national_id | drivers_license | business_reg
  documentNumber: text("document_number").notNull(),
  country: text("country").notNull(),
  businessName: text("business_name").notNull().default(""),
  notes: text("notes").notNull().default(""),
  status: text("status").notNull().default("pending"), // pending | approved | rejected
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const referrals = pgTable(
  "referrals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    referrerId: uuid("referrer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    referredUserId: uuid("referred_user_id").references(() => users.id, { onDelete: "set null" }),
    referredName: text("referred_name").notNull(),
    event: text("event").notNull().default("signup"), // signup | first_completed_order | test_activity
    rewardCents: integer("reward_cents").notNull().default(0),
    status: text("status").notNull().default("pending"), // pending | paid | expired
    qualificationReference: text("qualification_reference"),
    qualifiedAt: timestamp("qualified_at"),
    payoutAt: timestamp("payout_at"),
    reversedAt: timestamp("reversed_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("referrals_referred_user_unique_idx")
      .on(table.referredUserId)
      .where(sql`${table.referredUserId} IS NOT NULL`),
    index("referrals_referrer_created_idx").on(table.referrerId, table.createdAt),
    index("referrals_status_qualified_idx").on(table.status, table.qualifiedAt),
  ]
);

export const waitlistEntries = pgTable("waitlist_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  topic: text("topic").notNull().default("crypto-p2p"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const supportTickets = pgTable("support_tickets", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  email: text("email").notNull(),
  subject: text("subject").notNull(),
  category: text("category").notNull().default("general"),
  message: text("message").notNull(),
  status: text("status").notNull().default("open"), // open | answered | closed
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const sellerStories = pgTable("seller_stories", {
  id: uuid("id").defaultRandom().primaryKey(),
  sellerId: uuid("seller_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  caption: text("caption").notNull(),
  imageUrl: text("image_url").notNull(),
  tone: text("tone").notNull().default("#16a34a"),
  ctaLabel: text("cta_label").notNull().default("View offer"),
  ctaUrl: text("cta_url").notNull().default("/marketplace"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
