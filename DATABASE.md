# Greenland — Database Schema & Seed Data Reference

Complete reference for the PostgreSQL database used by the Greenland Next.js application. Use this document to recreate the database on any PostgreSQL host (local Postgres, Supabase, Neon, Railway, RDS, etc.) either with **Drizzle ORM** or with **plain SQL**.

---

## 1. Overview & Quick Setup

| Property | Value |
| --- | --- |
| **Database Engine** | PostgreSQL 15+ (uses built-in `gen_random_uuid()`; on PG < 13 run `CREATE EXTENSION IF NOT EXISTS pgcrypto;`) |
| **ORM** | Drizzle ORM (`drizzle-orm/pg-core`, `pg` driver) |
| **Schema File** | `src/db/schema.ts` |
| **DB Client** | `src/db/index.ts` |
| **Seed Script** | `src/db/seed.ts` (idempotent — safe to run multiple times) |
| **Drizzle Config** | `drizzle.config.ts` |
| **Environment Variable** | `DATABASE_URL` in `.env.local` |
| **Total Tables** | **30** in the current schema (all in the `public` schema) |

> The table summary and plain-SQL dump below are a historical reference. For a current database, use the checked-in Drizzle migrations and `npm run db:seed`; gift-card brands and the current fulfillment flow are maintained there.

### Conventions
- **Primary keys**: Domain rows use `uuid` with `DEFAULT gen_random_uuid()`; the gift-card brand catalog uses a serial integer key.
- **Money values**: Stored as **integer cents in USD** (`*_cents`, e.g., `2100` = `$21.00`). Negative values in `wallet_transactions.amount_cents` represent debits.
- **Enum-like fields**: Stored as `text` (no PostgreSQL `CREATE TYPE` enums) for easy migrations; allowed values are listed in each table's column notes.
- **Timestamps**: `timestamp without time zone` (UTC), defaulting to `now()`.
- **Structured payloads**: `jsonb` (`users.two_factor_recovery_codes`, `listings.highlights`, `service_orders.details`).

### Option A — Create with Drizzle (Recommended)
1. Set `DATABASE_URL` in `.env.local`. Do not put database credentials in the Drizzle config.
2. Apply the checked-in migrations and seed the database:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
3. When you change `src/db/schema.ts`, create and apply a migration:
   ```bash
   npm run db:generate
   npm run db:migrate
   ```

### Option B — Create with Plain SQL
1. Create an empty PostgreSQL database (e.g., `CREATE DATABASE app_db;`).
2. The hand-written SQL in Sections 6–7 is a historical snapshot and does not include the full current schema. Prefer Option A for current deployments.

---

## 2. Table Summary (20 Tables)

| # | Group | Table Name | Drizzle Export | Seeded Rows | Purpose |
| --- | --- | --- | --- | :---: | --- |
| 1 | Auth & Users | `users` | `users` | 5 | Accounts (customers, sellers, admins), KYC, 2FA, storefront & P2P settings |
| 2 | Auth & Users | `sessions` | `sessions` | 0 | Active login sessions (SHA-256 hashed tokens) |
| 3 | Auth & Users | `password_reset_tokens` | `passwordResetTokens` | 0 | One-time password reset tokens (30-min TTL) |
| 4 | Wallet & Payouts | `wallets` | `wallets` | 5 | One USD wallet per user (available + pending escrow balance) |
| 5 | Wallet & Payouts | `wallet_transactions` | `walletTransactions` | 6* | Immutable ledger of deposits, withdrawals, purchases, releases, refunds, fees |
| 6 | Wallet & Payouts | `payout_accounts` | `payoutAccounts` | 2 | Saved withdrawal destinations (bank, Wise, mobile money, crypto) |
| 7 | Marketplace | `listings` | `listings` | 18 | Public marketplace products & services across 9 categories |
| 8 | Marketplace | `favorites` | `favorites` | 2 | User-bookmarked listings |
| 9 | Marketplace | `orders` | `orders` | 2 | Marketplace escrow orders |
| 10 | Marketplace | `order_messages` | `orderMessages` | 5 | Order-linked chat messages (buyer, seller, system) |
| 11 | Marketplace | `reviews` | `reviews` | 3 | Verified buyer reviews on listings |
| 12 | Service Hubs | `p2p_offers` | `p2pOffers` | 8 | Crypto P2P buy/sell merchant advertisements |
| 13 | Service Hubs | `gift_card_brands` | `giftCardBrands` | 21 | Brand catalog, categories, local artwork and active state |
| 14 | Service Hubs | `gift_card_offers` | `giftCardOffers` | 8 | Seller inventory linked to the brand catalog |
| 15 | Service Hubs | `service_orders` | `serviceOrders` | 6 | Unified orders for all 13 service hubs (boost, numbers, proxies, top-ups, bills, etc.) |
| 16 | Engagement | `notifications` | `notifications` | 6 | In-app notification center items |
| 17 | Compliance | `kyc_submissions` | `kycSubmissions` | 0 | Personal & business identity verification submissions |
| 18 | Growth | `referrals` | `referrals` | 3 | Referral tracking & reward payouts |
| 19 | Growth | `seller_stories` | `sellerStories` | 4 | Promotional seller stories shown on buyer dashboards |
| 20 | Public / Support | `waitlist_entries` | `waitlistEntries` | 0 | Crypto P2P launch waitlist emails |
| 21 | Public / Support | `support_tickets` | `supportTickets` | 0 | Customer & guest support tickets |

> \* `src/db/seed.ts` inserts 6 `wallet_transactions` on a fresh database (5 initial deposits + `ORD-GL10482`). In the live sandbox preview database, there is also a 7th seeded row (`ORD-GL10465`) retained from the initial seed pass — both are included in the SQL script in Section 7. Runtime data such as active `sessions` and any manually registered test accounts are excluded from this reference.

---

## 3. Relationships, Unique Constraints & Indexes

### Foreign Keys (26 listed for the core tables)

| Child Table.Column | References | On Delete |
| --- | --- | --- |
| `sessions.user_id` | `users.id` | `CASCADE` |
| `wallets.user_id` | `users.id` | `CASCADE` |
| `wallet_transactions.user_id` | `users.id` | `CASCADE` |
| `payout_accounts.user_id` | `users.id` | `CASCADE` |
| `listings.seller_id` | `users.id` | `CASCADE` |
| `favorites.user_id` | `users.id` | `CASCADE` |
| `favorites.listing_id` | `listings.id` | `CASCADE` |
| `orders.buyer_id` | `users.id` | `CASCADE` |
| `orders.seller_id` | `users.id` | `CASCADE` |
| `orders.listing_id` | `listings.id` | `SET NULL` |
| `order_messages.order_id` | `orders.id` | `CASCADE` |
| `order_messages.sender_id` | `users.id` | `CASCADE` |
| `reviews.listing_id` | `listings.id` | `CASCADE` |
| `reviews.order_id` | `orders.id` | `SET NULL` |
| `reviews.author_id` | `users.id` | `CASCADE` |
| `p2p_offers.seller_id` | `users.id` | `SET NULL` |
| `gift_card_offers.brand_id` | `gift_card_brands.id` | `RESTRICT` |
| `gift_card_offers.seller_id` | `users.id` | `CASCADE` |
| `service_orders.user_id` | `users.id` | `CASCADE` |
| `service_orders.merchant_id` | `users.id` | `SET NULL` |
| `notifications.user_id` | `users.id` | `CASCADE` |
| `kyc_submissions.user_id` | `users.id` | `CASCADE` |
| `referrals.referrer_id` | `users.id` | `CASCADE` |
| `referrals.referred_user_id` | `users.id` | `SET NULL` |
| `support_tickets.user_id` | `users.id` | `SET NULL` |
| `seller_stories.seller_id` | `users.id` | `CASCADE` |

> Note: `users.referred_by_id` is a nullable `uuid` column without an enforced foreign-key constraint.

### Unique Constraints & Indexes
- `users_email_unique` — `UNIQUE (email)`
- `users_referral_code_unique` — `UNIQUE (referral_code)`
- `users_store_slug_unique` — `UNIQUE (store_slug)`
- `sessions_token_hash_unique` — `UNIQUE (token_hash)`
- `password_reset_tokens_token_hash_unique` — `UNIQUE (token_hash)`
- `wallets_user_id_unique` — `UNIQUE (user_id)`
- `listings_slug_unique` — `UNIQUE (slug)`
- `favorites_user_listing_idx` — `UNIQUE INDEX (user_id, listing_id)`
- `orders_order_number_unique` — `UNIQUE (order_number)`
- `reviews_order_id_unique` — `UNIQUE (order_id)`
- `service_orders_reference_unique` — `UNIQUE (reference)`
- `waitlist_entries_email_unique` — `UNIQUE (email)`

---

## 4. Detailed Table & Column Reference

### 4.1 `users`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `name` | `name` | `text` | NO | — | Full display name |
| `email` | `email` | `text` | NO | — | **UNIQUE** (stored lowercase) |
| `password_hash` | `passwordHash` | `text` | NO | — | bcrypt hash (cost 10) |
| `role` | `role` | `text` | NO | `'customer'` | `customer` \| `seller` \| `admin` |
| `country` | `country` | `text` | NO | `'United States'` | User's country |
| `preferred_currency` | `preferredCurrency` | `text` | NO | `'USD'` | `USD` \| `EUR` \| `GBP` \| `NGN` \| `CAD` \| `GHS` |
| `avatar_color` | `avatarColor` | `text` | NO | `'#16a34a'` | Hex color for initials avatar |
| `is_verified` | `isVerified` | `boolean` | NO | `false` | Verified badge flag |
| `email_verified_at` | `emailVerifiedAt` | `timestamp` | YES | `NULL` | Timestamp when email was verified |
| `two_factor_enabled` | `twoFactorEnabled` | `boolean` | NO | `false` | 2FA toggle |
| `two_factor_recovery_codes` | `twoFactorRecoveryCodes` | `jsonb` | NO | `'[]'::jsonb` | `string[]` of `XXXX-XXXX` codes |
| `referral_code` | `referralCode` | `text` | YES | `NULL` | **UNIQUE** invite code (e.g., `ALEX2026`) |
| `referred_by_id` | `referredById` | `uuid` | YES | `NULL` | Optional referrer user UUID (no FK) |
| `kyc_status` | `kycStatus` | `text` | NO | `'none'` | `none` \| `pending` \| `approved` \| `rejected` |
| `kyc_level` | `kycLevel` | `integer` | NO | `0` | `0`–`3` |
| `business_kyc_status` | `businessKycStatus` | `text` | NO | `'none'` | `none` \| `pending` \| `approved` \| `rejected` |
| `bio` | `bio` | `text` | NO | `''` | Personal or store introduction |
| `store_name` | `storeName` | `text` | YES | `NULL` | Public seller storefront name |
| `store_slug` | `storeSlug` | `text` | YES | `NULL` | **UNIQUE** URL slug (`/store/{slug}`) |
| `seller_plan` | `sellerPlan` | `text` | NO | `'none'` | `none` \| `starter` \| `professional` \| `business` |
| `seller_rating` | `sellerRating` | `real` | NO | `4.9` | Average seller rating (`0.0`–`5.0`) |
| `seller_sales_count` | `sellerSalesCount` | `integer` | NO | `0` | Completed seller orders count |
| `p2p_display_name` | `p2pDisplayName` | `text` | YES | `NULL` | Optional P2P merchant alias |
| `p2p_bio` | `p2pBio` | `text` | NO | `''` | Default P2P trading terms |
| `vacation_mode` | `vacationMode` | `boolean` | NO | `false` | Seller vacation toggle |
| `auto_reply` | `autoReply` | `text` | NO | `''` | Seller order-chat auto-reply |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | Account creation time |

