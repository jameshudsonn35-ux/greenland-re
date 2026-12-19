export interface AppNavItem {
  label: string;
  description: string;
  icon: string;
  href: string;
  badge?: string;
}

export interface AppNavGroup {
  title: string;
  icon: string;
  description: string;
  items: AppNavItem[];
}

export const APP_NAV_GROUPS: Record<"personal" | "business", AppNavGroup[]> = {
  personal: [
    {
      title: "Your space",
      icon: "layout-dashboard",
      description: "Account workspace & activity",
      items: [
        { label: "Overview", description: "A snapshot of your account.", icon: "layout-dashboard", href: "/dashboard" },
        { label: "Marketplace", description: "Discover products from verified sellers.", icon: "store", href: "/marketplace" },
        { label: "P2P crypto", description: "Buy or sell crypto with peer-to-peer offers.", icon: "arrow-left-right", href: "/dashboard/p2p" },
        { label: "Gift cards", description: "Purchase and manage digital gift cards.", icon: "gift", href: "/dashboard/gift-cards" },
      ],
    },
    {
      title: "Services",
      icon: "store",
      description: "Digital products & on-demand",
      items: [
        { label: "Ready-made websites", description: "Buy prebuilt website assets & projects.", icon: "panels-top-left", href: "/dashboard/websites" },
        { label: "Gifting", description: "Send curated gifts to your loved ones.", icon: "gift", href: "/dashboard/gifting" },
        { label: "Social media boosting", description: "Increase engagement across platforms.", icon: "rocket", href: "/dashboard/boost" },
        { label: "Temporary numbers", description: "Virtual numbers for SMS verification.", icon: "smartphone", href: "/dashboard/numbers" },
        { label: "Proxy services", description: "Purchase and manage proxy access.", icon: "shield-check", href: "/dashboard/proxies" },
        { label: "Premium subscriptions", description: "Authorized digital subscriptions.", icon: "sparkles", href: "/dashboard/premium" },
        { label: "Airtime & data", description: "Top up mobile airtime and data worldwide.", icon: "smartphone-charging", href: "/dashboard/top-ups" },
        { label: "Bill payments", description: "Pay utilities and recurring bills.", icon: "receipt-text", href: "/dashboard/bill-payments" },
        { label: "Gaming & entertainment", description: "Gaming credits and vouchers.", icon: "gamepad-2", href: "/dashboard/gaming" },
      ],
    },
    {
      title: "Business tools",
      icon: "briefcase-business",
      description: "Websites, domains & growth",
      items: [
        { label: "Website development", description: "Request a custom website project.", icon: "code-xml", href: "/dashboard/websites/request" },
        { label: "Domains & hosting", description: "Search, register and manage domains.", icon: "globe", href: "/dashboard/domains" },
        { label: "Freelance services", description: "Hire professionals for design & dev.", icon: "users-round", href: "/dashboard/freelance" },
        { label: "Business packages", description: "Bundled branding & website kits.", icon: "package-open", href: "/dashboard/business-packages" },
        { label: "Business tools", description: "FX converter, invoice & utilities.", icon: "wrench", href: "/dashboard/business-tools" },
      ],
    },
    {
      title: "Account",
      icon: "user-round",
      description: "Orders, wallet & preferences",
      items: [
        { label: "My orders", description: "Track deliveries and order progress.", icon: "package-check", href: "/dashboard/orders" },
        { label: "Messages", description: "Chat with sellers and order support.", icon: "messages-square", href: "/dashboard/messages" },
        { label: "Wallet", description: "Balances, deposits and withdrawals.", icon: "wallet", href: "/dashboard/wallet" },
        { label: "Saved", description: "Revisit listings you saved.", icon: "bookmark", href: "/dashboard/saved" },
        { label: "Refer & earn", description: "Invite friends and track rewards.", icon: "users", href: "/dashboard/referrals" },
        { label: "Notifications", description: "Account and activity updates.", icon: "bell", href: "/dashboard/notifications" },
        { label: "Support", description: "Get help with your account or orders.", icon: "circle-help", href: "/dashboard/support" },
        { label: "Settings", description: "Profile, security, KYC & theme.", icon: "settings-2", href: "/dashboard/settings" },
      ],
    },
  ],
  business: [
    {
      title: "Business home",
      icon: "layout-dashboard",
      description: "Your Greenland shop workspace",
      items: [
        { label: "Overview", description: "Your business workspace at a glance.", icon: "layout-dashboard", href: "/dashboard/seller" },
        { label: "Products", description: "Create and manage your offers.", icon: "boxes", href: "/dashboard/seller/products" },
        { label: "P2P sell offers", description: "Post crypto ads and manage trades.", icon: "arrow-left-right", href: "/dashboard/seller/p2p/ads" },
        { label: "Gift-card offers", description: "Manage your gift-card selling offers.", icon: "gift", href: "/dashboard/seller/gift-cards/offers" },
      ],
    },
    {
      title: "Fulfillment",
      icon: "package-check",
      description: "Orders & customer conversations",
      items: [
        { label: "Customer orders", description: "Review and fulfill buyer orders.", icon: "package-check", href: "/dashboard/seller/orders" },
        { label: "P2P order desk", description: "Manage incoming P2P trades.", icon: "arrow-left-right", href: "/dashboard/seller/p2p/orders" },
        { label: "Gift-card orders", description: "Deliver cards and track confirmations.", icon: "gift", href: "/dashboard/seller/gift-cards/orders" },
        { label: "Customer messages", description: "Reply to order conversations.", icon: "messages-square", href: "/dashboard/seller/conversations" },
        { label: "Reviews", description: "Read feedback from your customers.", icon: "star", href: "/dashboard/seller/reviews" },
      ],
    },
    {
      title: "Earnings & growth",
      icon: "chart-no-axes-combined",
      description: "Earnings, plan & performance",
      items: [
        { label: "Business wallet", description: "Available and pending earnings.", icon: "wallet", href: "/dashboard/seller/wallet" },
        { label: "Payouts", description: "Payout methods and requests.", icon: "landmark", href: "/dashboard/seller/payouts" },
        { label: "Seller plan", description: "Plan features and usage limits.", icon: "badge-check", href: "/dashboard/seller/plan" },
        { label: "Analytics", description: "See how your store is performing.", icon: "chart-no-axes-combined", href: "/dashboard/seller/analytics" },
        { label: "Stories & promotions", description: "Share updates and highlight offers.", icon: "megaphone", href: "/dashboard/seller/stories" },
      ],
    },
    {
      title: "Business settings",
      icon: "settings-2",
      description: "Identity & store preferences",
      items: [
        { label: "Store profile", description: "Manage your public seller identity.", icon: "store", href: "/dashboard/seller/profile" },
        { label: "P2P merchant profile", description: "P2P identity and performance.", icon: "user-round", href: "/dashboard/seller/p2p/profile" },
        { label: "Gift-card seller profile", description: "Gift-card selling eligibility.", icon: "gift", href: "/dashboard/seller/gift-cards/profile" },
        { label: "Verification (KYC)", description: "Business identity verification.", icon: "shield-check", href: "/dashboard/seller/verification" },
        { label: "Business settings", description: "Auto-reply and store preferences.", icon: "settings-2", href: "/dashboard/seller/settings" },
      ],
    },
  ],
};

