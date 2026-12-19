import "dotenv/config";
import bcrypt from "bcryptjs";
import { and, eq, sql } from "drizzle-orm";
import { db, pool } from "./index";
import {
  users,
  wallets,
  walletTransactions,
  listings,
  orders,
  orderMessages,
  reviews,
  p2pAssets,
  p2pNetworks,
  p2pAssetNetworks,
  p2pOffers,
  sellerStories,
  favorites,
  notifications,
  payoutAccounts,
  giftCardBrands,
  giftCardOffers,
  serviceOrders,
  announcements,
  categories,
  categoryAttributes,
  listingAttributeValues,
  websiteProjectTypes,
} from "./schema";
import { websiteProjectTypeSeeds } from "./website-project-types";
import { giftCardBrandSeeds } from "./gift-card-brand-seed";
import { seedGiftCatalog } from "./gift-catalog-seed";
import {
  p2pAssetNetworkSeeds,
  p2pAssetSeeds,
  p2pNetworkSeeds,
} from "./p2p-catalog-seed";
import { seedBoostData } from "./boost-seed";

type CategoryDefinition = {
  slug: string;
  name: string;
  description: string;
  serviceCandidates: string[];
  attributes?: string;
  featured?: boolean;
  children?: CategoryDefinition[];
};

type AttributeDefinition = {
  key: string;
  label: string;
  inputType: string;
  options?: string[] | Record<string, string>;
  isRequired?: boolean;
  isFilterable?: boolean;
};

const GENERIC_SERVICE_TYPES = ["digital_product", "digital_products", "marketplace", "product", "digital"];
const AVAILABLE_SERVICE_TYPES = new Set([
  "boost", "number", "esim", "giftcard", "proxy", "domain", "website_project",
  "freelance", "topup", "subscription", "gaming", "software", "website_template",
  "digital_product", "course",
]);