### 4.2 `sessions`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `user_id` | `userId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE |
| `token_hash` | `tokenHash` | `text` | NO | — | **UNIQUE** SHA-256 hex of `gl_session` cookie |
| `expires_at` | `expiresAt` | `timestamp` | NO | — | 14 days from creation |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.3 `password_reset_tokens`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `email` | `email` | `text` | NO | — | Lowercase account email |
| `token_hash` | `tokenHash` | `text` | NO | — | **UNIQUE** SHA-256 hex of reset token |
| `expires_at` | `expiresAt` | `timestamp` | NO | — | 30 minutes from creation |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.4 `wallets`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `user_id` | `userId` | `uuid` | NO | — | **UNIQUE**, **FK** → `users(id)` ON DELETE CASCADE |
| `currency` | `currency` | `text` | NO | `'USD'` | Base ledger currency |
| `balance_cents` | `balanceCents` | `integer` | NO | `0` | Available spendable/withdrawable balance (USD cents) |
| `pending_cents` | `pendingCents` | `integer` | NO | `0` | Seller earnings held in escrow (USD cents) |
| `updated_at` | `updatedAt` | `timestamp` | NO | `now()` | — |

### 4.5 `wallet_transactions`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `user_id` | `userId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE |
| `type` | `type` | `text` | NO | — | `deposit` \| `withdraw` \| `purchase` \| `sale_release` \| `refund` \| `plan_fee` \| `referral` |
| `amount_cents` | `amountCents` | `integer` | NO | — | Signed integer (positive = credit, negative = debit) |
| `status` | `status` | `text` | NO | `'completed'` | `completed` \| `pending` \| `failed` \| `cancelled` |
| `reference` | `reference` | `text` | NO | — | e.g., `DEP-DEMO01`, `ORD-GL10482`, `WDR-...` |
| `description` | `description` | `text` | NO | — | Human-readable ledger note |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.6 `payout_accounts`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `user_id` | `userId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE |
| `label` | `label` | `text` | NO | — | Friendly nickname (e.g., `Primary Checking`) |
| `method` | `method` | `text` | NO | `'bank'` | `bank` \| `wise` \| `mobile_money` \| `crypto` |
| `account_name` | `accountName` | `text` | NO | — | Account holder name |
| `account_number` | `accountNumber` | `text` | NO | — | Account number / IBAN / wallet address |
| `bank_name` | `bankName` | `text` | NO | — | Bank or provider name |
| `currency` | `currency` | `text` | NO | `'USD'` | `USD` \| `EUR` \| `GBP` \| `NGN` \| `CAD` \| `GHS` |
| `is_default` | `isDefault` | `boolean` | NO | `false` | Default payout destination flag |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.7 `listings`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `slug` | `slug` | `text` | NO | — | **UNIQUE** URL slug (`/marketplace/{slug}`) |
| `seller_id` | `sellerId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE |
| `category` | `category` | `text` | NO | — | `social` \| `numbers` \| `esim` \| `gift-cards` \| `proxies` \| `domains` \| `websites` \| `freelance` \| `top-ups` |
| `category_label` | `categoryLabel` | `text` | NO | — | Display label (e.g., `Gift cards`) |
| `title` | `title` | `text` | NO | — | Listing headline |
| `summary` | `summary` | `text` | NO | — | Short one-line description |
| `description` | `description` | `text` | NO | — | Full description |
| `preview_url` | `previewUrl` | `text` | YES | `NULL` | Optional HTTP(S) live preview URL |
| `price_cents` | `priceCents` | `integer` | NO | — | Selling price in USD cents |
| `compare_at_cents` | `compareAtCents` | `integer` | YES | `NULL` | Optional strike-through original price |
| `unit_label` | `unitLabel` | `text` | NO | `''` | e.g., `/ 1K`, `/ SMS`, `/ GB`, `/ yr`, `/ 30d` |
| `image_url` | `imageUrl` | `text` | NO | — | Path under `public/images/` or URL |
| `badge` | `badge` | `text` | YES | `NULL` | Optional ribbon (e.g., `Top pick`, `Popular`) |
| `is_instant` | `isInstant` | `boolean` | NO | `false` | Enables instant auto-delivery on checkout |
| `is_featured` | `isFeatured` | `boolean` | NO | `false` | Shown in homepage featured section |
| `delivery_estimate` | `deliveryEstimate` | `text` | NO | `'Instant'` | e.g., `0–30 min start`, `7 days` |
| `stock` | `stock` | `integer` | YES | `NULL` | `NULL` = unlimited stock |
| `sales_count` | `salesCount` | `integer` | NO | `0` | Total units sold |
| `rating` | `rating` | `real` | NO | `4.9` | Average rating (`0.0`–`5.0`) |
| `review_count` | `reviewCount` | `integer` | NO | `0` | Number of reviews |
| `highlights` | `highlights` | `jsonb` | NO | `'[]'::jsonb` | `string[]` bullet points |
| `status` | `status` | `text` | NO | `'active'` | `active` \| `paused` \| `draft` |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |
| `updated_at` | `updatedAt` | `timestamp` | NO | `now()` | — |

### 4.8 `favorites`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `user_id` | `userId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE; composite **UNIQUE** with `listing_id` |
| `listing_id` | `listingId` | `uuid` | NO | — | **FK** → `listings(id)` ON DELETE CASCADE; composite **UNIQUE** with `user_id` |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.9 `orders`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `order_number` | `orderNumber` | `text` | NO | — | **UNIQUE** (e.g., `GL-10482`) |
| `buyer_id` | `buyerId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE |
| `seller_id` | `sellerId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE |
| `listing_id` | `listingId` | `uuid` | YES | `NULL` | **FK** → `listings(id)` ON DELETE SET NULL |
| `listing_title` | `listingTitle` | `text` | NO | — | Snapshot of listing title at purchase |
| `listing_category` | `listingCategory` | `text` | NO | — | Snapshot of category label at purchase |
| `quantity` | `quantity` | `integer` | NO | `1` | Units ordered |
| `unit_price_cents` | `unitPriceCents` | `integer` | NO | — | Unit price at purchase |
| `total_cents` | `totalCents` | `integer` | NO | — | `unit_price_cents * quantity` |
| `fee_cents` | `feeCents` | `integer` | NO | `0` | Platform commission (10% Starter / 8% Pro / 5% Business) |
| `status` | `status` | `text` | NO | `'paid'` | `paid` \| `delivered` \| `completed` \| `disputed` \| `refunded` |
| `buyer_note` | `buyerNote` | `text` | NO | `''` | Optional target/instructions from buyer |
| `delivery_payload` | `deliveryPayload` | `text` | NO | `''` | Delivered code, link, or credentials |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |
| `updated_at` | `updatedAt` | `timestamp` | NO | `now()` | — |

### 4.10 `order_messages`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `order_id` | `orderId` | `uuid` | NO | — | **FK** → `orders(id)` ON DELETE CASCADE |
| `sender_id` | `senderId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE |
| `sender_role` | `senderRole` | `text` | NO | — | `buyer` \| `seller` \| `system` |
| `body` | `body` | `text` | NO | — | Message text |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.11 `reviews`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `listing_id` | `listingId` | `uuid` | NO | — | **FK** → `listings(id)` ON DELETE CASCADE |
| `order_id` | `orderId` | `uuid` | YES | `NULL` | **UNIQUE**, **FK** → `orders(id)` ON DELETE SET NULL |
| `author_id` | `authorId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE |
| `rating` | `rating` | `integer` | NO | — | `1`–`5` |
| `comment` | `comment` | `text` | NO | — | Review text |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.12 `p2p_offers`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `seller_id` | `sellerId` | `uuid` | YES | `NULL` | **FK** → `users(id)` ON DELETE SET NULL |
| `merchant_name` | `merchantName` | `text` | NO | — | Displayed trader name |
| `merchant_initials` | `merchantInitials` | `text` | NO | — | 1–2 letter avatar initials |
| `merchant_color` | `merchantColor` | `text` | NO | `'#16a34a'` | Avatar hex color |
| `side` | `side` | `text` | NO | — | `buy` \| `sell` |
| `asset` | `asset` | `text` | NO | `'USDT'` | `USDT` \| `BTC` \| `ETH` |
| `fiat_currency` | `fiatCurrency` | `text` | NO | `'NGN'` | `NGN` \| `USD` \| `EUR` \| `GBP` |
| `price_per_unit` | `pricePerUnit` | `real` | NO | — | Fiat price per 1 unit of `asset` |
| `min_amount` | `minAmount` | `integer` | NO | — | Min order in fiat whole units |
| `max_amount` | `maxAmount` | `integer` | NO | — | Max order in fiat whole units |
| `available_amount` | `availableAmount` | `real` | NO | — | Available crypto liquidity |
| `payment_method` | `paymentMethod` | `text` | NO | — | e.g., `Bank transfer`, `Wise / ACH` |
| `completion_rate` | `completionRate` | `integer` | NO | `98` | Percentage (`0`–`100`) |
| `trades_count` | `tradesCount` | `integer` | NO | `120` | Completed trade count |
| `is_verified` | `isVerified` | `boolean` | NO | `true` | Verified merchant badge |
| `status` | `status` | `text` | NO | `'active'` | `active` \| `paused` |
| `terms` | `terms` | `text` | NO | `'Fast release once payment reflects. No third-party transfers.'` | Trade instructions |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.13 `gift_card_offers`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `seller_id` | `sellerId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE |
| `brand_id` | `brandId` | `integer` | NO | — | **FK** → `gift_card_brands(id)` ON DELETE RESTRICT |
| `brand` | `brand` | `text` | NO | — | Catalog display-name snapshot |
| `category` | `category` | `text` | NO | `'Shopping'` | Catalog category snapshot |
| `region` | `region` | `text` | NO | `'US'` | e.g., `US`, `UK`, `EU`, `Global` |
| `face_value_cents` | `faceValueCents` | `integer` | NO | — | Card face value in USD cents |
| `price_cents` | `priceCents` | `integer` | NO | — | Selling price in USD cents |
| `stock` | `stock` | `integer` | NO | `20` | Available cards; one unit is reserved per paid order |
| `color` | `color` | `text` | NO | `'#f59e0b'` | Card gradient hex color |
| `is_instant` | `isInstant` | `boolean` | NO | `true` | Seller-declared fast-delivery target; seller still submits the actual code |
| `status` | `status` | `text` | NO | `'active'` | `active` \| `paused` |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.13.1 `gift_card_brands`
Catalog for seller offer creation and buyer brand filters. Seeded with 21 active brands and local SVG artwork under `public/images/gift-cards/brands/`.

| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `serial` | NO | sequence | **PK** |
| `slug` | `slug` | `text` | NO | — | **UNIQUE** stable brand identifier |
| `name` | `name` | `text` | NO | — | Brand display name |
| `category` | `category` | `text` | NO | — | Used for marketplace filtering |
| `image_url` | `imageUrl` | `text` | NO | — | Local image path in `public/` |
| `color` | `color` | `text` | NO | — | Card artwork background color |
| `is_active` | `isActive` | `boolean` | NO | `true` | Controls listing eligibility and filters |
| `sort_order` | `sortOrder` | `integer` | NO | `0` | Catalog display order |

Gift-card purchases debit the buyer wallet and hold the seller's plan-adjusted payout in `wallets.pending_cents`. The seller submits the actual card code; the buyer must reveal and confirm delivery before the held payout is released. Cancelling before delivery refunds the buyer and restores one unit of stock.

### 4.14 `service_orders`
Unified table for all 13 domain-specific service hubs (`boost`, `number`, `proxy`, `topup`, `bill`, `premium`, `gift`, `domain`, `giftcard`, `gaming`, `p2p`, `website_project`, `package`).

| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `reference` | `reference` | `text` | NO | — | **UNIQUE** (prefixes: `BST`, `NUM`, `PRX`, `TOP`, `BIL`, `PRM`, `GFT`, `DOM`, `GC`, `GMG`, `P2P`, `WEB`, `PKG`) |
| `user_id` | `userId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE (buyer) |
| `merchant_id` | `merchantId` | `uuid` | YES | `NULL` | **FK** → `users(id)` ON DELETE SET NULL (optional seller/studio) |
| `service_type` | `serviceType` | `text` | NO | — | One of the 13 types listed above |
| `title` | `title` | `text` | NO | — | Order headline |
| `subtitle` | `subtitle` | `text` | NO | `''` | Secondary metadata line |
| `amount_cents` | `amountCents` | `integer` | NO | — | Order total in USD cents (`0` for free custom quotes) |
| `status` | `status` | `text` | NO | `'active'` | `pending` \| `active` \| `processing` \| `delivered` \| `completed` \| `cancelled` \| `refunded` \| `disputed` |
| `details` | `details` | `jsonb` | NO | `'{}'::jsonb` | Hub-specific JSON object (see examples below) |
| `delivery_payload` | `deliveryPayload` | `text` | NO | `''` | OTP code, proxy login, voucher key, token, or status text |
| `expires_at` | `expiresAt` | `timestamp` | YES | `NULL` | Used for timed rentals (e.g., 20-min temporary numbers) |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |
| `updated_at` | `updatedAt` | `timestamp` | NO | `now()` | — |