export const NUMBER_COUNTRIES = [
  { code: "GB", name: "United Kingdom", dial: "+44", flag: "🇬🇧", success: 93 },
  { code: "US", name: "United States", dial: "+1", flag: "🇺🇸", success: 91 },
  { code: "DE", name: "Germany", dial: "+49", flag: "🇩🇪", success: 94 },
  { code: "NG", name: "Nigeria", dial: "+234", flag: "🇳🇬", success: 86 },
  { code: "NL", name: "Netherlands", dial: "+31", flag: "🇳🇱", success: 92 },
  { code: "CA", name: "Canada", dial: "+1", flag: "🇨🇦", success: 90 },
  { code: "FR", name: "France", dial: "+33", flag: "🇫🇷", success: 91 },
  { code: "GH", name: "Ghana", dial: "+233", flag: "🇬🇭", success: 85 },
];

export const NUMBER_SERVICES = [
  { id: "telegram", name: "Telegram", priceCents: 18, stock: 102, color: "#0284c7" },
  { id: "whatsapp", name: "WhatsApp", priceCents: 25, stock: 63, color: "#16a34a" },
  { id: "google", name: "Google / Gmail", priceCents: 22, stock: 74, color: "#ea4335" },
  { id: "instagram", name: "Instagram", priceCents: 15, stock: 140, color: "#e1306c" },
  { id: "discord", name: "Discord", priceCents: 12, stock: 95, color: "#5865f2" },
  { id: "openai", name: "OpenAI", priceCents: 30, stock: 41, color: "#0f172a" },
  { id: "tiktok", name: "TikTok", priceCents: 14, stock: 88, color: "#111827" },
  { id: "amazon", name: "Amazon", priceCents: 19, stock: 57, color: "#f59e0b" },
];