const CATEGORY_ATTRIBUTE_SEEDS: Record<string, AttributeDefinition[]> = {
  social: [
    { key: "account_age", label: "Account age", inputType: "select", options: { under_1y: "Under 1 year", "1_2y": "1-2 years", "2_4y": "2-4 years", "4y_plus": "4+ years" }, isRequired: true, isFilterable: true },
    { key: "followers", label: "Followers (approx.)", inputType: "number" },
    { key: "country", label: "Account country", inputType: "country", isFilterable: true },
    { key: "account_type", label: "Account type", inputType: "select", options: { personal: "Personal", creator: "Creator", business: "Business" }, isRequired: true, isFilterable: true },
    { key: "email_included", label: "Email included", inputType: "boolean", isFilterable: true },
    { key: "verification", label: "Verification", inputType: "select", options: { email: "Email verified", phone: "Phone verified", none: "None" }, isFilterable: true },
  ],
  subscription: [
    { key: "service_name", label: "Service", inputType: "text", isRequired: true },
    { key: "duration_months", label: "Duration (months)", inputType: "number", isRequired: true, isFilterable: true },
    { key: "activation", label: "Activation method", inputType: "select", options: { own_account: "On your own account", invite: "Invite link", shared: "Shared login" }, isRequired: true, isFilterable: true },
    { key: "region", label: "Region", inputType: "country", isFilterable: true },
    { key: "renewal", label: "Renewal", inputType: "select", options: { none: "Does not renew", auto: "Renews automatically" } },
  ],
  gaming_credit: [
    { key: "platform_name", label: "Platform or game", inputType: "text", isRequired: true },
    { key: "credit_value", label: "Credit value", inputType: "text", isRequired: true },
    { key: "region", label: "Region", inputType: "country", isFilterable: true },
    { key: "delivery_format", label: "Delivery", inputType: "select", options: { code: "Code", top_up: "Direct top-up" }, isRequired: true, isFilterable: true },
  ],
  gaming_account: [
    { key: "game", label: "Game", inputType: "text", isRequired: true },
    { key: "level_rank", label: "Level or rank", inputType: "text" },
    { key: "region", label: "Region", inputType: "country", isFilterable: true },
    { key: "email_included", label: "Email included", inputType: "boolean", isFilterable: true },
  ],
  software: [
    { key: "product_name", label: "Product", inputType: "text", isRequired: true },
    { key: "license_type", label: "Licence type", inputType: "select", options: { retail: "Retail", oem: "OEM", subscription: "Subscription", volume: "Volume" }, isRequired: true, isFilterable: true },
    { key: "devices", label: "Devices covered", inputType: "number", isRequired: true },
    { key: "language", label: "Language", inputType: "text" },
    { key: "lifetime", label: "Lifetime licence", inputType: "boolean", isFilterable: true },
  ],
  template: [
    { key: "framework", label: "Built with", inputType: "select", options: { html: "HTML/CSS", laravel: "Laravel", react: "React", vue: "Vue", wordpress: "WordPress" }, isRequired: true, isFilterable: true },
    { key: "pages", label: "Pages included", inputType: "number" },
    { key: "license", label: "Licence", inputType: "select", options: { single: "Single site", multi: "Multiple sites", extended: "Extended" }, isRequired: true, isFilterable: true },
    { key: "responsive", label: "Responsive", inputType: "boolean" },
    { key: "demo_url", label: "Demo page", inputType: "url" },
  ],
  digital: [
    { key: "format", label: "Format", inputType: "select", options: { ebook: "E-book", template: "Template", preset: "Presets", audio: "Audio", video: "Video", other: "Other" }, isRequired: true, isFilterable: true },
    { key: "file_size", label: "File size", inputType: "text" },
    { key: "language", label: "Language", inputType: "text", isFilterable: true },
    { key: "updates", label: "Free updates included", inputType: "boolean" },
  ],
  course: [
    { key: "level", label: "Level", inputType: "select", options: { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" }, isRequired: true, isFilterable: true },
    { key: "duration_hours", label: "Length (hours)", inputType: "number" },
    { key: "language", label: "Language", inputType: "text", isFilterable: true },
    { key: "certificate", label: "Certificate included", inputType: "boolean", isFilterable: true },
  ],
  giftcard: [
    { key: "brand", label: "Brand", inputType: "select", options: ["Amazon", "Apple", "Google Play", "Netflix", "PlayStation", "Steam"], isFilterable: true },
    { key: "region", label: "Region", inputType: "select", options: ["Global", "US", "UK", "EU"], isFilterable: true },
  ],
  esim: [
    { key: "coverage", label: "Coverage", inputType: "select", options: ["Local", "Regional", "Global"], isFilterable: true },
    { key: "data_allowance", label: "Data allowance", inputType: "text" },
  ],
  number: [
    { key: "country", label: "Country", inputType: "country", isFilterable: true },
    { key: "platform", label: "Supported platform", inputType: "text" },
  ],
  proxy: [
    { key: "proxy_type", label: "Proxy type", inputType: "select", options: ["Residential", "Datacenter", "Static ISP"], isFilterable: true },
    { key: "location", label: "Location", inputType: "country", isFilterable: true },
  ],
  domain: [
    { key: "extension", label: "Domain extension", inputType: "select", options: [".com", ".io", ".app", ".co", ".store", ".ng"], isFilterable: true },
  ],
  topup: [
    { key: "country", label: "Country", inputType: "country", isFilterable: true },
    { key: "carrier", label: "Carrier", inputType: "text" },
  ],
  social_marketing: [
    { key: "platform", label: "Platform", inputType: "select", options: ["Instagram", "TikTok", "YouTube", "X", "Telegram"], isFilterable: true },
  ],
};

const MARKETPLACE_CATEGORY_TREE: CategoryDefinition[] = [
  {
    slug: "social-media-accounts", name: "Social media accounts",
    description: "Reviewed social media accounts from verified sellers, with the details buyers need before they decide.",
    serviceCandidates: ["boost"], attributes: "social", featured: true,
  },
  {
    slug: "premium-subscriptions", name: "Premium subscriptions",
    description: "Streaming, privacy and productivity subscriptions delivered with clear activation steps.",
    serviceCandidates: ["subscription"], featured: true,
    children: [
      { slug: "streaming-entertainment", name: "Streaming and entertainment", description: "Video and music streaming plans.", serviceCandidates: ["subscription"], attributes: "subscription" },
      { slug: "vpn-privacy", name: "VPN and privacy", description: "VPN and privacy tools for your devices.", serviceCandidates: ["subscription"], attributes: "subscription" },
      { slug: "productivity-ai-tools", name: "Productivity and AI tools", description: "Work, design and AI assistant plans.", serviceCandidates: ["subscription"], attributes: "subscription" },
      { slug: "music-audio", name: "Music and audio", description: "Music, podcast and audiobook plans.", serviceCandidates: ["subscription"], attributes: "subscription" },
      { slug: "messaging-premium", name: "Messaging subscriptions", description: "Premium messaging subscriptions delivered through official activation.", serviceCandidates: ["subscription"], attributes: "subscription" },
    ],
  },
  {
    slug: "gaming", name: "Gaming", description: "Game credit, wallet codes and game accounts.",
    serviceCandidates: ["gaming"], featured: true,
    children: [
      { slug: "game-credit-wallets", name: "Game credit and wallet codes", description: "Store credit and in-game currency.", serviceCandidates: ["gaming"], attributes: "gaming_credit" },
      { slug: "game-accounts-items", name: "Game accounts and items", description: "Accounts, ranks and in-game items.", serviceCandidates: ["gaming"], attributes: "gaming_account" },
    ],
  },
  {
    slug: "software-licenses", name: "Software and licences", description: "Operating system, office and security software licences.",
    serviceCandidates: ["software"], children: [
      { slug: "operating-systems", name: "Operating systems", description: "OS licence keys.", serviceCandidates: ["software"], attributes: "software" },
      { slug: "office-productivity", name: "Office and productivity", description: "Office suites and work tools.", serviceCandidates: ["software"], attributes: "software" },
      { slug: "security-antivirus", name: "Security and antivirus", description: "Antivirus and device protection.", serviceCandidates: ["software"], attributes: "software" },
    ],
  },
  {
    slug: "website-templates", name: "Website templates", description: "Ready-made website templates and themes with a clear licence.",
    serviceCandidates: ["website_template"], attributes: "template",
  },
  {
    slug: "digital-products", name: "Digital products", description: "E-books, presets, templates and other downloadable products.",
    serviceCandidates: ["digital_product"], attributes: "digital", children: [
      { slug: "digital-gift-cards", name: "Digital gift cards", description: "Region-verified digital gift cards delivered securely.", serviceCandidates: ["giftcard"], attributes: "giftcard" },
      { slug: "esim-data-plans", name: "eSIM data plans", description: "Digital SIM plans for local, regional and global coverage.", serviceCandidates: ["esim"], attributes: "esim" },
      { slug: "virtual-numbers", name: "Virtual numbers", description: "Short-term numbers for lawful verification use.", serviceCandidates: ["number"], attributes: "number" },
      { slug: "proxy-services", name: "Proxy services", description: "Residential and ISP proxy plans with clear usage terms.", serviceCandidates: ["proxy"], attributes: "proxy" },
      { slug: "domain-names", name: "Domain names", description: "Domain registrations and related digital services.", serviceCandidates: ["domain"], attributes: "domain" },
      { slug: "mobile-top-ups", name: "Mobile top-ups", description: "Airtime and data top-ups for supported carriers.", serviceCandidates: ["topup"], attributes: "topup" },
    ],
  },
  {
    slug: "creative-digital-services", name: "Creative and web services",
    description: "Custom websites, design and other professional digital services.",
    serviceCandidates: ["freelance", "website_project"], children: [
      { slug: "custom-websites", name: "Custom websites", description: "Websites designed, built and launched for your business.", serviceCandidates: ["website_project"] },
      { slug: "freelance-services", name: "Freelance services", description: "Design, writing and other digital services from independent sellers.", serviceCandidates: ["freelance"] },
      { slug: "social-marketing-services", name: "Social marketing services", description: "Social promotion packages with clear delivery and refill terms.", serviceCandidates: ["boost"], attributes: "social_marketing" },
    ],
  },
  {
    slug: "online-learning", name: "Online learning", description: "Courses and learning material from experienced sellers.",
    serviceCandidates: ["course"], attributes: "course",
  },
];

async function seed() {
  console.log("Seeding Greenland database...");

  await seedBoostData();
  await db.insert(p2pAssets).values(p2pAssetSeeds.map((asset) => ({ ...asset }))).onConflictDoNothing();
  await db.insert(p2pNetworks).values(p2pNetworkSeeds.map((network) => ({ ...network }))).onConflictDoNothing();
  await db
    .insert(p2pAssetNetworks)
    .values(p2pAssetNetworkSeeds.map((pair) => ({ ...pair })))
    .onConflictDoNothing();

  const demoPass = await bcrypt.hash("Greenland123!", 10);

  const seedUsers = [
    {
      name: "Alex Morgan",
      email: "demo@greenland.market",
      passwordHash: demoPass,
      role: "customer",
      country: "United States",
      preferredCurrency: "USD",
      avatarColor: "#16a34a",
      isVerified: true,
      referralCode: "ALEX2026",
      kycStatus: "approved",
      kycLevel: 1,
      businessKycStatus: "none",
      bio: "Digital founder buying eSIMs, domains, and design services across Greenland.",
      storeName: null,
      storeSlug: null,
      sellerPlan: "none",
      sellerRating: 5.0,
      sellerSalesCount: 0,
      balanceCents: 124550,
      pendingCents: 0,
    },
    {
      name: "Vino Digital",
      email: "vino@greenland.market",
      passwordHash: demoPass,
      role: "seller",
      country: "United Kingdom",
      preferredCurrency: "USD",
      avatarColor: "#0ea5e9",
      isVerified: true,
      referralCode: "VINO2026",
      kycStatus: "approved",
      kycLevel: 2,
      businessKycStatus: "approved",
      bio: "Authorized digital gift cards, Telegram Premium, and instant software codes with 99.6% positive feedback.",
      storeName: "Vino Digital",
      storeSlug: "vino-digital",
      sellerPlan: "professional",
      sellerRating: 4.9,
      sellerSalesCount: 1842,
      balanceCents: 348200,
      pendingCents: 2100,
    },
    {
      name: "Amara Connect",
      email: "amara@greenland.market",
      passwordHash: demoPass,
      role: "seller",
      country: "Nigeria",
      preferredCurrency: "USD",
      avatarColor: "#a855f7",
      isVerified: true,
      referralCode: "AMARA26",
      kycStatus: "approved",
      kycLevel: 2,
      businessKycStatus: "approved",
      bio: "Global eSIM data plans, virtual verification numbers, and instant mobile top-ups for travelers and teams.",
      storeName: "Amara Connect",
      storeSlug: "amara-connect",
      sellerPlan: "business",
      sellerRating: 4.9,
      sellerSalesCount: 2390,
      balanceCents: 512000,
      pendingCents: 1200,
    },
    {
      name: "Kelechi Cloud",
      email: "kelechi@greenland.market",
      passwordHash: demoPass,
      role: "seller",
      country: "Germany",
      preferredCurrency: "USD",
      avatarColor: "#14b8a6",
      isVerified: true,
      referralCode: "KELECHI6",
      kycStatus: "approved",
      kycLevel: 2,
      businessKycStatus: "approved",
      bio: "Clean residential, datacenter and static ISP proxy infrastructure plus compliant social growth campaigns.",
      storeName: "Kelechi Cloud",
      storeSlug: "kelechi-cloud",
      sellerPlan: "professional",
      sellerRating: 4.8,
      sellerSalesCount: 1126,
      balanceCents: 219500,
      pendingCents: 0,
    },
    {
      name: "Greenland Studio",
      email: "studio@greenland.market",
      passwordHash: demoPass,
      role: "admin",
      country: "United States",
      preferredCurrency: "USD",
      avatarColor: "#15803d",
      isVerified: true,
      referralCode: "GLSTUDIO",
      kycStatus: "approved",
      kycLevel: 3,
      businessKycStatus: "approved",
      bio: "Official Greenland team building custom websites, domain registrations, and brand packages.",
      storeName: "Greenland Studio",
      storeSlug: "greenland-studio",
      sellerPlan: "business",
      sellerRating: 5.0,
      sellerSalesCount: 640,
      balanceCents: 890000,
      pendingCents: 0,
    },
  ];

  const userMap = new Map<string, string>();

  for (const u of seedUsers) {
    const existing = await db.select().from(users).where(eq(users.email, u.email)).limit(1);
    let userId: string;
    if (existing.length > 0) {
      userId = existing[0].id;
      // Backfill new columns on existing users
      await db
        .update(users)
        .set({
          referralCode: existing[0].referralCode ?? u.referralCode,
          emailVerifiedAt: existing[0].emailVerifiedAt ?? new Date(),
          kycStatus: existing[0].kycStatus === "none" ? u.kycStatus : existing[0].kycStatus,
          kycLevel: existing[0].kycLevel === 0 ? u.kycLevel : existing[0].kycLevel,
          businessKycStatus: existing[0].businessKycStatus === "none" ? u.businessKycStatus : existing[0].businessKycStatus,
        })
        .where(eq(users.id, userId));
    } else {
      const [inserted] = await db
        .insert(users)
        .values({
          name: u.name,
          email: u.email,
          passwordHash: u.passwordHash,
          role: u.role,
          country: u.country,
          preferredCurrency: u.preferredCurrency,
          avatarColor: u.avatarColor,
          isVerified: u.isVerified,
          emailVerifiedAt: new Date(),
          referralCode: u.referralCode,
          kycStatus: u.kycStatus,
          kycLevel: u.kycLevel,
          businessKycStatus: u.businessKycStatus,
          bio: u.bio,
          storeName: u.storeName,
          storeSlug: u.storeSlug,
          sellerPlan: u.sellerPlan,
          sellerRating: u.sellerRating,
          sellerSalesCount: u.sellerSalesCount,
        })
        .returning({ id: users.id });
      userId = inserted.id;

      await db.insert(wallets).values({
        userId,
        currency: "USD",
        balanceCents: u.balanceCents,
        pendingCents: u.pendingCents,
      });

      await db.insert(walletTransactions).values({
        userId,
        type: "deposit",
        amountCents: u.balanceCents,
        status: "completed",
        reference: `DEP-${u.email.slice(0, 4).toUpperCase()}01`,
        description: "Initial wallet funding (sandbox)",
      });
    }
    userMap.set(u.email, userId);
  }

  await db
    .insert(websiteProjectTypes)
    .values(websiteProjectTypeSeeds)
    .onConflictDoUpdate({
      target: websiteProjectTypes.slug,
      set: {
        name: sql`excluded.name`,
        description: sql`excluded.description`,
        fields: sql`excluded.fields`,
        sortOrder: sql`excluded.sort_order`,
        updatedAt: new Date(),
      },
    });

  const demoId = userMap.get("demo@greenland.market")!;
  const vinoId = userMap.get("vino@greenland.market")!;
  const amaraId = userMap.get("amara@greenland.market")!;
  const kelechiId = userMap.get("kelechi@greenland.market")!;
  const studioId = userMap.get("studio@greenland.market")!;

  const categoryIdBySlug = new Map<string, number>();
  const categoryNameBySlug = new Map<string, string>();
  const categoryAttributeIdByKey = new Map<string, number>();
  const categoryImages: Record<string, string> = {
    "social-media-accounts": "/images/marketplace/categories/social-media-accounts.svg",
    "premium-subscriptions": "/images/marketplace/categories/premium-subscriptions.svg",
    "streaming-entertainment": "/images/marketplace/categories/premium-subscriptions.svg",
    "vpn-privacy": "/images/marketplace/categories/premium-subscriptions.svg",
    "productivity-ai-tools": "/images/marketplace/categories/premium-subscriptions.svg",
    "music-audio": "/images/marketplace/categories/premium-subscriptions.svg",
    "messaging-premium": "/images/marketplace/categories/premium-subscriptions.svg",
    gaming: "/images/marketplace/categories/gaming.svg",
    "game-credit-wallets": "/images/marketplace/categories/gaming.svg",
    "game-accounts-items": "/images/marketplace/categories/gaming.svg",
    "software-licenses": "/images/marketplace/categories/software-licenses.svg",
    "operating-systems": "/images/marketplace/categories/software-licenses.svg",
    "office-productivity": "/images/marketplace/categories/software-licenses.svg",
    "security-antivirus": "/images/marketplace/categories/software-licenses.svg",
    "website-templates": "/images/marketplace/categories/website-templates.svg",
    "digital-products": "/images/marketplace/categories/digital-products.svg",
    "digital-gift-cards": "/images/marketplace/categories/digital-products.svg",
    "esim-data-plans": "/images/marketplace/categories/digital-products.svg",
    "virtual-numbers": "/images/marketplace/categories/digital-products.svg",
    "proxy-services": "/images/marketplace/categories/digital-products.svg",
    "domain-names": "/images/marketplace/categories/digital-products.svg",
    "mobile-top-ups": "/images/marketplace/categories/digital-products.svg",
    "creative-digital-services": "/images/marketplace/categories/creative-digital-services.svg",
    "custom-websites": "/images/marketplace/categories/creative-digital-services.svg",
    "freelance-services": "/images/marketplace/categories/creative-digital-services.svg",
    "social-marketing-services": "/images/marketplace/categories/creative-digital-services.svg",
    "online-learning": "/images/marketplace/categories/online-learning.svg",
  };

  const resolveServiceType = (candidates: string[]) => {
    const serviceType = [...candidates, ...GENERIC_SERVICE_TYPES].find((candidate) =>
      AVAILABLE_SERVICE_TYPES.has(candidate)
    );
    if (!serviceType) {
      throw new Error(
        `No supported service type for category candidates: ${[...candidates, ...GENERIC_SERVICE_TYPES].join(", ")}`
      );
    }
    return serviceType;
  };

  const upsertCategory = async (
    definition: CategoryDefinition,
    parentId: number | null,
    sortOrder: number
  ) => {
    const serviceType = resolveServiceType(definition.serviceCandidates);
    const imageUrl = categoryImages[definition.slug] ?? "/images/listing-freelance.jpg";
    const [category] = await db
      .insert(categories)
      .values({
        parentId,
        slug: definition.slug,
        name: definition.name,
        description: definition.description,
        serviceType,
        imageUrl,
        bannerImage: parentId === null ? imageUrl : null,
        isActive: true,
        isFeatured: Boolean(definition.featured),
        requiresSellerKyc: true,
        requiresProvider: false,
        isAdminFulfilled: false,
        sortOrder,
        metaTitle: definition.name,
        metaDescription: definition.description,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: categories.slug,
        set: {
          parentId,
          name: definition.name,
          description: definition.description,
          serviceType,
          imageUrl,
          bannerImage: parentId === null ? imageUrl : null,
          isActive: true,
          isFeatured: Boolean(definition.featured),
          sortOrder,
          metaTitle: definition.name,
          metaDescription: definition.description,
          updatedAt: new Date(),
        },
      })
      .returning({ id: categories.id });
    categoryIdBySlug.set(definition.slug, category.id);
    categoryNameBySlug.set(definition.slug, definition.name);

    for (const [index, attribute] of (CATEGORY_ATTRIBUTE_SEEDS[definition.attributes ?? ""] ?? []).entries()) {
      const [insertedAttribute] = await db
        .insert(categoryAttributes)
        .values({
          categoryId: category.id,
          key: attribute.key,
          label: attribute.label,
          inputType: attribute.inputType,
          options: attribute.options ?? null,
          isRequired: Boolean(attribute.isRequired),
          isFilterable: Boolean(attribute.isFilterable),
          isVisibleToBuyer: true,
          sortOrder: (index + 1) * 10,
          updatedAt: new Date(),
        })
        .onConflictDoNothing({
          target: [categoryAttributes.categoryId, categoryAttributes.key],
        })
        .returning({ id: categoryAttributes.id });
      const [existingAttribute] = insertedAttribute
        ? []
        : await db
            .select({ id: categoryAttributes.id })
            .from(categoryAttributes)
            .where(and(
              eq(categoryAttributes.categoryId, category.id),
              eq(categoryAttributes.key, attribute.key)
            ))
            .limit(1);
      const savedAttribute = insertedAttribute ?? existingAttribute;
      if (savedAttribute) {
        categoryAttributeIdByKey.set(`${definition.slug}:${attribute.key}`, savedAttribute.id);
      }
    }

    return category.id;
  };

  for (const [rootIndex, root] of MARKETPLACE_CATEGORY_TREE.entries()) {
    const parentId = await upsertCategory(root, null, (rootIndex + 1) * 10);
    for (const [childIndex, child] of (root.children ?? []).entries()) {
      await upsertCategory(child, parentId, (childIndex + 1) * 10);
    }
  }

  for (const slug of ["social", "numbers", "esim", "gift-cards", "proxies", "domains", "websites", "freelance", "top-ups"]) {
    await db
      .update(categories)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(categories.slug, slug));
  }

  const seedListings = [
    {
      slug: "telegram-premium-12-months",
      sellerId: vinoId,
      category: "messaging-premium",
      categoryLabel: "Gift cards",
      title: "Telegram Premium — 12 Months",
      summary: "Official 1-year Telegram Premium gift subscription delivered to your @username.",
      description: "Upgrade your Telegram account for a full 12 months with doubled limits, 4 GB uploads, faster downloads, voice-to-text, and exclusive stickers. Delivered safely via official gift link — we never ask for your login code or password.",
      priceCents: 2100,
      compareAtCents: 2900,
      unitLabel: "",
      imageUrl: "/images/hero-giftcards.jpg",
      badge: "Top pick",
      isInstant: true,
      isFeatured: true,
      deliveryEstimate: "Instant · 1–5 min",
      stock: 48,
      salesCount: 614,
      rating: 4.9,
      reviewCount: 128,
      highlights: ["Official gift activation", "No password required", "Works worldwide", "30-day support guarantee"],
    },
    {
      slug: "amazon-us-gift-card-100",
      sellerId: vinoId,
      category: "digital-gift-cards",
      categoryLabel: "Gift cards",
      title: "Amazon Gift Card — $100 (US Region)",
      summary: "Verified US-region Amazon e-code delivered straight to your order chat.",
      description: "Redeemable on Amazon.com for millions of items with no expiration date. Every code is freshly verified and released instantly upon payment, backed by Greenland order protection.",
      priceCents: 9600,
      compareAtCents: 10000,
      unitLabel: "",
      imageUrl: "/images/hero-giftcards.jpg",
      badge: "Verified",
      isInstant: true,
      isFeatured: true,
      deliveryEstimate: "Instant code",
      stock: 19,
      salesCount: 422,
      rating: 4.9,
      reviewCount: 94,
      highlights: ["US Amazon.com region", "Never expires", "Instant order-chat code", "Escrow protected"],
    },
    {
      slug: "steam-wallet-global-20",
      sellerId: vinoId,
      category: "game-credit-wallets",
      categoryLabel: "Gift cards",
      title: "Steam Wallet Code — $20 Global",
      summary: "Instant digital Steam key compatible with global accounts.",
      description: "Top up your Steam Wallet immediately and purchase games, DLCs, or in-game items. Automatically converts to your Steam account's local currency upon redemption.",
      platform: "Steam",
      priceCents: 1920,
      compareAtCents: 2200,
      unitLabel: "",
      imageUrl: "/images/hero-giftcards.jpg",
      badge: null,
      isInstant: true,
      isFeatured: false,
      deliveryEstimate: "Instant code",
      stock: 34,
      salesCount: 318,
      rating: 4.8,
      reviewCount: 62,
      highlights: ["Global activation", "Auto currency conversion", "Instant code release"],
    },
    {
      slug: "instagram-followers-refill-30d",
      sellerId: kelechiId,
      category: "social-marketing-services",
      categoryLabel: "Social marketing",
      title: "Instagram Followers — High Retention",
      summary: "0–30 min start with 30-day automatic refill. Public profile URL only.",
      description: "Boost your Instagram profile credibility with steady, compliant audience delivery. Transparent start window, natural pacing, and a 30-day refill policy included.",
      platform: "Instagram",
      priceCents: 290,
      compareAtCents: 450,
      unitLabel: "/ 1K",
      imageUrl: "/images/hero-social.jpg",
      badge: "Popular",
      isInstant: true,
      isFeatured: true,
      deliveryEstimate: "0–30 min start",
      stock: null,
      salesCount: 980,
      rating: 4.8,
      reviewCount: 215,
      highlights: ["30-day refill guarantee", "No password ever asked", "Gradual natural delivery", "Public accounts only"],
    },
    {
      slug: "tiktok-video-views-fast",
      sellerId: kelechiId,
      category: "social-marketing-services",
      categoryLabel: "Social marketing",
      title: "TikTok Video Views — Rapid Boost",
      summary: "Kickstart organic discovery with fast, trackable video views.",
      description: "Ideal for product launches, creator campaigns, and new uploads. Starts in 0–15 minutes with clear completion tracking right inside your Greenland order room.",
      platform: "TikTok",
      priceCents: 28,
      compareAtCents: null,
      unitLabel: "/ 1K",
      imageUrl: "/images/hero-social.jpg",
      badge: "Best value",
      isInstant: true,
      isFeatured: false,
      deliveryEstimate: "0–15 min start",
      stock: null,
      salesCount: 1540,
      rating: 4.9,
      reviewCount: 184,
      highlights: ["Starts within 15 minutes", "Works on any public video", "No login required"],
    },
    {
      slug: "uk-virtual-number-telegram",
      sellerId: amaraId,
      category: "virtual-numbers",
      categoryLabel: "Temporary numbers",
      title: "United Kingdom (+44) Verification Number",
      summary: "Private short-term UK number for Telegram, WhatsApp or Google OTP.",
      description: "Receive SMS verification codes cleanly without exposing your personal phone number. 91% average delivery success rate with automatic escrow refund if no SMS arrives.",
      platform: "Telegram",
      priceCents: 18,
      compareAtCents: null,
      unitLabel: "/ SMS",
      imageUrl: "/images/hero-numbers.jpg",
      badge: "91% success",
      isInstant: true,
      isFeatured: false,
      deliveryEstimate: "Code in 1–3 min",
      stock: 102,
      salesCount: 874,
      rating: 4.8,
      reviewCount: 141,
      highlights: ["Dedicated single-use line", "20-minute rental window", "Refund if no SMS arrives", "Lawful use only"],
    },
    {
      slug: "germany-virtual-number-google",
      sellerId: amaraId,
      category: "virtual-numbers",
      categoryLabel: "Temporary numbers",
      title: "Germany (+49) Private OTP Number",
      summary: "High-trust EU mobile number for instant verification codes.",
      description: "Fresh German mobile range with 93% OTP delivery rate across major platforms. Code is delivered directly inside your Greenland order chat.",
      platform: "Google",
      priceCents: 22,
      compareAtCents: null,
      unitLabel: "/ SMS",
      imageUrl: "/images/hero-numbers.jpg",
      badge: null,
      isInstant: true,
      isFeatured: false,
      deliveryEstimate: "Code in 1–3 min",
      stock: 74,
      salesCount: 512,
      rating: 4.9,
      reviewCount: 88,
      highlights: ["EU mobile carrier pool", "93% success rate", "Instant allocation"],
    },
    {
      slug: "europe-esim-5gb-30d",
      sellerId: amaraId,
      category: "esim-data-plans",
      categoryLabel: "eSIM and data",
      title: "Europe Regional eSIM — 5 GB (30 Days)",
      summary: "High-speed 4G/5G data across 35 European countries via instant QR.",
      description: "Travel seamlessly across the UK, France, Germany, Spain, Italy, Netherlands and 29 more European destinations. Scan your QR code before departure.",
      priceCents: 1200,
      compareAtCents: 1600,
      unitLabel: "",
      imageUrl: "/images/hero-esim.jpg",
      badge: "35 countries",
      isInstant: true,
      isFeatured: true,
      deliveryEstimate: "Instant QR code",
      stock: 60,
      salesCount: 492,
      rating: 4.9,
      reviewCount: 109,
      highlights: ["35 European countries", "Hotspot/tethering enabled", "Activates on first connection", "No physical SIM needed"],
    },
    {
      slug: "global-esim-10gb-30d",
      sellerId: amaraId,
      category: "esim-data-plans",
      categoryLabel: "eSIM and data",
      title: "Global Nomad eSIM — 10 GB (30 Days)",
      summary: "One QR code covering 100+ countries across 5 continents.",
      description: "Built for multi-stop trips and remote founders. Connect automatically to tier-1 local carriers worldwide.",
      priceCents: 2400,
      compareAtCents: 3200,
      unitLabel: "",
      imageUrl: "/images/hero-esim.jpg",
      badge: "100+ countries",
      isInstant: true,
      isFeatured: false,
      deliveryEstimate: "Instant QR code",
      stock: 41,
      salesCount: 286,
      rating: 4.9,
      reviewCount: 73,
      highlights: ["100+ countries covered", "4G LTE & 5G ready", "30-day validity"],
    },
    {
      slug: "residential-rotating-proxy-1gb",
      sellerId: kelechiId,
      category: "proxy-services",
      categoryLabel: "Proxies",
      title: "Rotating Residential Proxy — 1 GB",
      summary: "Ethically sourced residential IPs across 195 countries. HTTP & SOCKS5.",
      description: "Clean rotating residential bandwidth with city and country targeting. Ideal for QA testing, localized SEO research, and price monitoring.",
      priceCents: 450,
      compareAtCents: 600,
      unitLabel: "/ GB",
      imageUrl: "/images/hero-proxies.jpg",
      badge: "195 countries",
      isInstant: true,
      isFeatured: true,
      deliveryEstimate: "Instant credentials",
      stock: null,
      salesCount: 365,
      rating: 4.8,
      reviewCount: 57,
      highlights: ["HTTP & SOCKS5 support", "Sticky or rotating sessions", "Non-expiring 60-day traffic", "Acceptable-use compliant"],
    },
    {
      slug: "static-isp-proxy-us-uk",
      sellerId: kelechiId,
      category: "proxy-services",
      categoryLabel: "Proxies",
      title: "Dedicated Static ISP Proxy — US / UK",
      summary: "Single dedicated ISP IP for 30 days with unlimited bandwidth.",
      description: "Combines datacenter speed with genuine ISP ASN trust. Dedicated strictly to your account for the full 30-day rental period.",
      priceCents: 320,
      compareAtCents: null,
      unitLabel: "/ 30d",
      imageUrl: "/images/hero-proxies.jpg",
      badge: null,
      isInstant: true,
      isFeatured: false,
      deliveryEstimate: "Instant credentials",
      stock: 15,
      salesCount: 204,
      rating: 4.9,
      reviewCount: 39,
      highlights: ["Dedicated single-tenant IP", "Unlimited bandwidth", "US or UK location choice"],
    },
    {
      slug: "com-domain-registration-1yr",
      sellerId: studioId,
      category: "domain-names",
      categoryLabel: "Domains",
      title: ".COM Domain Registration — 1 Year",
      summary: "Includes free WHOIS privacy, DNS management and SSL-ready setup.",
      description: "Register your brand's .com domain directly through Greenland with full DNS control the same day.",
      priceCents: 1199,
      compareAtCents: 1499,
      unitLabel: "/ yr",
      imageUrl: "/images/listing-domains.jpg",
      badge: "Greenland",
      isInstant: false,
      isFeatured: false,
      deliveryEstimate: "Same day",
      stock: null,
      salesCount: 310,
      rating: 5.0,
      reviewCount: 64,
      highlights: ["Free WHOIS privacy", "Custom DNS & nameservers", "No hidden renewal markups"],
    },
    {
      slug: "io-domain-registration-1yr",
      sellerId: studioId,
      category: "domain-names",
      categoryLabel: "Domains",
      title: ".IO Startup Domain — 1 Year",
      summary: "Popular tech & SaaS extension with full DNS management included.",
      description: "Claim a crisp .io domain for your startup, developer tool or digital studio. Includes privacy protection and transfer lock.",
      priceCents: 3900,
      compareAtCents: 4900,
      unitLabel: "/ yr",
      imageUrl: "/images/listing-domains.jpg",
      badge: null,
      isInstant: false,
      isFeatured: false,
      deliveryEstimate: "Same day",
      stock: null,
      salesCount: 118,
      rating: 5.0,
      reviewCount: 24,
      highlights: ["Full DNS control", "Transfer lock security", "Dedicated support"],
    },
    {
      slug: "starter-brand-website-build",
      sellerId: studioId,
      category: "custom-websites",
      categoryLabel: "Websites built for you",
      title: "Starter Brand Website — Custom Build",
      summary: "Responsive 5-page modern website designed & launched by Greenland Studio.",
      description: "Share your brief, brand colors and goals — our in-house designers and engineers craft a fast, mobile-first website delivered in 7 days.",
      priceCents: 19900,
      compareAtCents: 29900,
      unitLabel: "",
      imageUrl: "/images/listing-websites.jpg",
      badge: "Built by Greenland",
      isInstant: false,
      isFeatured: true,
      deliveryEstimate: "7 days",
      stock: 4,
      salesCount: 92,
      rating: 5.0,
      reviewCount: 41,
      highlights: ["Up to 5 bespoke pages", "Mobile & dark-mode ready", "2 revision rounds", "Source code handover"],
    },
    {
      slug: "ecommerce-storefront-launch",
      sellerId: studioId,
      category: "custom-websites",
      categoryLabel: "Websites built for you",
      title: "Online Storefront — Full E-Commerce",
      summary: "Complete digital or physical store with catalog, cart and checkout.",
      description: "Launch a conversion-focused online store tailored to your brand with 14-day post-launch care.",
      priceCents: 49900,
      compareAtCents: 65000,
      unitLabel: "",
      imageUrl: "/images/listing-websites.jpg",
      badge: "Studio Pro",
      isInstant: false,
      isFeatured: false,
      deliveryEstimate: "14 days",
      stock: 3,
      salesCount: 47,
      rating: 5.0,
      reviewCount: 22,
      highlights: ["Catalog + checkout flow", "Admin dashboard training", "Performance optimized"],
    },
    {
      slug: "brand-identity-logo-kit",
      sellerId: studioId,
      category: "freelance-services",
      categoryLabel: "Freelance work",
      title: "Minimalist Logo & Brand Identity Kit",
      summary: "3 crisp logo concepts, color palette, typography guide & vector files.",
      description: "Stand out with a cohesive visual identity engineered for modern fintech, SaaS and digital storefronts.",
      priceCents: 7500,
      compareAtCents: 11000,
      unitLabel: "",
      imageUrl: "/images/listing-freelance.jpg",
      badge: "Featured",
      isInstant: false,
      isFeatured: true,
      deliveryEstimate: "3–5 days",
      stock: null,
      salesCount: 164,
      rating: 4.9,
      reviewCount: 48,
      highlights: ["3 original concepts", "Full vector source files", "Brand style sheet PDF", "Escrow milestone protection"],
    },
    {
      slug: "landing-page-copywriting-audit",
      sellerId: vinoId,
      category: "freelance-services",
      categoryLabel: "Freelance work",
      title: "Conversion Copywriting & UX Audit",
      summary: "Sharpen your headlines, CTAs and value proposition in 48 hours.",
      description: "Receive a line-by-line rewrite of your homepage plus a teardown covering clarity, trust signals, and conversion friction.",
      priceCents: 4500,
      compareAtCents: null,
      unitLabel: "",
      imageUrl: "/images/listing-freelance.jpg",
      badge: null,
      isInstant: false,
      isFeatured: false,
      deliveryEstimate: "48 hours",
      stock: null,
      salesCount: 83,
      rating: 4.9,
      reviewCount: 19,
      highlights: ["Full headline & CTA rewrite", "Actionable UX checklist", "1 follow-up polish round"],
    },
    {
      slug: "global-mobile-airtime-topup-10",
      sellerId: amaraId,
      category: "mobile-top-ups",
      categoryLabel: "Mobile top-ups",
      title: "Global Mobile Airtime & Data — $10",
      summary: "Instant recharge to MTN, Airtel, Glo, Vodafone, AT&T and 140+ carriers.",
      description: "Send prepaid airtime or data credit to family, teammates or your own line anywhere in the world.",
      priceCents: 1000,
      compareAtCents: null,
      unitLabel: "",
      imageUrl: "/images/listing-topups.jpg",
      badge: "140+ carriers",
      isInstant: true,
      isFeatured: true,
      deliveryEstimate: "Instant",
      stock: null,
      salesCount: 1210,
      rating: 4.9,
      reviewCount: 203,
      highlights: ["140+ global carriers", "Instant SMS confirmation", "Zero hidden FX markup"],
    },
    {
      slug: "instagram-creator-account-established",
      sellerId: kelechiId,
      category: "social-media-accounts",
      categoryLabel: "Social media accounts",
      title: "Established Instagram Creator Account",
      summary: "A reviewed creator account with a clear handover checklist and ownership details.",
      description: "An established Instagram creator account with its age, account type and included access details disclosed before purchase. Complete the secure handover through the order room.",
      platform: "Instagram",
      priceCents: 8500,
      compareAtCents: null,
      unitLabel: "",
      imageUrl: "/images/hero-social.jpg",
      badge: "Reviewed",
      isInstant: false,
      isFeatured: true,
      deliveryEstimate: "Handover within 24 hours",
      stock: 1,
      salesCount: 8,
      rating: 4.9,
      reviewCount: 6,
      highlights: ["Account age disclosed", "Creator profile", "Secure order-room handover"],
    },
    {
      slug: "netflix-premium-12-months",
      sellerId: vinoId,
      category: "streaming-entertainment",
      categoryLabel: "Streaming and entertainment",
      title: "Netflix Premium Subscription — 12 Months",
      summary: "A 12-month streaming subscription with the activation method stated up front.",
      description: "Receive a premium streaming subscription with clear term and activation instructions. The seller provides support through the protected order room.",
      priceCents: 7900,
      compareAtCents: 9900,
      unitLabel: "",
      imageUrl: "/images/hero-giftcards.jpg",
      badge: "12 months",
      isInstant: false,
      isFeatured: true,
      deliveryEstimate: "Within 30 minutes",
      stock: 20,
      salesCount: 76,
      rating: 4.8,
      reviewCount: 18,
      highlights: ["12-month term", "Activation steps included", "Order-room support"],
    },
    {
      slug: "steam-game-account-starter",
      sellerId: vinoId,
      category: "game-accounts-items",
      categoryLabel: "Game accounts and items",
      title: "Steam Gaming Account — Starter Library",
      summary: "A game account listing with account details and transfer expectations.",
      description: "Starter gaming account with its included library documented before checkout. The seller coordinates a secure account handover through the order room.",
      priceCents: 3500,
      compareAtCents: null,
      unitLabel: "",
      imageUrl: "/images/hero-giftcards.jpg",
      badge: "Starter library",
      isInstant: false,
      isFeatured: false,
      deliveryEstimate: "Within 2 hours",
      stock: 1,
      salesCount: 11,
      rating: 4.8,
      reviewCount: 4,
      highlights: ["Included library disclosed", "Secure handover", "Seller support"],
    },
    {
      slug: "windows-11-pro-license",
      sellerId: vinoId,
      category: "operating-systems",
      categoryLabel: "Operating systems",
      title: "Windows 11 Pro Licence",
      summary: "A single-device operating system licence with activation instructions.",
      description: "Receive a Windows 11 Pro licence with clear coverage, device count and activation instructions delivered through your order.",
      priceCents: 2499,
      compareAtCents: null,
      unitLabel: "",
      imageUrl: "/images/listing-domains.jpg",
      badge: "1 device",
      isInstant: true,
      isFeatured: false,
      deliveryEstimate: "Instant delivery",
      stock: 50,
      salesCount: 43,
      rating: 4.8,
      reviewCount: 13,
      highlights: ["Single-device licence", "Activation guide included", "Protected order delivery"],
    },
    {
      slug: "react-saas-dashboard-template",
      sellerId: studioId,
      createdByAdminId: studioId,
      category: "website-templates",
      categoryLabel: "Website templates",
      title: "React SaaS Dashboard Template",
      summary: "A responsive React starter template with a single-site licence.",
      description: "A ready-made SaaS dashboard starter with responsive React source files, a setup guide, and a single-site licence delivered through your protected order.",
      priceCents: 4900,
      compareAtCents: 6900,
      unitLabel: "",
      imageUrl: "/images/website-templates/saas-dashboard.svg",
      badge: "Featured",
      isInstant: false,
      isFeatured: true,
      deliveryEstimate: "1 business day",
      stock: null,
      salesCount: 37,
      rating: 4.9,
      reviewCount: 12,
      highlights: ["Responsive React source files", "Setup guide included", "Single-site licence"],
    },
    {
      slug: "portfolio-website-template",
      sellerId: studioId,
      createdByAdminId: studioId,
      category: "website-templates",
      categoryLabel: "Website templates",
      title: "Portfolio Website Template",
      summary: "A polished, mobile-ready portfolio starter for creators and small businesses.",
      description: "A ready-made portfolio website with reusable sections, responsive layouts, and a setup guide. The source files are delivered through the protected order room.",
      priceCents: 3900,
      compareAtCents: 5900,
      unitLabel: "",
      imageUrl: "/images/website-templates/portfolio-template.svg",
      badge: "Creator-ready",
      isInstant: false,
      isFeatured: false,
      deliveryEstimate: "1 business day",
      stock: null,
      salesCount: 0,
      rating: 5.0,
      reviewCount: 0,
      highlights: ["Responsive page layouts", "Reusable content sections", "Single-site licence"],
    },
    {
      slug: "ecommerce-storefront-template",
      sellerId: studioId,
      createdByAdminId: studioId,
      category: "website-templates",
      categoryLabel: "Website templates",
      title: "E-commerce Storefront Template",
      summary: "A ready-made storefront starter with product, cart, and checkout page layouts.",
      description: "Get a structured storefront template with responsive product pages, cart and checkout layouts, and setup notes. Source files are delivered through the protected order room.",
      priceCents: 6900,
      compareAtCents: 8900,
      unitLabel: "",
      imageUrl: "/images/website-templates/storefront-template.svg",
      badge: "Storefront",
      isInstant: false,
      isFeatured: false,
      deliveryEstimate: "1 business day",
      stock: null,
      salesCount: 0,
      rating: 5.0,
      reviewCount: 0,
      highlights: ["Product and cart layouts", "Responsive storefront", "Setup guide included"],
    },
    {
      slug: "startup-playbook-ebook",
      sellerId: studioId,
      category: "digital-products",
      categoryLabel: "Digital products",
      title: "Digital Startup Playbook — E-book",
      summary: "A practical downloadable guide for planning an early-stage digital business.",
      description: "Download a concise digital guide covering customer research, launch planning and first growth experiments. Product format and delivery details are listed clearly.",
      priceCents: 1200,
      compareAtCents: null,
      unitLabel: "",
      imageUrl: "/images/listing-freelance.jpg",
      badge: "Digital guide",
      isInstant: true,
      isFeatured: false,
      deliveryEstimate: "Instant download",
      stock: null,
      salesCount: 29,
      rating: 4.7,
      reviewCount: 9,
      highlights: ["PDF e-book", "Instant access", "Practical launch worksheets"],
    },
    {
      slug: "practical-data-analytics-course",
      sellerId: studioId,
      category: "online-learning",
      categoryLabel: "Online learning",
      title: "Practical Data Analytics — Beginner Course",
      summary: "A self-paced beginner course with project exercises and a completion certificate.",
      description: "Learn spreadsheet and dashboard fundamentals through practical exercises. Course level, estimated learning time and certificate details are available before purchase.",
      priceCents: 5900,
      compareAtCents: 7900,
      unitLabel: "",
      imageUrl: "/images/listing-freelance.jpg",
      badge: "Beginner",
      isInstant: true,
      isFeatured: false,
      deliveryEstimate: "Instant course access",
      stock: null,
      salesCount: 21,
      rating: 4.9,
      reviewCount: 7,
      highlights: ["Self-paced lessons", "Hands-on exercises", "Certificate included"],
    },
  ];

  const listingMap = new Map<string, string>();
  for (const l of seedListings) {
    const categoryId = categoryIdBySlug.get(l.category);
    if (!categoryId) throw new Error(`Missing marketplace category seed for ${l.category}`);
    const createdByAdminId = "createdByAdminId" in l ? l.createdByAdminId : null;
    const listingValues = {
      ...l,
      categoryId,
      categoryLabel: categoryNameBySlug.get(l.category)!,
      imageUrl: l.category === "website-templates" ? l.imageUrl : categoryImages[l.category] ?? l.imageUrl,
      fulfillmentMode: l.isInstant ? "instant_stock" : "manual",
      publishedAt: new Date(),
    };
    const existing = await db.select().from(listings).where(eq(listings.slug, l.slug)).limit(1);
    if (existing.length > 0) {
      listingMap.set(l.slug, existing[0].id);
      await db
        .update(listings)
        .set({
          categoryId,
          category: l.category,
          categoryLabel: listingValues.categoryLabel,
          imageUrl: listingValues.imageUrl,
          platform: listingValues.platform ?? null,
          fulfillmentMode: listingValues.fulfillmentMode,
          publishedAt: listingValues.publishedAt,
          ...(createdByAdminId ? { createdByAdminId } : {}),
          ...(l.category === "website-templates"
            ? {
                title: l.title,
                summary: l.summary,
                description: l.description,
                priceCents: l.priceCents,
                compareAtCents: l.compareAtCents,
                badge: l.badge,
                isInstant: l.isInstant,
                isFeatured: l.isFeatured,
                deliveryEstimate: l.deliveryEstimate,
                highlights: l.highlights,
              }
            : {}),
        })
        .where(eq(listings.id, existing[0].id));
    } else {
      const [inserted] = await db.insert(listings).values(listingValues).returning({ id: listings.id });
      listingMap.set(l.slug, inserted.id);
    }
  }

  const sampleListingAttributes = [
    { listingSlug: "telegram-premium-12-months", categorySlug: "messaging-premium", key: "service_name", value: "Telegram Premium" },
    { listingSlug: "telegram-premium-12-months", categorySlug: "messaging-premium", key: "duration_months", value: "12" },
    { listingSlug: "telegram-premium-12-months", categorySlug: "messaging-premium", key: "activation", value: "invite" },
    { listingSlug: "amazon-us-gift-card-100", categorySlug: "digital-gift-cards", key: "brand", value: "Amazon" },
    { listingSlug: "amazon-us-gift-card-100", categorySlug: "digital-gift-cards", key: "region", value: "US" },
    { listingSlug: "steam-wallet-global-20", categorySlug: "game-credit-wallets", key: "platform_name", value: "Steam" },
    { listingSlug: "steam-wallet-global-20", categorySlug: "game-credit-wallets", key: "credit_value", value: "$20" },
    { listingSlug: "steam-wallet-global-20", categorySlug: "game-credit-wallets", key: "delivery_format", value: "code" },
    { listingSlug: "instagram-followers-refill-30d", categorySlug: "social-marketing-services", key: "platform", value: "Instagram" },
    { listingSlug: "europe-esim-5gb-30d", categorySlug: "esim-data-plans", key: "coverage", value: "Regional" },
    { listingSlug: "instagram-creator-account-established", categorySlug: "social-media-accounts", key: "account_age", value: "4y_plus" },
    { listingSlug: "instagram-creator-account-established", categorySlug: "social-media-accounts", key: "account_type", value: "creator" },
    { listingSlug: "instagram-creator-account-established", categorySlug: "social-media-accounts", key: "followers", value: "12500" },
    { listingSlug: "instagram-creator-account-established", categorySlug: "social-media-accounts", key: "email_included", value: "false" },
    { listingSlug: "netflix-premium-12-months", categorySlug: "streaming-entertainment", key: "service_name", value: "Netflix Premium" },
    { listingSlug: "netflix-premium-12-months", categorySlug: "streaming-entertainment", key: "duration_months", value: "12" },
    { listingSlug: "netflix-premium-12-months", categorySlug: "streaming-entertainment", key: "activation", value: "invite" },
    { listingSlug: "steam-game-account-starter", categorySlug: "game-accounts-items", key: "game", value: "Steam game library" },
    { listingSlug: "windows-11-pro-license", categorySlug: "operating-systems", key: "product_name", value: "Windows 11 Pro" },
    { listingSlug: "windows-11-pro-license", categorySlug: "operating-systems", key: "license_type", value: "retail" },
    { listingSlug: "windows-11-pro-license", categorySlug: "operating-systems", key: "devices", value: "1" },
    { listingSlug: "react-saas-dashboard-template", categorySlug: "website-templates", key: "framework", value: "react" },
    { listingSlug: "react-saas-dashboard-template", categorySlug: "website-templates", key: "license", value: "single" },
    { listingSlug: "react-saas-dashboard-template", categorySlug: "website-templates", key: "responsive", value: "true" },
    { listingSlug: "portfolio-website-template", categorySlug: "website-templates", key: "framework", value: "html" },
    { listingSlug: "portfolio-website-template", categorySlug: "website-templates", key: "pages", value: "5" },
    { listingSlug: "portfolio-website-template", categorySlug: "website-templates", key: "license", value: "single" },
    { listingSlug: "portfolio-website-template", categorySlug: "website-templates", key: "responsive", value: "true" },
    { listingSlug: "ecommerce-storefront-template", categorySlug: "website-templates", key: "framework", value: "react" },
    { listingSlug: "ecommerce-storefront-template", categorySlug: "website-templates", key: "pages", value: "6" },
    { listingSlug: "ecommerce-storefront-template", categorySlug: "website-templates", key: "license", value: "single" },
    { listingSlug: "ecommerce-storefront-template", categorySlug: "website-templates", key: "responsive", value: "true" },
    { listingSlug: "startup-playbook-ebook", categorySlug: "digital-products", key: "format", value: "ebook" },
    { listingSlug: "startup-playbook-ebook", categorySlug: "digital-products", key: "language", value: "English" },
    { listingSlug: "practical-data-analytics-course", categorySlug: "online-learning", key: "level", value: "beginner" },
    { listingSlug: "practical-data-analytics-course", categorySlug: "online-learning", key: "duration_hours", value: "8" },
    { listingSlug: "practical-data-analytics-course", categorySlug: "online-learning", key: "certificate", value: "true" },
  ];
  for (const attribute of sampleListingAttributes) {
    const listingId = listingMap.get(attribute.listingSlug);
    const categoryAttributeId = categoryAttributeIdByKey.get(`${attribute.categorySlug}:${attribute.key}`);
    if (!listingId || !categoryAttributeId) continue;
    await db
      .insert(listingAttributeValues)
      .values({ listingId, categoryAttributeId, value: attribute.value, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: [listingAttributeValues.listingId, listingAttributeValues.categoryAttributeId],
        set: { value: attribute.value, updatedAt: new Date() },
      });
  }
  for (const categoryId of categoryIdBySlug.values()) {
    const [productCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(listings)
      .where(eq(listings.categoryId, categoryId));
    await db
      .update(categories)
      .set({ productsCount: productCount?.count ?? 0, updatedAt: new Date() })
      .where(eq(categories.id, categoryId));
  }

  const tgListingId = listingMap.get("telegram-premium-12-months")!;
  const esimListingId = listingMap.get("europe-esim-5gb-30d")!;
  const igListingId = listingMap.get("instagram-followers-refill-30d")!;

  const existingOrder1 = await db.select().from(orders).where(eq(orders.orderNumber, "GL-10482")).limit(1);
  if (existingOrder1.length === 0) {
    const [o1] = await db
      .insert(orders)
      .values({
        orderNumber: "GL-10482",
        buyerId: demoId,
        sellerId: vinoId,
        listingId: tgListingId,
        listingTitle: "Telegram Premium — 12 Months",
        listingCategory: "Gift cards",
        quantity: 1,
        unitPriceCents: 2100,
        totalCents: 2100,
        feeCents: 168,
        status: "delivered",
        buyerNote: "Activate for @alexmorgan_dev please!",
        deliveryPayload: "Gift link ready: https://t.me/giftcode/GL-DEMO-8842-PREM (sample demo code)",
      })
      .returning({ id: orders.id });

    await db.insert(orderMessages).values([
      { orderId: o1.id, senderId: demoId, senderRole: "system", body: "Order #GL-10482 paid. $21.00 is held safely in Greenland escrow until you confirm delivery." },
      { orderId: o1.id, senderId: demoId, senderRole: "buyer", body: "Hi Vino! Just placed the order for @alexmorgan_dev." },
      { orderId: o1.id, senderId: vinoId, senderRole: "seller", body: "Thanks Alex! Your 12-month Telegram Premium gift link has been delivered above. Please test it and click Confirm when ready." },
    ]);

    await db.insert(walletTransactions).values({
      userId: demoId,
      type: "purchase",
      amountCents: -2100,
      status: "completed",
      reference: "ORD-GL10482",
      description: "Order #GL-10482 · Telegram Premium — 12 Months",
    });
  }

  const existingOrder2 = await db.select().from(orders).where(eq(orders.orderNumber, "GL-10465")).limit(1);
  if (existingOrder2.length === 0) {
    const [o2] = await db
      .insert(orders)
      .values({
        orderNumber: "GL-10465",
        buyerId: demoId,
        sellerId: amaraId,
        listingId: esimListingId,
        listingTitle: "Europe Regional eSIM — 5 GB (30 Days)",
        listingCategory: "eSIM and data",
        quantity: 1,
        unitPriceCents: 1200,
        totalCents: 1200,
        feeCents: 60,
        status: "completed",
        buyerNote: "Flying to Berlin next Tuesday.",
        deliveryPayload: "SM-DP+ Address: rsp.greenland-demo.net · Activation Code: LPA:1$GL-EU5GB-9021",
      })
      .returning({ id: orders.id });

    await db.insert(orderMessages).values([
      { orderId: o2.id, senderId: demoId, senderRole: "system", body: "Order #GL-10465 completed. Escrow funds released to Amara Connect." },
      { orderId: o2.id, senderId: amaraId, senderRole: "seller", body: "Safe travels to Berlin! Your eSIM profile activates automatically on landing." },
    ]);

    await db.insert(reviews).values({
      listingId: esimListingId,
      orderId: o2.id,
      authorId: demoId,
      rating: 5,
      comment: "Scanned the QR code in two minutes and had 5G the second I landed in Berlin. Seamless!",
    });
  }

  const existingReviews = await db.select().from(reviews);
  if (existingReviews.length < 3) {
    await db.insert(reviews).values([
      { listingId: tgListingId, authorId: amaraId, rating: 5, comment: "Delivered in under 2 minutes. Official gift link worked right away, zero hassle." },
      { listingId: igListingId, authorId: vinoId, rating: 5, comment: "Steady delivery and kept the exact count after 3 weeks. Will order again for our store launch." },
    ]);
  }

  const existingFavs = await db.select().from(favorites).where(eq(favorites.userId, demoId));
  if (existingFavs.length === 0) {
    await db.insert(favorites).values([
      { userId: demoId, listingId: tgListingId },
      { userId: demoId, listingId: listingMap.get("starter-brand-website-build")! },
    ]).onConflictDoNothing();
  }

  // P2P offers
  const existingOffers = await db.select().from(p2pOffers);
  if (existingOffers.length === 0) {
    await db.insert(p2pOffers).values([
      { sellerId: kelechiId, merchantName: "Kelechi O.", merchantInitials: "KO", merchantColor: "#16a34a", side: "buy", asset: "USDT", fiatCurrency: "NGN", pricePerUnit: 1512, minAmount: 20000, maxAmount: 400000, availableAmount: 2450, paymentMethod: "Bank transfer", completionRate: 99, tradesCount: 412, isVerified: true, terms: "Instant release once transfer reflects. No crypto keywords in narration." },
      { sellerId: amaraId, merchantName: "Amara T.", merchantInitials: "AT", merchantColor: "#a855f7", side: "buy", asset: "USDT", fiatCurrency: "NGN", pricePerUnit: 1515, minAmount: 10000, maxAmount: 250000, availableAmount: 1820, paymentMethod: "Mobile money", completionRate: 98, tradesCount: 288, isVerified: true, terms: "Online 24/7. Same-name account transfers only." },
      { sellerId: null, merchantName: "Daniel K.", merchantInitials: "DK", merchantColor: "#0ea5e9", side: "buy", asset: "USDT", fiatCurrency: "NGN", pricePerUnit: 1509, minAmount: 50000, maxAmount: 600000, availableAmount: 4900, paymentMethod: "Bank transfer", completionRate: 97, tradesCount: 176, isVerified: true, terms: "Fast desk. Pay within 30 minutes and tap Paid in the trade room." },
      { sellerId: vinoId, merchantName: "Vino FX", merchantInitials: "VF", merchantColor: "#f59e0b", side: "buy", asset: "USDT", fiatCurrency: "USD", pricePerUnit: 1.01, minAmount: 50, maxAmount: 2500, availableAmount: 6200, paymentMethod: "Wise / ACH", completionRate: 99, tradesCount: 530, isVerified: true, terms: "Verified accounts only. Release within 5 minutes of receipt." },
      { sellerId: null, merchantName: "Chidi M.", merchantInitials: "CM", merchantColor: "#14b8a6", side: "sell", asset: "USDT", fiatCurrency: "NGN", pricePerUnit: 1504, minAmount: 15000, maxAmount: 500000, availableAmount: 3100, paymentMethod: "Bank transfer", completionRate: 99, tradesCount: 364, isVerified: true, terms: "I send NGN within 3 minutes from my verified corporate account." },
      { sellerId: null, merchantName: "Sofia R.", merchantInitials: "SR", merchantColor: "#ec4899", side: "sell", asset: "USDT", fiatCurrency: "NGN", pricePerUnit: 1501, minAmount: 10000, maxAmount: 300000, availableAmount: 1950, paymentMethod: "Mobile money", completionRate: 98, tradesCount: 215, isVerified: true, terms: "Quick settlement, friendly chat support." },
      { sellerId: null, merchantName: "Nordic Desk", merchantInitials: "ND", merchantColor: "#6366f1", side: "buy", asset: "BTC", fiatCurrency: "USD", pricePerUnit: 94250, minAmount: 100, maxAmount: 5000, availableAmount: 0.42, paymentMethod: "SEPA / Wise", completionRate: 100, tradesCount: 198, isVerified: true, terms: "Institutional liquidity desk. Escrow-protected only." },
      { sellerId: vinoId, merchantName: "Vino FX", merchantInitials: "VF", merchantColor: "#15803d", side: "sell", asset: "USDT", fiatCurrency: "USD", pricePerUnit: 0.995, minAmount: 50, maxAmount: 3000, availableAmount: 8400, paymentMethod: "Wise / ACH", completionRate: 99, tradesCount: 604, isVerified: true, terms: "Fast USD payout directly to your verified account." },
    ]);
  } else {
    // Link Vino's offer if missing sellerId
    await db.update(p2pOffers).set({ sellerId: vinoId }).where(eq(p2pOffers.merchantName, "Vino FX"));
  }

  for (const brand of giftCardBrandSeeds) {
    await db
      .insert(giftCardBrands)
      .values(brand)
      .onConflictDoUpdate({
        target: giftCardBrands.slug,
        set: {
          name: brand.name,
          category: brand.category,
          imageUrl: brand.imageUrl,
          color: brand.color,
          isActive: true,
          sortOrder: brand.sortOrder,
          updatedAt: new Date(),
        },
      });
  }

  const brandRows = await db.select({ id: giftCardBrands.id, slug: giftCardBrands.slug }).from(giftCardBrands);
  const brandIdBySlug = new Map(brandRows.map((brand) => [brand.slug, brand.id]));
  const requireBrandId = (slug: string) => {
    const id = brandIdBySlug.get(slug);
    if (!id) throw new Error(`Gift-card brand "${slug}" was not seeded.`);
    return id;
  };

  // Gift card offers
  const existingGc = await db.select().from(giftCardOffers);
  if (existingGc.length === 0) {
    await db.insert(giftCardOffers).values([
      { sellerId: vinoId, brandId: requireBrandId("amazon"), brand: "Amazon", category: "Shopping", region: "US", faceValueCents: 2500, priceCents: 2400, stock: 40, color: "#f59e0b", isInstant: true },
      { sellerId: vinoId, brandId: requireBrandId("amazon"), brand: "Amazon", category: "Shopping", region: "US", faceValueCents: 10000, priceCents: 9600, stock: 19, color: "#f59e0b", isInstant: true },
      { sellerId: vinoId, brandId: requireBrandId("apple"), brand: "Apple", category: "Software", region: "US", faceValueCents: 5000, priceCents: 4850, stock: 25, color: "#334155", isInstant: true },
      { sellerId: vinoId, brandId: requireBrandId("steam"), brand: "Steam", category: "Gaming", region: "Global", faceValueCents: 2000, priceCents: 1920, stock: 34, color: "#1e3a8a", isInstant: true },
      { sellerId: amaraId, brandId: requireBrandId("google-play"), brand: "Google Play", category: "Software", region: "US", faceValueCents: 2500, priceCents: 2420, stock: 30, color: "#16a34a", isInstant: true },
      { sellerId: amaraId, brandId: requireBrandId("playstation"), brand: "PlayStation", category: "Gaming", region: "UK", faceValueCents: 5000, priceCents: 4800, stock: 14, color: "#2563eb", isInstant: true },
      { sellerId: vinoId, brandId: requireBrandId("netflix"), brand: "Netflix", category: "Streaming", region: "US", faceValueCents: 3000, priceCents: 2900, stock: 22, color: "#dc2626", isInstant: true },
      { sellerId: kelechiId, brandId: requireBrandId("spotify"), brand: "Spotify", category: "Streaming", region: "EU", faceValueCents: 3000, priceCents: 2850, stock: 18, color: "#15803d", isInstant: true },
    ]);
  }

  // Notifications
  const existingNotifs = await db.select().from(notifications).where(eq(notifications.userId, demoId));
  if (existingNotifs.length === 0) {
    await db.insert(notifications).values([
      { userId: demoId, category: "order", title: "Order #GL-10482 delivered", body: "Vino Digital delivered your Telegram Premium gift link. Please inspect and confirm.", url: "/dashboard/orders", isRead: false },
      { userId: demoId, category: "wallet", title: "Wallet funded ($1,245.50)", body: "Your sandbox wallet balance is ready for instant checkout across all hubs.", url: "/dashboard/wallet", isRead: false },
      { userId: demoId, category: "security", title: "Identity Level 1 approved", body: "Your personal verification is active. Upgrade to Level 2 for higher withdrawal limits.", url: "/dashboard/settings/identity", isRead: true },
      { userId: demoId, category: "promo", title: "Invite friends and earn", body: "Share your personal referral link and earn when a friend completes their first order.", url: "/dashboard/referrals", isRead: true },
      { userId: vinoId, category: "order", title: "New order #GL-10482", body: "Alex Morgan purchased Telegram Premium — 12 Months ($21.00).", url: "/dashboard/seller/orders", isRead: false },
      { userId: vinoId, category: "wallet", title: "Payout account verified", body: "Your Barclays UK payout destination is verified and ready for withdrawals.", url: "/dashboard/seller/payouts", isRead: true },
    ]);
  }

  // Payout accounts
  const existingPayouts = await db.select().from(payoutAccounts).where(eq(payoutAccounts.userId, demoId));
  if (existingPayouts.length === 0) {
    await db.insert(payoutAccounts).values([
      { userId: demoId, label: "Primary Checking", method: "bank", accountName: "Alex Morgan", accountNumber: "•••• 4821", bankName: "Chase Bank", currency: "USD", isDefault: true },
      { userId: vinoId, label: "Barclays Business", method: "bank", accountName: "Vino Digital Ltd", accountNumber: "•••• 9034", bankName: "Barclays UK", currency: "GBP", isDefault: true },
    ]);
  }

  // Sample service orders
  const existingSvc = await db.select().from(serviceOrders).where(eq(serviceOrders.userId, demoId));
  if (existingSvc.length === 0) {
    await db.insert(serviceOrders).values([
      {
        reference: "BST-2601-4821",
        userId: demoId,
        serviceType: "boost",
        title: "Instagram Followers — High Retention",
        subtitle: "2,000 units · @alexmorgan_dev",
        amountCents: 580,
        status: "processing",
        details: { platform: "instagram", quantity: 2000, delivered: 1340, target: "https://instagram.com/alexmorgan_dev", refill: "30-day refill" },
        deliveryPayload: "In progress · 1,340 / 2,000 delivered",
      },
      {
        reference: "PRX-260101-A9K2M1",
        userId: demoId,
        serviceType: "proxy",
        title: "Rotating Residential · 1 GB",
        subtitle: "195 countries · HTTP/SOCKS5",
        amountCents: 450,
        status: "active",
        details: { type: "residential", region: "United States", protocol: "HTTP/SOCKS5", host: "res.greenland-proxy.net", port: 8230, username: "gl_alex_921", bandwidthMb: 1024, usedMb: 184 },
        deliveryPayload: "res.greenland-proxy.net:8230:gl_alex_921:demo_pass_8842",
      },
      {
        reference: "WEB2601904",
        userId: demoId,
        merchantId: studioId,
        serviceType: "website_project",
        title: "Starter Brand Landing Page",
        subtitle: "nordicflow.io · Greenland Studio",
        amountCents: 19900,
        status: "processing",
        details: { packageSlug: "starter-landing-page", domain: "nordicflow.io", milestone: 2, milestones: ["Brief approved", "UI design", "Development", "QA & Launch"] },
        deliveryPayload: "Figma preview link shared · Milestone 2/4 in progress",
      },
      {
        reference: "DOM-2601-7712",
        userId: demoId,
        serviceType: "domain",
        title: "nordicflow.io",
        subtitle: "1 year · WHOIS privacy enabled",
        amountCents: 3900,
        status: "active",
        details: { domain: "nordicflow.io", years: 1, nameservers: ["ns1.greenland-dns.com", "ns2.greenland-dns.com"], autoRenew: true },
        deliveryPayload: "Active · Managed via Greenland DNS",
      },
      {
        reference: "GC-2601-3319",
        userId: demoId,
        merchantId: vinoId,
        serviceType: "giftcard",
        title: "Amazon $25 Gift Card (US)",
        subtitle: "Sold by Vino Digital",
        amountCents: 2400,
        status: "delivered",
        details: { brand: "Amazon", region: "US", faceValueCents: 2500, revealed: false },
        deliveryPayload: "AMZN-DEMO-7742-XK9P",
      },
      {
        reference: "P2P-2601-5501",
        userId: demoId,
        merchantId: vinoId,
        serviceType: "p2p",
        title: "Buy 100 USDT",
        subtitle: "Vino FX · Wise / ACH",
        amountCents: 10100,
        status: "pending",
        details: { side: "buy", asset: "USDT", cryptoAmount: 100, fiatCurrency: "USD", fiatAmount: 101, rate: 1.01, paymentMethod: "Wise / ACH", merchantName: "Vino FX" },
        deliveryPayload: "",
      },
    ]);
  }

  // Seller stories
  const existingStories = await db.select().from(sellerStories);
  if (existingStories.length === 0) {
    await db.insert(sellerStories).values([
      { sellerId: vinoId, title: "Telegram Premium 28% off", caption: "Fresh batch of 12-month official gift links just restocked — instant delivery in your order chat.", imageUrl: "/images/hero-giftcards.jpg", tone: "#b45309", ctaLabel: "View offer", ctaUrl: "/marketplace/telegram-premium-12-months" },
      { sellerId: amaraId, title: "Europe 5G eSIM restocked", caption: "Heading to Europe? Grab 5 GB across 35 countries for $12 with instant QR activation.", imageUrl: "/images/hero-esim.jpg", tone: "#7e22ce", ctaLabel: "See plan", ctaUrl: "/marketplace/europe-esim-5gb-30d" },
      { sellerId: kelechiId, title: "New UK/US ISP proxies", caption: "Dedicated static ISP IPs with unlimited 30-day bandwidth are live now.", imageUrl: "/images/hero-proxies.jpg", tone: "#0f766e", ctaLabel: "Compare proxies", ctaUrl: "/marketplace/static-isp-proxy-us-uk" },
      { sellerId: studioId, title: "4 website slots open", caption: "Book a custom 5-page brand website designed & shipped in 7 days by Greenland Studio.", imageUrl: "/images/listing-websites.jpg", tone: "#15803d", ctaLabel: "Book build", ctaUrl: "/marketplace/starter-brand-website-build" },
    ]);
  }

  const announcementTitle = "Welcome to your Greenland dashboard";
  const announcementValues = {
    title: announcementTitle,
    body: "Discover trusted digital services from verified sellers, track your orders, and manage everything in one place.",
    type: "promo",
    audience: "all",
    ctaLabel: "Explore marketplace",
    ctaUrl: "/marketplace",
    isDismissible: true,
    isActive: true,
    startsAt: null,
    endsAt: null,
    sortOrder: 0,
    updatedAt: new Date(),
  };
  const existingAnnouncement = await db
    .select({ id: announcements.id })
    .from(announcements)
    .where(eq(announcements.title, announcementTitle))
    .limit(1);
  if (existingAnnouncement.length > 0) {
    await db
      .update(announcements)
      .set(announcementValues)
      .where(eq(announcements.id, existingAnnouncement[0].id));
  } else {
    await db.insert(announcements).values(announcementValues);
  }

  await seedGiftCatalog();

  console.log("Greenland seed completed successfully.");
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