**Common `service_orders.details` JSONB shapes:**
- `boost`: `{ platform, serviceId, quantity, delivered, target, refill }`
- `number`: `{ country, flag, service, phone, smsCode?, smsText? }`
- `proxy`: `{ type, region, protocol, host, port, username, bandwidthMb?, usedMb }`
- `topup`: `{ country, carrier, phone, bundle }`
- `bill`: `{ category, provider, account }`
- `premium`: `{ recipient, plan }`
- `gift`: `{ recipientName, recipientEmail, note }`
- `domain`: `{ domain, years, nameservers: string[], autoRenew }`
- `giftcard`: `{ brand, region, faceValueCents, revealed: boolean }`
- `p2p`: `{ side, asset, cryptoAmount, fiatCurrency, fiatAmount, rate, paymentMethod, merchantName, terms?, paidAt? }`
- `website_project`: `{ packageSlug?, type?, budget?, domain?, brief?, milestone: number, milestones: string[] }`
- `package`: `{ items: string[] }`

### 4.15 `notifications`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `user_id` | `userId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE |
| `category` | `category` | `text` | NO | `'general'` | `order` \| `wallet` \| `security` \| `promo` \| `general` |
| `title` | `title` | `text` | NO | — | Short notification heading |
| `body` | `body` | `text` | NO | — | Notification message |
| `url` | `url` | `text` | NO | `'/dashboard'` | Click-through destination |
| `is_read` | `isRead` | `boolean` | NO | `false` | Read/unread flag |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.16 `kyc_submissions`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `user_id` | `userId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE |
| `scope` | `scope` | `text` | NO | `'personal'` | `personal` \| `business` |
| `full_name` | `fullName` | `text` | NO | — | Legal full name |
| `document_type` | `documentType` | `text` | NO | — | `passport` \| `national_id` \| `drivers_license` \| `business_reg` |
| `document_number` | `documentNumber` | `text` | NO | — | ID or registration number |
| `country` | `country` | `text` | NO | — | Issuing country |
| `business_name` | `businessName` | `text` | NO | `''` | Filled when `scope = 'business'` |
| `notes` | `notes` | `text` | NO | `''` | Optional notes |
| `status` | `status` | `text` | NO | `'pending'` | `pending` \| `approved` \| `rejected` |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.17 `referrals`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `referrer_id` | `referrerId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE |
| `referred_user_id` | `referredUserId` | `uuid` | YES | `NULL` | **FK** → `users(id)` ON DELETE SET NULL |
| `referred_name` | `referredName` | `text` | NO | — | Display name of invited user |
| `event` | `event` | `text` | NO | `'first_completed_order'` | `signup` \| `first_completed_order` \| `seller_verified` |
| `reward_cents` | `rewardCents` | `integer` | NO | `500` | Reward in USD cents (`$5.00` order / `$25.00` seller) |
| `status` | `status` | `text` | NO | `'pending'` | `pending` \| `paid` \| `expired` |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.18 `waitlist_entries`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `email` | `email` | `text` | NO | — | **UNIQUE** lowercase email |
| `topic` | `topic` | `text` | NO | `'crypto-p2p'` | Waitlist tag |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.19 `support_tickets`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `user_id` | `userId` | `uuid` | YES | `NULL` | **FK** → `users(id)` ON DELETE SET NULL (`NULL` for guests) |
| `name` | `name` | `text` | NO | — | Sender name |
| `email` | `email` | `text` | NO | — | Sender email |
| `subject` | `subject` | `text` | NO | — | Ticket subject |
| `category` | `category` | `text` | NO | `'general'` | `orders` \| `wallet` \| `seller` \| `security` \| `general` |
| `message` | `message` | `text` | NO | — | Ticket body |
| `status` | `status` | `text` | NO | `'open'` | `open` \| `answered` \| `closed` |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

### 4.20 `seller_stories`
| Column | Drizzle Field | Type | Null | Default | Constraints / Notes |
| --- | --- | --- | :---: | --- | --- |
| `id` | `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `seller_id` | `sellerId` | `uuid` | NO | — | **FK** → `users(id)` ON DELETE CASCADE |
| `title` | `title` | `text` | NO | — | Story headline |
| `caption` | `caption` | `text` | NO | — | Promo description |
| `image_url` | `imageUrl` | `text` | NO | — | Background image path |
| `tone` | `tone` | `text` | NO | `'#16a34a'` | Overlay hex color |
| `cta_label` | `ctaLabel` | `text` | NO | `'View offer'` | Action button label |
| `cta_url` | `ctaUrl` | `text` | NO | `'/marketplace'` | Action button link |
| `created_at` | `createdAt` | `timestamp` | NO | `now()` | — |

---

## 5. Already-Inserted (Seeded) Data

All 5 seeded demo accounts share the same plaintext password: **`Greenland123!`**
(bcrypt cost-10 hash: `$2b$10$OzF4jlVNJ9tgJW2PuUvDWuKYR3BonbelIOdPu7P61352Te.AqFVEK`).

### 5.1 `users` (5 rows)
| Name | Email | Role | Country | Currency | Avatar | Verified | Referral | KYC (Lvl) | Biz KYC | Store Name / Slug | Plan | Rating | Sales |
| --- | --- | --- | --- | --- | --- | :---: | --- | --- | --- | --- | --- | :---: | ---: |
| Alex Morgan | `demo@greenland.market` | `customer` | United States | USD | `#16a34a` | true | `ALEX2026` | `approved` (1) | `none` | — | `none` | 5.0 | 0 |
| Vino Digital | `vino@greenland.market` | `seller` | United Kingdom | USD | `#0ea5e9` | true | `VINO2026` | `approved` (2) | `approved` | Vino Digital / `vino-digital` | `professional` | 4.9 | 1,842 |
| Amara Connect | `amara@greenland.market` | `seller` | Nigeria | USD | `#a855f7` | true | `AMARA26` | `approved` (2) | `approved` | Amara Connect / `amara-connect` | `business` | 4.9 | 2,390 |
| Kelechi Cloud | `kelechi@greenland.market` | `seller` | Germany | USD | `#14b8a6` | true | `KELECHI6` | `approved` (2) | `approved` | Kelechi Cloud / `kelechi-cloud` | `professional` | 4.8 | 1,126 |
| Greenland Studio | `studio@greenland.market` | `admin` | United States | USD | `#15803d` | true | `GLSTUDIO` | `approved` (3) | `approved` | Greenland Studio / `greenland-studio` | `business` | 5.0 | 640 |

### 5.2 `wallets` (5 rows)
| User Email | Currency | `balance_cents` (USD) | `pending_cents` (USD) |
| --- | --- | ---: | ---: |
| `demo@greenland.market` | USD | `124550` ($1,245.50) | `0` ($0.00) |
| `vino@greenland.market` | USD | `348200` ($3,482.00) | `2100` ($21.00) |
| `amara@greenland.market` | USD | `512000` ($5,120.00) | `1200` ($12.00) |
| `kelechi@greenland.market` | USD | `219500` ($2,195.00) | `0` ($0.00) |
| `studio@greenland.market` | USD | `890000` ($8,900.00) | `0` ($0.00) |

### 5.3 `wallet_transactions` (6 rows in `seed.ts`, 7 in live preview)
| User Email | Type | `amount_cents` | Status | Reference | Description |
| --- | --- | ---: | --- | --- | --- |
| `demo@greenland.market` | `deposit` | `124550` | `completed` | `DEP-DEMO01` | Initial wallet funding (sandbox) |
| `vino@greenland.market` | `deposit` | `348200` | `completed` | `DEP-VINO01` | Initial wallet funding (sandbox) |
| `amara@greenland.market` | `deposit` | `512000` | `completed` | `DEP-AMAR01` | Initial wallet funding (sandbox) |
| `kelechi@greenland.market` | `deposit` | `219500` | `completed` | `DEP-KELE01` | Initial wallet funding (sandbox) |
| `studio@greenland.market` | `deposit` | `890000` | `completed` | `DEP-STUD01` | Initial wallet funding (sandbox) |
| `demo@greenland.market` | `purchase` | `-2100` | `completed` | `ORD-GL10482` | Order #GL-10482 · Telegram Premium — 12 Months |
| `demo@greenland.market` | `purchase` | `-1200` | `completed` | `ORD-GL10465` | Order #GL-10465 · Europe Regional eSIM — 5 GB *(from initial seed pass)* |

### 5.4 `payout_accounts` (2 rows)
| User Email | Label | Method | Account Name | Account Number | Bank Name | Currency | Default |
| --- | --- | --- | --- | --- | --- | --- | :---: |
| `demo@greenland.market` | Primary Checking | `bank` | Alex Morgan | `•••• 4821` | Chase Bank | USD | true |
| `vino@greenland.market` | Barclays Business | `bank` | Vino Digital Ltd | `•••• 9034` | Barclays UK | GBP | true |