export const PROXY_PLANS = [
  { id: "res-1gb", type: "residential", name: "Rotating Residential · 1 GB", region: "195 countries", protocol: "HTTP / SOCKS5", duration: "60 days", priceCents: 450, badge: "Popular" },
  { id: "res-5gb", type: "residential", name: "Rotating Residential · 5 GB", region: "195 countries", protocol: "HTTP / SOCKS5", duration: "60 days", priceCents: 1950, badge: "Save 13%" },
  { id: "res-20gb", type: "residential", name: "Rotating Residential · 20 GB", region: "195 countries", protocol: "HTTP / SOCKS5", duration: "90 days", priceCents: 6800, badge: "Team" },
  { id: "dc-1ip", type: "datacenter", name: "Datacenter Static · 1 IP", region: "US / DE / NL", protocol: "HTTP / SOCKS5", duration: "30 days", priceCents: 180, badge: "Fastest" },
  { id: "dc-5ip", type: "datacenter", name: "Datacenter Static · 5 IPs", region: "US / DE / NL", protocol: "HTTP / SOCKS5", duration: "30 days", priceCents: 790, badge: null },
  { id: "isp-1ip", type: "isp", name: "Static ISP Dedicated · 1 IP", region: "US / UK", protocol: "HTTP / SOCKS5", duration: "30 days", priceCents: 320, badge: "Dedicated" },
  { id: "isp-5ip", type: "isp", name: "Static ISP Dedicated · 5 IPs", region: "US / UK", protocol: "HTTP / SOCKS5", duration: "30 days", priceCents: 1450, badge: null },
];

export const BILL_CATEGORIES = [
  { id: "electricity", name: "Electricity", icon: "zap", providers: ["Ikeja Electric (IKEDC)", "Eko Electric (EKEDC)", "ECG Ghana", "British Gas Prepaid"] },
  { id: "cable", name: "Cable TV", icon: "monitor", providers: ["DStv", "GOtv", "StarTimes", "Showmax"] },
  { id: "internet", name: "Internet", icon: "globe", providers: ["Spectranet", "Smile 4G", "Starlink", "FiberOne"] },
  { id: "water", name: "Water & Utility", icon: "activity", providers: ["Lagos Water", "Ghana Water", "Municipal Utility"] },
];

export const GAMING_VOUCHERS = [
  { id: "gm-steam-20", name: "Steam Wallet $20", platform: "PC / Steam", region: "Global", priceCents: 1920, color: "#1e293b" },
  { id: "gm-psn-50", name: "PlayStation Store $50", platform: "PlayStation", region: "US", priceCents: 4850, color: "#1d4ed8" },
  { id: "gm-xbox-25", name: "Xbox Game Pass / $25", platform: "Xbox", region: "US", priceCents: 2400, color: "#15803d" },
  { id: "gm-roblox-20", name: "Roblox 1,600 Robux", platform: "Roblox", region: "Global", priceCents: 1990, color: "#dc2626" },
  { id: "gm-pubg-660", name: "PUBG Mobile 660 UC", platform: "Mobile", region: "Global", priceCents: 990, color: "#b45309" },
  { id: "gm-nintendo-35", name: "Nintendo eShop $35", platform: "Switch", region: "US", priceCents: 3400, color: "#e11d48" },
];

export const BUSINESS_PACKAGES = [
  { id: "pkg-launch", name: "Founder Launch Kit", priceCents: 24900, badge: "Most popular", items: [".COM domain (1 yr)", "Logo & brand identity kit", "5-page starter website", "Business email setup"] },
  { id: "pkg-creator", name: "Creator Growth Bundle", priceCents: 8900, badge: "Save 25%", items: ["Link-in-bio microsite", "Social media starter boost", "Canva Pro 12 months", "Brand avatar pack"] },
  { id: "pkg-merchant", name: "Global Merchant Pack", priceCents: 54900, badge: "Complete", items: ["Full e-commerce storefront", ".COM + .STORE domains", "Brand style guide", "3 months Greenland Pro plan"] },
];

export const DEPOSIT_GATEWAYS = [
  { id: "card", name: "Card (Visa / Mastercard)", fee: "1.5%", eta: "Instant", badge: "Popular" },
  { id: "bank", name: "Bank Transfer / Manual Proof", fee: "0%", eta: "5–30 min", badge: "Zero fee" },
  { id: "crypto", name: "Crypto (USDT TRC20 / USDC)", fee: "0.5%", eta: "2–5 min", badge: "Global" },
  { id: "braintree", name: "PayPal / Braintree", fee: "2.9%", eta: "Instant", badge: null },
];