### 5.5 `listings` (18 rows)
| # | Slug | Seller | Category | Title | Price | Compare | Unit | Badge | Instant | Featured | Delivery | Stock | Sales | Rating (Reviews) |
| --- | --- | --- | --- | --- | ---: | ---: | --- | --- | :---: | :---: | --- | ---: | ---: | :---: |
| 1 | `telegram-premium-12-months` | Vino | `gift-cards` | Telegram Premium — 12 Months | $21.00 | $29.00 | — | Top pick | Yes | Yes | Instant · 1–5 min | 48 | 614 | 4.9 (128) |
| 2 | `amazon-us-gift-card-100` | Vino | `gift-cards` | Amazon Gift Card — $100 (US Region) | $96.00 | $100.00 | — | Verified | Yes | Yes | Instant code | 19 | 422 | 4.9 (94) |
| 3 | `steam-wallet-global-20` | Vino | `gift-cards` | Steam Wallet Code — $20 Global | $19.20 | $22.00 | — | — | Yes | No | Instant code | 34 | 318 | 4.8 (62) |
| 4 | `instagram-followers-refill-30d` | Kelechi | `social` | Instagram Followers — High Retention | $2.90 | $4.50 | `/ 1K` | Popular | Yes | Yes | 0–30 min start | ∞ | 980 | 4.8 (215) |
| 5 | `tiktok-video-views-fast` | Kelechi | `social` | TikTok Video Views — Rapid Boost | $0.28 | — | `/ 1K` | Best value | Yes | No | 0–15 min start | ∞ | 1,540 | 4.9 (184) |
| 6 | `uk-virtual-number-telegram` | Amara | `numbers` | United Kingdom (+44) Verification Number | $0.18 | — | `/ SMS` | 91% success | Yes | No | Code in 1–3 min | 102 | 874 | 4.8 (141) |
| 7 | `germany-virtual-number-google` | Amara | `numbers` | Germany (+49) Private OTP Number | $0.22 | — | `/ SMS` | — | Yes | No | Code in 1–3 min | 74 | 512 | 4.9 (88) |
| 8 | `europe-esim-5gb-30d` | Amara | `esim` | Europe Regional eSIM — 5 GB (30 Days) | $12.00 | $16.00 | — | 35 countries | Yes | Yes | Instant QR code | 60 | 492 | 4.9 (109) |
| 9 | `global-esim-10gb-30d` | Amara | `esim` | Global Nomad eSIM — 10 GB (30 Days) | $24.00 | $32.00 | — | 100+ countries | Yes | No | Instant QR code | 41 | 286 | 4.9 (73) |
| 10 | `residential-rotating-proxy-1gb` | Kelechi | `proxies` | Rotating Residential Proxy — 1 GB | $4.50 | $6.00 | `/ GB` | 195 countries | Yes | Yes | Instant credentials | ∞ | 365 | 4.8 (57) |
| 11 | `static-isp-proxy-us-uk` | Kelechi | `proxies` | Dedicated Static ISP Proxy — US / UK | $3.20 | — | `/ 30d` | — | Yes | No | Instant credentials | 15 | 204 | 4.9 (39) |
| 12 | `com-domain-registration-1yr` | Studio | `domains` | .COM Domain Registration — 1 Year | $11.99 | $14.99 | `/ yr` | Greenland | No | No | Same day | ∞ | 310 | 5.0 (64) |
| 13 | `io-domain-registration-1yr` | Studio | `domains` | .IO Startup Domain — 1 Year | $39.00 | $49.00 | `/ yr` | — | No | No | Same day | ∞ | 118 | 5.0 (24) |
| 14 | `starter-brand-website-build` | Studio | `websites` | Starter Brand Website — Custom Build | $199.00 | $299.00 | — | Built by Greenland | No | Yes | 7 days | 4 | 92 | 5.0 (41) |
| 15 | `ecommerce-storefront-launch` | Studio | `websites` | Online Storefront — Full E-Commerce | $499.00 | $650.00 | — | Studio Pro | No | No | 14 days | 3 | 47 | 5.0 (22) |
| 16 | `brand-identity-logo-kit` | Studio | `freelance` | Minimalist Logo & Brand Identity Kit | $75.00 | $110.00 | — | Featured | No | Yes | 3–5 days | ∞ | 164 | 4.9 (48) |
| 17 | `landing-page-copywriting-audit` | Vino | `freelance` | Conversion Copywriting & UX Audit | $45.00 | — | — | — | No | No | 48 hours | ∞ | 83 | 4.9 (19) |
| 18 | `global-mobile-airtime-topup-10` | Amara | `top-ups` | Global Mobile Airtime & Data — $10 | $10.00 | — | — | 140+ carriers | Yes | Yes | Instant | ∞ | 1,210 | 4.9 (203) |

*(Full `summary`, `description`, `image_url`, and `highlights` JSON arrays are in the SQL `INSERT` block in Section 7.)*

### 5.6 `favorites` (2 rows)
| User Email | Listing Slug |
| --- | --- |
| `demo@greenland.market` | `telegram-premium-12-months` |
| `demo@greenland.market` | `starter-brand-website-build` |

### 5.7 `orders` (2 rows)
| Order # | Buyer | Seller | Listing Slug | Qty | Unit | Total | Fee | Status | Buyer Note | Delivery Payload |
| --- | --- | --- | --- | :---: | ---: | ---: | ---: | --- | --- | --- |
| `GL-10482` | `demo@` | `vino@` | `telegram-premium-12-months` | 1 | `2100` | `2100` | `168` | `delivered` | Activate for @alexmorgan_dev please! | `Gift link ready: https://t.me/giftcode/GL-DEMO-8842-PREM (sample demo code)` |
| `GL-10465` | `demo@` | `amara@` | `europe-esim-5gb-30d` | 1 | `1200` | `1200` | `60` | `completed` | Flying to Berlin next Tuesday. | `SM-DP+ Address: rsp.greenland-demo.net · Activation Code: LPA:1$GL-EU5GB-9021` |

### 5.8 `order_messages` (5 rows)
| Order # | Sender | Role | Body |
| --- | --- | --- | --- |
| `GL-10482` | `demo@` | `system` | Order #GL-10482 paid. $21.00 is held safely in Greenland escrow until you confirm delivery. |
| `GL-10482` | `demo@` | `buyer` | Hi Vino! Just placed the order for @alexmorgan_dev. |
| `GL-10482` | `vino@` | `seller` | Thanks Alex! Your 12-month Telegram Premium gift link has been delivered above. Please test it and click Confirm when ready. |
| `GL-10465` | `demo@` | `system` | Order #GL-10465 completed. Escrow funds released to Amara Connect. |
| `GL-10465` | `amara@` | `seller` | Safe travels to Berlin! Your eSIM profile activates automatically on landing. |

### 5.9 `reviews` (3 rows)
| Listing Slug | Order # | Author | Rating | Comment |
| --- | --- | --- | :---: | --- |
| `europe-esim-5gb-30d` | `GL-10465` | `demo@` | 5 | Scanned the QR code in two minutes and had 5G the second I landed in Berlin. Seamless! |
| `telegram-premium-12-months` | `NULL` | `amara@` | 5 | Delivered in under 2 minutes. Official gift link worked right away, zero hassle. |
| `instagram-followers-refill-30d` | `NULL` | `vino@` | 5 | Steady delivery and kept the exact count after 3 weeks. Will order again for our store launch. |

### 5.10 `p2p_offers` (8 rows — canonical `src/db/seed.ts`)
| Seller | Merchant | Init | Color | Side | Asset | Fiat | Rate | Min | Max | Avail | Method | % | Trades |
| --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- | :---: | ---: |
| `kelechi@` | Kelechi O. | KO | `#16a34a` | `buy` | USDT | NGN | 1512 | 20,000 | 400,000 | 2,450 | Bank transfer | 99 | 412 |
| `amara@` | Amara T. | AT | `#a855f7` | `buy` | USDT | NGN | 1515 | 10,000 | 250,000 | 1,820 | Mobile money | 98 | 288 |
| `NULL` | Daniel K. | DK | `#0ea5e9` | `buy` | USDT | NGN | 1509 | 50,000 | 600,000 | 4,900 | Bank transfer | 97 | 176 |
| `vino@` | Vino FX | VF | `#f59e0b` | `buy` | USDT | USD | 1.01 | 50 | 2,500 | 6,200 | Wise / ACH | 99 | 530 |
| `NULL` | Chidi M. | CM | `#14b8a6` | `sell` | USDT | NGN | 1504 | 15,000 | 500,000 | 3,100 | Bank transfer | 99 | 364 |
| `NULL` | Sofia R. | SR | `#ec4899` | `sell` | USDT | NGN | 1501 | 10,000 | 300,000 | 1,950 | Mobile money | 98 | 215 |
| `NULL` | Nordic Desk | ND | `#6366f1` | `buy` | BTC | USD | 94,250 | 100 | 5,000 | 0.42 | SEPA / Wise | 100 | 198 |
| `vino@` | Vino FX | VF | `#15803d` | `sell` | USDT | USD | 0.995 | 50 | 3,000 | 8,400 | Wise / ACH | 99 | 604 |

### 5.11 `gift_card_offers` (8 rows)
| Seller | Brand | Category | Region | Face Value | Sell Price | Stock | Color | Fast target |
| --- | --- | --- | --- | ---: | ---: | ---: | --- | :---: |
| `vino@` | Amazon | Shopping | US | $25.00 (`2500`) | $24.00 (`2400`) | 40 | `#f59e0b` | true |
| `vino@` | Amazon | Shopping | US | $100.00 (`10000`) | $96.00 (`9600`) | 19 | `#f59e0b` | true |
| `vino@` | Apple | Software | US | $50.00 (`5000`) | $48.50 (`4850`) | 25 | `#334155` | true |
| `vino@` | Steam | Gaming | Global | $20.00 (`2000`) | $19.20 (`1920`) | 34 | `#1e3a8a` | true |
| `amara@` | Google Play | Software | US | $25.00 (`2500`) | $24.20 (`2420`) | 30 | `#16a34a` | true |
| `amara@` | PlayStation | Gaming | UK | $50.00 (`5000`) | $48.00 (`4800`) | 14 | `#2563eb` | true |
| `vino@` | Netflix | Streaming | US | $30.00 (`3000`) | $29.00 (`2900`) | 22 | `#dc2626` | true |
| `kelechi@` | Spotify | Streaming | EU | $30.00 (`3000`) | $28.50 (`2850`) | 18 | `#15803d` | true |

### 5.12 `service_orders` (6 rows)
| Reference | User | Merchant | Type | Title | Subtitle | Amount | Status | Delivery Payload |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| `BST-2601-4821` | `demo@` | `NULL` | `boost` | Instagram Followers — High Retention | 2,000 units · @alexmorgan_dev | `580` | `processing` | `In progress · 1,340 / 2,000 delivered` |
| `PRX-260101-A9K2M1` | `demo@` | `NULL` | `proxy` | Rotating Residential · 1 GB | 195 countries · HTTP/SOCKS5 | `450` | `active` | `res.greenland-proxy.net:8230:gl_alex_921:demo_pass_8842` |
| `WEB2601904` | `demo@` | `studio@` | `website_project` | Starter Brand Landing Page | nordicflow.io · Greenland Studio | `19900` | `processing` | `Figma preview link shared · Milestone 2/4 in progress` |
| `DOM-2601-7712` | `demo@` | `NULL` | `domain` | nordicflow.io | 1 year · WHOIS privacy enabled | `3900` | `active` | `Active · Managed via Greenland DNS` |
| `GC-2601-3319` | `demo@` | `vino@` | `giftcard` | Amazon $25 Gift Card (US) | Sold by Vino Digital | `2400` | `delivered` | `AMZN-DEMO-7742-XK9P` |
| `P2P-2601-5501` | `demo@` | `vino@` | `p2p` | Buy 100 USDT | Vino FX · Wise / ACH | `10100` | `pending` | *(empty)* |

### 5.13 `notifications` (6 rows)
| User | Category | Title | URL | Read |
| --- | --- | --- | --- | :---: |
| `demo@` | `order` | Order #GL-10482 delivered | `/dashboard/orders` | false |
| `demo@` | `wallet` | Wallet funded ($1,245.50) | `/dashboard/wallet` | false |
| `demo@` | `security` | Identity Level 1 approved | `/dashboard/settings/identity` | true |
| `demo@` | `promo` | Earn $5 per friend invited | `/dashboard/referrals` | true |
| `vino@` | `order` | New order #GL-10482 | `/dashboard/seller/orders` | false |
| `vino@` | `wallet` | Payout account verified | `/dashboard/seller/payouts` | true |

### 5.14 `referrals` (3 rows)
| Referrer | Referred Name | Event | `reward_cents` | Status |
| --- | --- | --- | ---: | --- |
| `demo@` | Jordan Lee | `first_completed_order` | `500` ($5.00) | `paid` |
| `demo@` | Maya Patel | `seller_verified` | `2500` ($25.00) | `pending` |
| `demo@` | Sam Okafor | `signup` | `0` ($0.00) | `pending` |

### 5.15 `seller_stories` (4 rows)
| Seller | Title | Image | Tone | CTA Label | CTA URL |
| --- | --- | --- | --- | --- | --- |
| `vino@` | Telegram Premium 28% off | `/images/hero-giftcards.jpg` | `#b45309` | View offer | `/marketplace/telegram-premium-12-months` |
| `amara@` | Europe 5G eSIM restocked | `/images/hero-esim.jpg` | `#7e22ce` | See plan | `/marketplace/europe-esim-5gb-30d` |
| `kelechi@` | New UK/US ISP proxies | `/images/hero-proxies.jpg` | `#0f766e` | Compare proxies | `/marketplace/static-isp-proxy-us-uk` |
| `studio@` | 4 website slots open | `/images/listing-websites.jpg` | `#15803d` | Book build | `/marketplace/starter-brand-website-build` |

### 5.16 Empty-by-Default Tables (0 seeded rows)
- `sessions` — populated on login/register
- `password_reset_tokens` — populated when requesting a password reset
- `kyc_submissions` — populated when submitting personal/business KYC
- `waitlist_entries` — populated from the `/crypto-p2p` waitlist form
- `support_tickets` — populated from `/help` and `/dashboard/support`

---

## 6. Complete SQL Schema (DDL)

Run this script on a fresh PostgreSQL 13+ database (for PG 12 or older, uncomment `CREATE EXTENSION`).

```sql
-- CREATE EXTENSION IF NOT EXISTS pgcrypto;

BEGIN;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'customer',
  country text NOT NULL DEFAULT 'United States',
  preferred_currency text NOT NULL DEFAULT 'USD',
  avatar_color text NOT NULL DEFAULT '#16a34a',
  is_verified boolean NOT NULL DEFAULT false,
  email_verified_at timestamp without time zone,
  two_factor_enabled boolean NOT NULL DEFAULT false,
  two_factor_recovery_codes jsonb NOT NULL DEFAULT '[]'::jsonb,
  referral_code text UNIQUE,
  referred_by_id uuid,
  kyc_status text NOT NULL DEFAULT 'none',
  kyc_level integer NOT NULL DEFAULT 0,
  business_kyc_status text NOT NULL DEFAULT 'none',
  bio text NOT NULL DEFAULT '',
  store_name text,
  store_slug text UNIQUE,
  seller_plan text NOT NULL DEFAULT 'none',
  seller_rating real NOT NULL DEFAULT 4.9,
  seller_sales_count integer NOT NULL DEFAULT 0,
  p2p_display_name text,
  p2p_bio text NOT NULL DEFAULT '',
  vacation_mode boolean NOT NULL DEFAULT false,
  auto_reply text NOT NULL DEFAULT '',
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamp without time zone NOT NULL,
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamp without time zone NOT NULL,
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  currency text NOT NULL DEFAULT 'USD',
  balance_cents integer NOT NULL DEFAULT 0,
  pending_cents integer NOT NULL DEFAULT 0,
  updated_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type text NOT NULL,
  amount_cents integer NOT NULL,
  status text NOT NULL DEFAULT 'completed',
  reference text NOT NULL,
  description text NOT NULL,
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payout_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label text NOT NULL,
  method text NOT NULL DEFAULT 'bank',
  account_name text NOT NULL,
  account_number text NOT NULL,
  bank_name text NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  seller_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category text NOT NULL,
  category_label text NOT NULL,
  title text NOT NULL,
  summary text NOT NULL,
  description text NOT NULL,
  preview_url text,
  price_cents integer NOT NULL,
  compare_at_cents integer,
  unit_label text NOT NULL DEFAULT '',
  image_url text NOT NULL,
  badge text,
  is_instant boolean NOT NULL DEFAULT false,
  is_featured boolean NOT NULL DEFAULT false,
  delivery_estimate text NOT NULL DEFAULT 'Instant',
  stock integer,
  sales_count integer NOT NULL DEFAULT 0,
  rating real NOT NULL DEFAULT 4.9,
  review_count integer NOT NULL DEFAULT 0,
  highlights jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'active',
  created_at timestamp without time zone NOT NULL DEFAULT now(),
  updated_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  created_at timestamp without time zone NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS favorites_user_listing_idx ON favorites (user_id, listing_id);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  buyer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES listings(id) ON DELETE SET NULL,
  listing_title text NOT NULL,
  listing_category text NOT NULL,
  quantity integer NOT NULL DEFAULT 1,
  unit_price_cents integer NOT NULL,
  total_cents integer NOT NULL,
  fee_cents integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'paid',
  buyer_note text NOT NULL DEFAULT '',
  delivery_payload text NOT NULL DEFAULT '',
  created_at timestamp without time zone NOT NULL DEFAULT now(),
  updated_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_role text NOT NULL,
  body text NOT NULL,
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  order_id uuid UNIQUE REFERENCES orders(id) ON DELETE SET NULL,
  author_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating integer NOT NULL,
  comment text NOT NULL,
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS p2p_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid REFERENCES users(id) ON DELETE SET NULL,
  merchant_name text NOT NULL,
  merchant_initials text NOT NULL,
  merchant_color text NOT NULL DEFAULT '#16a34a',
  side text NOT NULL,
  asset text NOT NULL DEFAULT 'USDT',
  fiat_currency text NOT NULL DEFAULT 'NGN',
  price_per_unit real NOT NULL,
  min_amount integer NOT NULL,
  max_amount integer NOT NULL,
  available_amount real NOT NULL,
  payment_method text NOT NULL,
  completion_rate integer NOT NULL DEFAULT 98,
  trades_count integer NOT NULL DEFAULT 120,
  is_verified boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'active',
  terms text NOT NULL DEFAULT 'Fast release once payment reflects. No third-party transfers.',
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gift_card_brands (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL,
  image_url text NOT NULL,
  color text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamp without time zone NOT NULL DEFAULT now(),
  updated_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gift_card_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  brand_id integer NOT NULL REFERENCES gift_card_brands(id) ON DELETE RESTRICT,
  brand text NOT NULL,
  category text NOT NULL DEFAULT 'Shopping',
  region text NOT NULL DEFAULT 'US',
  face_value_cents integer NOT NULL,
  price_cents integer NOT NULL,
  stock integer NOT NULL DEFAULT 20,
  color text NOT NULL DEFAULT '#f59e0b',
  is_instant boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'active',
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS service_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  merchant_id uuid REFERENCES users(id) ON DELETE SET NULL,
  service_type text NOT NULL,
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  amount_cents integer NOT NULL,
  status text NOT NULL DEFAULT 'active',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  delivery_payload text NOT NULL DEFAULT '',
  expires_at timestamp without time zone,
  created_at timestamp without time zone NOT NULL DEFAULT now(),
  updated_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'general',
  title text NOT NULL,
  body text NOT NULL,
  url text NOT NULL DEFAULT '/dashboard',
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kyc_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope text NOT NULL DEFAULT 'personal',
  full_name text NOT NULL,
  document_type text NOT NULL,
  document_number text NOT NULL,
  country text NOT NULL,
  business_name text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending',
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referred_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  referred_name text NOT NULL,
  event text NOT NULL DEFAULT 'first_completed_order',
  reward_cents integer NOT NULL DEFAULT 500,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS waitlist_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  topic text NOT NULL DEFAULT 'crypto-p2p',
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  name text NOT NULL,
  email text NOT NULL,
  subject text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS seller_stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  caption text NOT NULL,
  image_url text NOT NULL,
  tone text NOT NULL DEFAULT '#16a34a',
  cta_label text NOT NULL DEFAULT 'View offer',
  cta_url text NOT NULL DEFAULT '/marketplace',
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

COMMIT;
```

---

## 7. Complete SQL Seed Data (DML)

Run this after the DDL above. It uses subqueries on `email`, `slug`, and `order_number`, so it works with freshly generated UUIDs and is safe to re-run without creating duplicates. All 5 seeded users use password **`Greenland123!`**.

```sql
BEGIN;

-- 1. USERS (password for all 5: Greenland123!)
INSERT INTO users (
  name, email, password_hash, role, country, preferred_currency, avatar_color,
  is_verified, email_verified_at, referral_code, kyc_status, kyc_level,
  business_kyc_status, bio, store_name, store_slug, seller_plan, seller_rating, seller_sales_count
) VALUES
  ('Alex Morgan', 'demo@greenland.market', '$2b$10$OzF4jlVNJ9tgJW2PuUvDWuKYR3BonbelIOdPu7P61352Te.AqFVEK', 'customer', 'United States', 'USD', '#16a34a', true, now(), 'ALEX2026', 'approved', 1, 'none', 'Digital founder buying eSIMs, domains, and design services across Greenland.', NULL, NULL, 'none', 5.0, 0),
  ('Vino Digital', 'vino@greenland.market', '$2b$10$OzF4jlVNJ9tgJW2PuUvDWuKYR3BonbelIOdPu7P61352Te.AqFVEK', 'seller', 'United Kingdom', 'USD', '#0ea5e9', true, now(), 'VINO2026', 'approved', 2, 'approved', 'Authorized digital gift cards, Telegram Premium, and instant software codes with 99.6% positive feedback.', 'Vino Digital', 'vino-digital', 'professional', 4.9, 1842),
  ('Amara Connect', 'amara@greenland.market', '$2b$10$OzF4jlVNJ9tgJW2PuUvDWuKYR3BonbelIOdPu7P61352Te.AqFVEK', 'seller', 'Nigeria', 'USD', '#a855f7', true, now(), 'AMARA26', 'approved', 2, 'approved', 'Global eSIM data plans, virtual verification numbers, and instant mobile top-ups for travelers and teams.', 'Amara Connect', 'amara-connect', 'business', 4.9, 2390),
  ('Kelechi Cloud', 'kelechi@greenland.market', '$2b$10$OzF4jlVNJ9tgJW2PuUvDWuKYR3BonbelIOdPu7P61352Te.AqFVEK', 'seller', 'Germany', 'USD', '#14b8a6', true, now(), 'KELECHI6', 'approved', 2, 'approved', 'Clean residential, datacenter and static ISP proxy infrastructure plus compliant social growth campaigns.', 'Kelechi Cloud', 'kelechi-cloud', 'professional', 4.8, 1126),
  ('Greenland Studio', 'studio@greenland.market', '$2b$10$OzF4jlVNJ9tgJW2PuUvDWuKYR3BonbelIOdPu7P61352Te.AqFVEK', 'admin', 'United States', 'USD', '#15803d', true, now(), 'GLSTUDIO', 'approved', 3, 'approved', 'Official Greenland team building custom websites, domain registrations, and brand packages.', 'Greenland Studio', 'greenland-studio', 'business', 5.0, 640)
ON CONFLICT (email) DO NOTHING;

-- 2. WALLETS
INSERT INTO wallets (user_id, currency, balance_cents, pending_cents) VALUES
  ((SELECT id FROM users WHERE email = 'demo@greenland.market'), 'USD', 124550, 0),
  ((SELECT id FROM users WHERE email = 'vino@greenland.market'), 'USD', 348200, 2100),
  ((SELECT id FROM users WHERE email = 'amara@greenland.market'), 'USD', 512000, 1200),
  ((SELECT id FROM users WHERE email = 'kelechi@greenland.market'), 'USD', 219500, 0),
  ((SELECT id FROM users WHERE email = 'studio@greenland.market'), 'USD', 890000, 0)
ON CONFLICT (user_id) DO NOTHING;

-- 3. WALLET TRANSACTIONS
INSERT INTO wallet_transactions (user_id, type, amount_cents, status, reference, description)
SELECT u.id, v.type, v.amount_cents, v.status, v.reference, v.description
FROM (VALUES
  ('demo@greenland.market', 'deposit', 124550, 'completed', 'DEP-DEMO01', 'Initial wallet funding (sandbox)'),
  ('vino@greenland.market', 'deposit', 348200, 'completed', 'DEP-VINO01', 'Initial wallet funding (sandbox)'),
  ('amara@greenland.market', 'deposit', 512000, 'completed', 'DEP-AMAR01', 'Initial wallet funding (sandbox)'),
  ('kelechi@greenland.market', 'deposit', 219500, 'completed', 'DEP-KELE01', 'Initial wallet funding (sandbox)'),
  ('studio@greenland.market', 'deposit', 890000, 'completed', 'DEP-STUD01', 'Initial wallet funding (sandbox)'),
  ('demo@greenland.market', 'purchase', -2100, 'completed', 'ORD-GL10482', 'Order #GL-10482 · Telegram Premium — 12 Months'),
  ('demo@greenland.market', 'purchase', -1200, 'completed', 'ORD-GL10465', 'Order #GL-10465 · Europe Regional eSIM — 5 GB')
) AS v(email, type, amount_cents, status, reference, description)
JOIN users u ON u.email = v.email
WHERE NOT EXISTS (SELECT 1 FROM wallet_transactions wt WHERE wt.reference = v.reference);

-- 4. PAYOUT ACCOUNTS
INSERT INTO payout_accounts (user_id, label, method, account_name, account_number, bank_name, currency, is_default)
SELECT u.id, v.label, v.method, v.account_name, v.account_number, v.bank_name, v.currency, v.is_default
FROM (VALUES
  ('demo@greenland.market', 'Primary Checking', 'bank', 'Alex Morgan', '•••• 4821', 'Chase Bank', 'USD', true),
  ('vino@greenland.market', 'Barclays Business', 'bank', 'Vino Digital Ltd', '•••• 9034', 'Barclays UK', 'GBP', true)
) AS v(email, label, method, account_name, account_number, bank_name, currency, is_default)
JOIN users u ON u.email = v.email
WHERE NOT EXISTS (SELECT 1 FROM payout_accounts pa WHERE pa.user_id = u.id AND pa.label = v.label);

-- 5. LISTINGS (18 rows)
INSERT INTO listings (
  slug, seller_id, category, category_label, title, summary, description,
  price_cents, compare_at_cents, unit_label, image_url, badge, is_instant, is_featured,
  delivery_estimate, stock, sales_count, rating, review_count, highlights
) VALUES
  ('telegram-premium-12-months', (SELECT id FROM users WHERE email='vino@greenland.market'), 'gift-cards', 'Gift cards', 'Telegram Premium — 12 Months', 'Official 1-year Telegram Premium gift subscription delivered to your @username.', 'Upgrade your Telegram account for a full 12 months with doubled limits, 4 GB uploads, faster downloads, voice-to-text, and exclusive stickers. Delivered safely via official gift link — we never ask for your login code or password.', 2100, 2900, '', '/images/hero-giftcards.jpg', 'Top pick', true, true, 'Instant · 1–5 min', 48, 614, 4.9, 128, '["Official gift activation","No password required","Works worldwide","30-day support guarantee"]'::jsonb),
  ('amazon-us-gift-card-100', (SELECT id FROM users WHERE email='vino@greenland.market'), 'gift-cards', 'Gift cards', 'Amazon Gift Card — $100 (US Region)', 'Verified US-region Amazon e-code delivered straight to your order chat.', 'Redeemable on Amazon.com for millions of items with no expiration date. Every code is freshly verified and released instantly upon payment, backed by Greenland order protection.', 9600, 10000, '', '/images/hero-giftcards.jpg', 'Verified', true, true, 'Instant code', 19, 422, 4.9, 94, '["US Amazon.com region","Never expires","Instant order-chat code","Escrow protected"]'::jsonb),
  ('steam-wallet-global-20', (SELECT id FROM users WHERE email='vino@greenland.market'), 'gift-cards', 'Gift cards', 'Steam Wallet Code — $20 Global', 'Instant digital Steam key compatible with global accounts.', 'Top up your Steam Wallet immediately and purchase games, DLCs, or in-game items. Automatically converts to your Steam account''s local currency upon redemption.', 1920, 2200, '', '/images/hero-giftcards.jpg', NULL, true, false, 'Instant code', 34, 318, 4.8, 62, '["Global activation","Auto currency conversion","Instant code release"]'::jsonb),
  ('instagram-followers-refill-30d', (SELECT id FROM users WHERE email='kelechi@greenland.market'), 'social', 'Social marketing', 'Instagram Followers — High Retention', '0–30 min start with 30-day automatic refill. Public profile URL only.', 'Boost your Instagram profile credibility with steady, compliant audience delivery. Transparent start window, natural pacing, and a 30-day refill policy included.', 290, 450, '/ 1K', '/images/hero-social.jpg', 'Popular', true, true, '0–30 min start', NULL, 980, 4.8, 215, '["30-day refill guarantee","No password ever asked","Gradual natural delivery","Public accounts only"]'::jsonb),
  ('tiktok-video-views-fast', (SELECT id FROM users WHERE email='kelechi@greenland.market'), 'social', 'Social marketing', 'TikTok Video Views — Rapid Boost', 'Kickstart organic discovery with fast, trackable video views.', 'Ideal for product launches, creator campaigns, and new uploads. Starts in 0–15 minutes with clear completion tracking right inside your Greenland order room.', 28, NULL, '/ 1K', '/images/hero-social.jpg', 'Best value', true, false, '0–15 min start', NULL, 1540, 4.9, 184, '["Starts within 15 minutes","Works on any public video","No login required"]'::jsonb),
  ('uk-virtual-number-telegram', (SELECT id FROM users WHERE email='amara@greenland.market'), 'numbers', 'Temporary numbers', 'United Kingdom (+44) Verification Number', 'Private short-term UK number for Telegram, WhatsApp or Google OTP.', 'Receive SMS verification codes cleanly without exposing your personal phone number. 91% average delivery success rate with automatic escrow refund if no SMS arrives.', 18, NULL, '/ SMS', '/images/hero-numbers.jpg', '91% success', true, false, 'Code in 1–3 min', 102, 874, 4.8, 141, '["Dedicated single-use line","20-minute rental window","Refund if no SMS arrives","Lawful use only"]'::jsonb),
  ('germany-virtual-number-google', (SELECT id FROM users WHERE email='amara@greenland.market'), 'numbers', 'Temporary numbers', 'Germany (+49) Private OTP Number', 'High-trust EU mobile number for instant verification codes.', 'Fresh German mobile range with 93% OTP delivery rate across major platforms. Code is delivered directly inside your Greenland order chat.', 22, NULL, '/ SMS', '/images/hero-numbers.jpg', NULL, true, false, 'Code in 1–3 min', 74, 512, 4.9, 88, '["EU mobile carrier pool","93% success rate","Instant allocation"]'::jsonb),
  ('europe-esim-5gb-30d', (SELECT id FROM users WHERE email='amara@greenland.market'), 'esim', 'eSIM and data', 'Europe Regional eSIM — 5 GB (30 Days)', 'High-speed 4G/5G data across 35 European countries via instant QR.', 'Travel seamlessly across the UK, France, Germany, Spain, Italy, Netherlands and 29 more European destinations. Scan your QR code before departure.', 1200, 1600, '', '/images/hero-esim.jpg', '35 countries', true, true, 'Instant QR code', 60, 492, 4.9, 109, '["35 European countries","Hotspot/tethering enabled","Activates on first connection","No physical SIM needed"]'::jsonb),
  ('global-esim-10gb-30d', (SELECT id FROM users WHERE email='amara@greenland.market'), 'esim', 'eSIM and data', 'Global Nomad eSIM — 10 GB (30 Days)', 'One QR code covering 100+ countries across 5 continents.', 'Built for multi-stop trips and remote founders. Connect automatically to tier-1 local carriers worldwide.', 2400, 3200, '', '/images/hero-esim.jpg', '100+ countries', true, false, 'Instant QR code', 41, 286, 4.9, 73, '["100+ countries covered","4G LTE & 5G ready","30-day validity"]'::jsonb),
  ('residential-rotating-proxy-1gb', (SELECT id FROM users WHERE email='kelechi@greenland.market'), 'proxies', 'Proxies', 'Rotating Residential Proxy — 1 GB', 'Ethically sourced residential IPs across 195 countries. HTTP & SOCKS5.', 'Clean rotating residential bandwidth with city and country targeting. Ideal for QA testing, localized SEO research, and price monitoring.', 450, 600, '/ GB', '/images/hero-proxies.jpg', '195 countries', true, true, 'Instant credentials', NULL, 365, 4.8, 57, '["HTTP & SOCKS5 support","Sticky or rotating sessions","Non-expiring 60-day traffic","Acceptable-use compliant"]'::jsonb),
  ('static-isp-proxy-us-uk', (SELECT id FROM users WHERE email='kelechi@greenland.market'), 'proxies', 'Proxies', 'Dedicated Static ISP Proxy — US / UK', 'Single dedicated ISP IP for 30 days with unlimited bandwidth.', 'Combines datacenter speed with genuine ISP ASN trust. Dedicated strictly to your account for the full 30-day rental period.', 320, NULL, '/ 30d', '/images/hero-proxies.jpg', NULL, true, false, 'Instant credentials', 15, 204, 4.9, 39, '["Dedicated single-tenant IP","Unlimited bandwidth","US or UK location choice"]'::jsonb),
  ('com-domain-registration-1yr', (SELECT id FROM users WHERE email='studio@greenland.market'), 'domains', 'Domains', '.COM Domain Registration — 1 Year', 'Includes free WHOIS privacy, DNS management and SSL-ready setup.', 'Register your brand''s .com domain directly through Greenland with full DNS control the same day.', 1199, 1499, '/ yr', '/images/listing-domains.jpg', 'Greenland', false, false, 'Same day', NULL, 310, 5.0, 64, '["Free WHOIS privacy","Custom DNS & nameservers","No hidden renewal markups"]'::jsonb),
  ('io-domain-registration-1yr', (SELECT id FROM users WHERE email='studio@greenland.market'), 'domains', 'Domains', '.IO Startup Domain — 1 Year', 'Popular tech & SaaS extension with full DNS management included.', 'Claim a crisp .io domain for your startup, developer tool or digital studio. Includes privacy protection and transfer lock.', 3900, 4900, '/ yr', '/images/listing-domains.jpg', NULL, false, false, 'Same day', NULL, 118, 5.0, 24, '["Full DNS control","Transfer lock security","Dedicated support"]'::jsonb),
  ('starter-brand-website-build', (SELECT id FROM users WHERE email='studio@greenland.market'), 'websites', 'Websites built for you', 'Starter Brand Website — Custom Build', 'Responsive 5-page modern website designed & launched by Greenland Studio.', 'Share your brief, brand colors and goals — our in-house designers and engineers craft a fast, mobile-first website delivered in 7 days.', 19900, 29900, '', '/images/listing-websites.jpg', 'Built by Greenland', false, true, '7 days', 4, 92, 5.0, 41, '["Up to 5 bespoke pages","Mobile & dark-mode ready","2 revision rounds","Source code handover"]'::jsonb),
  ('ecommerce-storefront-launch', (SELECT id FROM users WHERE email='studio@greenland.market'), 'websites', 'Websites built for you', 'Online Storefront — Full E-Commerce', 'Complete digital or physical store with catalog, cart and checkout.', 'Launch a conversion-focused online store tailored to your brand with 14-day post-launch care.', 49900, 65000, '', '/images/listing-websites.jpg', 'Studio Pro', false, false, '14 days', 3, 47, 5.0, 22, '["Catalog + checkout flow","Admin dashboard training","Performance optimized"]'::jsonb),
  ('brand-identity-logo-kit', (SELECT id FROM users WHERE email='studio@greenland.market'), 'freelance', 'Freelance work', 'Minimalist Logo & Brand Identity Kit', '3 crisp logo concepts, color palette, typography guide & vector files.', 'Stand out with a cohesive visual identity engineered for modern fintech, SaaS and digital storefronts.', 7500, 11000, '', '/images/listing-freelance.jpg', 'Featured', false, true, '3–5 days', NULL, 164, 4.9, 48, '["3 original concepts","Full vector source files","Brand style sheet PDF","Escrow milestone protection"]'::jsonb),
  ('landing-page-copywriting-audit', (SELECT id FROM users WHERE email='vino@greenland.market'), 'freelance', 'Freelance work', 'Conversion Copywriting & UX Audit', 'Sharpen your headlines, CTAs and value proposition in 48 hours.', 'Receive a line-by-line rewrite of your homepage plus a teardown covering clarity, trust signals, and conversion friction.', 4500, NULL, '', '/images/listing-freelance.jpg', NULL, false, false, '48 hours', NULL, 83, 4.9, 19, '["Full headline & CTA rewrite","Actionable UX checklist","1 follow-up polish round"]'::jsonb),
  ('global-mobile-airtime-topup-10', (SELECT id FROM users WHERE email='amara@greenland.market'), 'top-ups', 'Mobile top-ups', 'Global Mobile Airtime & Data — $10', 'Instant recharge to MTN, Airtel, Glo, Vodafone, AT&T and 140+ carriers.', 'Send prepaid airtime or data credit to family, teammates or your own line anywhere in the world.', 1000, NULL, '', '/images/listing-topups.jpg', '140+ carriers', true, true, 'Instant', NULL, 1210, 4.9, 203, '["140+ global carriers","Instant SMS confirmation","Zero hidden FX markup"]'::jsonb)
ON CONFLICT (slug) DO NOTHING;

-- 6. FAVORITES
INSERT INTO favorites (user_id, listing_id) VALUES
  ((SELECT id FROM users WHERE email='demo@greenland.market'), (SELECT id FROM listings WHERE slug='telegram-premium-12-months')),
  ((SELECT id FROM users WHERE email='demo@greenland.market'), (SELECT id FROM listings WHERE slug='starter-brand-website-build'))
ON CONFLICT (user_id, listing_id) DO NOTHING;

-- 7. ORDERS
INSERT INTO orders (
  order_number, buyer_id, seller_id, listing_id, listing_title, listing_category,
  quantity, unit_price_cents, total_cents, fee_cents, status, buyer_note, delivery_payload
) VALUES
  ('GL-10482',
   (SELECT id FROM users WHERE email='demo@greenland.market'),
   (SELECT id FROM users WHERE email='vino@greenland.market'),
   (SELECT id FROM listings WHERE slug='telegram-premium-12-months'),
   'Telegram Premium — 12 Months', 'Gift cards', 1, 2100, 2100, 168, 'delivered',
   'Activate for @alexmorgan_dev please!',
   'Gift link ready: https://t.me/giftcode/GL-DEMO-8842-PREM (sample demo code)'),
  ('GL-10465',
   (SELECT id FROM users WHERE email='demo@greenland.market'),
   (SELECT id FROM users WHERE email='amara@greenland.market'),
   (SELECT id FROM listings WHERE slug='europe-esim-5gb-30d'),
   'Europe Regional eSIM — 5 GB (30 Days)', 'eSIM and data', 1, 1200, 1200, 60, 'completed',
   'Flying to Berlin next Tuesday.',
   'SM-DP+ Address: rsp.greenland-demo.net · Activation Code: LPA:1$GL-EU5GB-9021')
ON CONFLICT (order_number) DO NOTHING;

-- 8. ORDER MESSAGES
INSERT INTO order_messages (order_id, sender_id, sender_role, body)
SELECT o.id, u.id, v.sender_role, v.body
FROM (VALUES
  ('GL-10482', 'demo@greenland.market', 'system', 'Order #GL-10482 paid. $21.00 is held safely in Greenland escrow until you confirm delivery.'),
  ('GL-10482', 'demo@greenland.market', 'buyer', 'Hi Vino! Just placed the order for @alexmorgan_dev.'),
  ('GL-10482', 'vino@greenland.market', 'seller', 'Thanks Alex! Your 12-month Telegram Premium gift link has been delivered above. Please test it and click Confirm when ready.'),
  ('GL-10465', 'demo@greenland.market', 'system', 'Order #GL-10465 completed. Escrow funds released to Amara Connect.'),
  ('GL-10465', 'amara@greenland.market', 'seller', 'Safe travels to Berlin! Your eSIM profile activates automatically on landing.')
) AS v(order_number, email, sender_role, body)
JOIN orders o ON o.order_number = v.order_number
JOIN users u ON u.email = v.email
WHERE NOT EXISTS (
  SELECT 1 FROM order_messages om WHERE om.order_id = o.id AND om.body = v.body
);

-- 9. REVIEWS
INSERT INTO reviews (listing_id, order_id, author_id, rating, comment)
VALUES (
  (SELECT id FROM listings WHERE slug='europe-esim-5gb-30d'),
  (SELECT id FROM orders WHERE order_number='GL-10465'),
  (SELECT id FROM users WHERE email='demo@greenland.market'),
  5,
  'Scanned the QR code in two minutes and had 5G the second I landed in Berlin. Seamless!'
) ON CONFLICT (order_id) DO NOTHING;

INSERT INTO reviews (listing_id, order_id, author_id, rating, comment)
SELECT l.id, NULL, u.id, v.rating, v.comment
FROM (VALUES
  ('telegram-premium-12-months', 'amara@greenland.market', 5, 'Delivered in under 2 minutes. Official gift link worked right away, zero hassle.'),
  ('instagram-followers-refill-30d', 'vino@greenland.market', 5, 'Steady delivery and kept the exact count after 3 weeks. Will order again for our store launch.')
) AS v(slug, email, rating, comment)
JOIN listings l ON l.slug = v.slug
JOIN users u ON u.email = v.email
WHERE NOT EXISTS (
  SELECT 1 FROM reviews r WHERE r.listing_id = l.id AND r.author_id = u.id AND r.comment = v.comment
);

-- 10. P2P OFFERS (only inserted if table is empty)
INSERT INTO p2p_offers (
  seller_id, merchant_name, merchant_initials, merchant_color, side, asset, fiat_currency,
  price_per_unit, min_amount, max_amount, available_amount, payment_method, completion_rate, trades_count, is_verified, terms
)
SELECT
  (SELECT id FROM users WHERE email = v.seller_email),
  v.merchant_name, v.initials, v.color, v.side, v.asset, v.fiat,
  v.price, v.min_amt, v.max_amt, v.avail, v.method, v.rate, v.trades, true, v.terms
FROM (VALUES
  ('kelechi@greenland.market', 'Kelechi O.', 'KO', '#16a34a', 'buy', 'USDT', 'NGN', 1512::real, 20000, 400000, 2450::real, 'Bank transfer', 99, 412, 'Instant release once transfer reflects. No crypto keywords in narration.'),
  ('amara@greenland.market', 'Amara T.', 'AT', '#a855f7', 'buy', 'USDT', 'NGN', 1515::real, 10000, 250000, 1820::real, 'Mobile money', 98, 288, 'Online 24/7. Same-name account transfers only.'),
  (NULL, 'Daniel K.', 'DK', '#0ea5e9', 'buy', 'USDT', 'NGN', 1509::real, 50000, 600000, 4900::real, 'Bank transfer', 97, 176, 'Fast desk. Pay within 30 minutes and tap Paid in the trade room.'),
  ('vino@greenland.market', 'Vino FX', 'VF', '#f59e0b', 'buy', 'USDT', 'USD', 1.01::real, 50, 2500, 6200::real, 'Wise / ACH', 99, 530, 'Verified accounts only. Release within 5 minutes of receipt.'),
  (NULL, 'Chidi M.', 'CM', '#14b8a6', 'sell', 'USDT', 'NGN', 1504::real, 15000, 500000, 3100::real, 'Bank transfer', 99, 364, 'I send NGN within 3 minutes from my verified corporate account.'),
  (NULL, 'Sofia R.', 'SR', '#ec4899', 'sell', 'USDT', 'NGN', 1501::real, 10000, 300000, 1950::real, 'Mobile money', 98, 215, 'Quick settlement, friendly chat support.'),
  (NULL, 'Nordic Desk', 'ND', '#6366f1', 'buy', 'BTC', 'USD', 94250::real, 100, 5000, 0.42::real, 'SEPA / Wise', 100, 198, 'Institutional liquidity desk. Escrow-protected only.'),
  ('vino@greenland.market', 'Vino FX', 'VF', '#15803d', 'sell', 'USDT', 'USD', 0.995::real, 50, 3000, 8400::real, 'Wise / ACH', 99, 604, 'Fast USD payout directly to your verified account.')
) AS v(seller_email, merchant_name, initials, color, side, asset, fiat, price, min_amt, max_amt, avail, method, rate, trades, terms)
WHERE NOT EXISTS (SELECT 1 FROM p2p_offers);

-- 11. GIFT CARD OFFERS (only inserted if table is empty)
INSERT INTO gift_card_brands (slug, name, category, image_url, color, sort_order)
VALUES
  ('amazon', 'Amazon', 'Shopping', '/images/gift-cards/brands/amazon.svg', '#f59e0b', 25),
  ('apple', 'Apple', 'Software', '/images/gift-cards/brands/apple.svg', '#334155', 30),
  ('steam', 'Steam', 'Gaming', '/images/gift-cards/brands/steam.svg', '#171a21', 160),
  ('google-play', 'Google Play', 'Software', '/images/gift-cards/brands/google-play.svg', '#01875f', 70),
  ('playstation', 'PlayStation', 'Gaming', '/images/gift-cards/brands/playstation.svg', '#003791', 110),
  ('netflix', 'Netflix', 'Streaming', '/images/gift-cards/brands/netflix.svg', '#e50914', 90),
  ('spotify', 'Spotify', 'Streaming', '/images/gift-cards/brands/spotify.svg', '#1db954', 140)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO gift_card_offers (seller_id, brand_id, brand, category, region, face_value_cents, price_cents, stock, color, is_instant)
SELECT u.id, b.id, v.brand, v.category, v.region, v.face, v.price, v.stock, v.color, true
FROM (VALUES
  ('vino@greenland.market', 'Amazon', 'Shopping', 'US', 2500, 2400, 40, '#f59e0b'),
  ('vino@greenland.market', 'Amazon', 'Shopping', 'US', 10000, 9600, 19, '#f59e0b'),
  ('vino@greenland.market', 'Apple', 'Software', 'US', 5000, 4850, 25, '#334155'),
  ('vino@greenland.market', 'Steam', 'Gaming', 'Global', 2000, 1920, 34, '#1e3a8a'),
  ('amara@greenland.market', 'Google Play', 'Software', 'US', 2500, 2420, 30, '#16a34a'),
  ('amara@greenland.market', 'PlayStation', 'Gaming', 'UK', 5000, 4800, 14, '#2563eb'),
  ('vino@greenland.market', 'Netflix', 'Streaming', 'US', 3000, 2900, 22, '#dc2626'),
  ('kelechi@greenland.market', 'Spotify', 'Streaming', 'EU', 3000, 2850, 18, '#15803d')
) AS v(email, brand, category, region, face, price, stock, color)
JOIN users u ON u.email = v.email
JOIN gift_card_brands b ON b.slug = lower(replace(v.brand, ' ', '-'))
WHERE NOT EXISTS (SELECT 1 FROM gift_card_offers);

-- 12. SERVICE ORDERS
INSERT INTO service_orders (reference, user_id, merchant_id, service_type, title, subtitle, amount_cents, status, details, delivery_payload)
VALUES
  ('BST-2601-4821',
   (SELECT id FROM users WHERE email='demo@greenland.market'), NULL, 'boost',
   'Instagram Followers — High Retention', '2,000 units · @alexmorgan_dev', 580, 'processing',
   '{"platform":"instagram","quantity":2000,"delivered":1340,"target":"https://instagram.com/alexmorgan_dev","refill":"30-day refill"}'::jsonb,
   'In progress · 1,340 / 2,000 delivered'),
  ('PRX-260101-A9K2M1',
   (SELECT id FROM users WHERE email='demo@greenland.market'), NULL, 'proxy',
   'Rotating Residential · 1 GB', '195 countries · HTTP/SOCKS5', 450, 'active',
   '{"type":"residential","region":"United States","protocol":"HTTP/SOCKS5","host":"res.greenland-proxy.net","port":8230,"username":"gl_alex_921","bandwidthMb":1024,"usedMb":184}'::jsonb,
   'res.greenland-proxy.net:8230:gl_alex_921:demo_pass_8842'),
  ('WEB2601904',
   (SELECT id FROM users WHERE email='demo@greenland.market'),
   (SELECT id FROM users WHERE email='studio@greenland.market'), 'website_project',
   'Starter Brand Landing Page', 'nordicflow.io · Greenland Studio', 19900, 'processing',
   '{"packageSlug":"starter-landing-page","domain":"nordicflow.io","milestone":2,"milestones":["Brief approved","UI design","Development","QA & Launch"]}'::jsonb,
   'Figma preview link shared · Milestone 2/4 in progress'),
  ('DOM-2601-7712',
   (SELECT id FROM users WHERE email='demo@greenland.market'), NULL, 'domain',
   'nordicflow.io', '1 year · WHOIS privacy enabled', 3900, 'active',
   '{"domain":"nordicflow.io","years":1,"nameservers":["ns1.greenland-dns.com","ns2.greenland-dns.com"],"autoRenew":true}'::jsonb,
   'Active · Managed via Greenland DNS'),
  ('GC-2601-3319',
   (SELECT id FROM users WHERE email='demo@greenland.market'),
   (SELECT id FROM users WHERE email='vino@greenland.market'), 'giftcard',
   'Amazon $25 Gift Card (US)', 'Sold by Vino Digital', 2400, 'delivered',
   '{"brand":"Amazon","region":"US","faceValueCents":2500,"revealed":false}'::jsonb,
   'AMZN-DEMO-7742-XK9P'),
  ('P2P-2601-5501',
   (SELECT id FROM users WHERE email='demo@greenland.market'),
   (SELECT id FROM users WHERE email='vino@greenland.market'), 'p2p',
   'Buy 100 USDT', 'Vino FX · Wise / ACH', 10100, 'pending',
   '{"side":"buy","asset":"USDT","cryptoAmount":100,"fiatCurrency":"USD","fiatAmount":101,"rate":1.01,"paymentMethod":"Wise / ACH","merchantName":"Vino FX"}'::jsonb,
   '')
ON CONFLICT (reference) DO NOTHING;

-- 13. NOTIFICATIONS
INSERT INTO notifications (user_id, category, title, body, url, is_read)
SELECT u.id, v.category, v.title, v.body, v.url, v.is_read
FROM (VALUES
  ('demo@greenland.market', 'order', 'Order #GL-10482 delivered', 'Vino Digital delivered your Telegram Premium gift link. Please inspect and confirm.', '/dashboard/orders', false),
  ('demo@greenland.market', 'wallet', 'Wallet funded ($1,245.50)', 'Your sandbox wallet balance is ready for instant checkout across all hubs.', '/dashboard/wallet', false),
  ('demo@greenland.market', 'security', 'Identity Level 1 approved', 'Your personal verification is active. Upgrade to Level 2 for higher withdrawal limits.', '/dashboard/settings/identity', true),
  ('demo@greenland.market', 'promo', 'Earn $5 per friend invited', 'Share your referral code ALEX2026 and earn when friends complete their first order.', '/dashboard/referrals', true),
  ('vino@greenland.market', 'order', 'New order #GL-10482', 'Alex Morgan purchased Telegram Premium — 12 Months ($21.00).', '/dashboard/seller/orders', false),
  ('vino@greenland.market', 'wallet', 'Payout account verified', 'Your Barclays UK payout destination is verified and ready for withdrawals.', '/dashboard/seller/payouts', true)
) AS v(email, category, title, body, url, is_read)
JOIN users u ON u.email = v.email
WHERE NOT EXISTS (
  SELECT 1 FROM notifications n WHERE n.user_id = u.id AND n.title = v.title
);

-- 14. REFERRALS
INSERT INTO referrals (referrer_id, referred_name, event, reward_cents, status)
SELECT u.id, v.referred_name, v.event, v.reward_cents, v.status
FROM (VALUES
  ('demo@greenland.market', 'Jordan Lee', 'first_completed_order', 500, 'paid'),
  ('demo@greenland.market', 'Maya Patel', 'seller_verified', 2500, 'pending'),
  ('demo@greenland.market', 'Sam Okafor', 'signup', 0, 'pending')
) AS v(email, referred_name, event, reward_cents, status)
JOIN users u ON u.email = v.email
WHERE NOT EXISTS (
  SELECT 1 FROM referrals r WHERE r.referrer_id = u.id AND r.referred_name = v.referred_name
);

-- 15. SELLER STORIES
INSERT INTO seller_stories (seller_id, title, caption, image_url, tone, cta_label, cta_url)
SELECT u.id, v.title, v.caption, v.image_url, v.tone, v.cta_label, v.cta_url
FROM (VALUES
  ('vino@greenland.market', 'Telegram Premium 28% off', 'Fresh batch of 12-month official gift links just restocked — instant delivery in your order chat.', '/images/hero-giftcards.jpg', '#b45309', 'View offer', '/marketplace/telegram-premium-12-months'),
  ('amara@greenland.market', 'Europe 5G eSIM restocked', 'Heading to Europe? Grab 5 GB across 35 countries for $12 with instant QR activation.', '/images/hero-esim.jpg', '#7e22ce', 'See plan', '/marketplace/europe-esim-5gb-30d'),
  ('kelechi@greenland.market', 'New UK/US ISP proxies', 'Dedicated static ISP IPs with unlimited 30-day bandwidth are live now.', '/images/hero-proxies.jpg', '#0f766e', 'Compare proxies', '/marketplace/static-isp-proxy-us-uk'),
  ('studio@greenland.market', '4 website slots open', 'Book a custom 5-page brand website designed & shipped in 7 days by Greenland Studio.', '/images/listing-websites.jpg', '#15803d', 'Book build', '/marketplace/starter-brand-website-build')
) AS v(email, title, caption, image_url, tone, cta_label, cta_url)
JOIN users u ON u.email = v.email
WHERE NOT EXISTS (
  SELECT 1 FROM seller_stories s WHERE s.seller_id = u.id AND s.title = v.title
);

COMMIT;
```

---

## 8. Static / Config-Based Data (Not Stored in PostgreSQL)

These catalogs are currently defined in TypeScript files rather than database tables (you can move them into PostgreSQL later if you add an admin panel):

| File | Constants |
| --- | --- |
| `src/lib/format.ts` | `FX_RATES` (`USD`, `EUR`, `GBP`, `NGN`, `CAD`, `GHS`) |
| `src/lib/greenland-config.ts` | `SITE`, `ANNOUNCEMENT`, `PUBLIC_MENUS`, `FOOTER_COLUMNS`, `HERO_SLIDES`, `HOME_FEATURES`, `HOME_SERVICES` (9 categories), `HOME_ACTIONS`, `HOW_IT_WORKS`, `SELLER_PLANS` (`starter`, `professional`, `business`), `HELP_FAQS`, `LEGAL_POLICIES`, `SYSTEM_SERVICES` |
| `src/lib/app-catalogs.ts` | `APP_NAV_GROUPS`, `BOOST_PLATFORMS`, `BOOST_SERVICES`, `NUMBER_COUNTRIES`, `NUMBER_SERVICES`, `PROXY_PLANS`, `PREMIUM_SUBSCRIPTIONS`, `GIFT_CATALOG`, `TOPUP_COUNTRIES`, `BILL_CATEGORIES`, `GAMING_VOUCHERS`, `WEBSITE_PACKAGES`, `BUSINESS_PACKAGES`, `DEPOSIT_GATEWAYS` |
| `src/app/api/domains/check/route.ts` | `TLDS` (`.com`, `.io`, `.app`, `.co`, `.store`, `.ng`) and `TAKEN_NAMES` |
