export type ServiceCategorySlug =
  | "social"
  | "numbers"
  | "esim"
  | "gift-cards"
  | "proxies"
  | "domains"
  | "websites"
  | "freelance"
  | "top-ups";

export const SITE = {
  name: "Greenland",
  tagline: "One marketplace for every digital service.",
  about:
    "Buy and sell digital products, subscriptions, gift cards, numbers, eSIM data, proxies, domains, and online services from verified sellers — all backed by one protected wallet.",
  copyright: `© ${new Date().getFullYear()} Greenland. All rights reserved.`,
  riskNotice:
    "Digital service availability, delivery windows and payment protection depend on verified providers, local regulations and enabled payment methods.",
};

export const ANNOUNCEMENT = {
  id: "p2p-preview-1",
  message: "Crypto P2P is coming. See the interactive preview.",
  linkLabel: "Take a look",
  linkUrl: "/crypto-p2p",
  dismissible: true,
};

export interface NavMenuItem {
  label: string;
  description: string;
  url: string | null;
  icon: string;
  tone: string;
  soon?: boolean;
}

export const PUBLIC_MENUS = {
  services: {
    label: "Services",
    items: [
      { label: "Social marketing", description: "Grow your profiles", url: "/services/social", icon: "bar-chart-3", tone: "var(--primary)" },
      { label: "Temporary numbers", description: "Receive verification codes", url: "/services/numbers", icon: "smartphone", tone: "var(--info)" },
      { label: "eSIM and data", description: "Stay online abroad", url: "/services/esim", icon: "signal", tone: "var(--chart-3)" },
      { label: "Gift cards", description: "Digital cards, instant codes", url: "/services/gift-cards", icon: "gift", tone: "var(--warning)" },
      { label: "Proxies", description: "Residential, datacenter, ISP", url: "/services/proxies", icon: "server", tone: "var(--success)" },
      { label: "Domains", description: "Search and register", url: "/services/domains", icon: "globe", tone: "var(--primary)" },
      { label: "Websites built for you", description: "Designed by our team", url: "/services/websites", icon: "paintbrush", tone: "var(--chart-3)" },
      { label: "Freelance work", description: "Hire and pay by milestone", url: "/services/freelance", icon: "users", tone: "var(--chart-5)" },
      { label: "Mobile top-ups", description: "Airtime and data, anywhere", url: "/services/top-ups", icon: "zap", tone: "var(--warning)" },
    ] as NavMenuItem[],
    footerIntro: "Not sure where to start?",
    footer: [
      { label: "Browse all services", url: "/services" },
      { label: "Open marketplace", url: "/marketplace" },
      { label: "Compare seller plans", url: "/pricing" },
    ],
    feature: {
      chip: "Preview",
      icon: "arrow-left-right",
      title: "Trade crypto with people you can verify",
      body: "A locked rate, a chat on every trade and a dispute button.",
      ctaLabel: "See the preview",
      url: "/crypto-p2p",
    },
  },
  business: {
    label: "For business",
    items: [
      { label: "Business account", description: "Its own balance, storefront and chat", url: "/business", icon: "store", tone: "var(--primary)" },
      { label: "Seller plans", description: "Starter, Professional, Business", url: "/pricing", icon: "tag", tone: "var(--warning)" },
      { label: "Payouts", description: "Withdraw to your account", url: "/business/payouts", icon: "banknote", tone: "var(--info)" },
      { label: "API and webhooks", description: "Order events sent to your server", url: null, icon: "link", tone: "var(--chart-3)", soon: true },
    ] as NavMenuItem[],
    cta: { text: "Ready to sell?", label: "Open a business account", url: "/business" },
  },
  resources: {
    label: "Resources",
    items: [
      { label: "Help center", description: "Guides and answers", url: "/help", icon: "help-circle", tone: "var(--primary)" },
      { label: "Safety and rules", description: "How we keep trades clean", url: "/safety", icon: "shield-check", tone: "var(--success)" },
      { label: "System status", description: "Monitoring coverage and service updates", url: "/status", icon: "activity", tone: "var(--info)" },
      { label: "Legal and policies", description: "Terms, privacy and refunds", url: "/legal", icon: "file-text", tone: "var(--muted)" },
    ] as NavMenuItem[],
  },
};

export const FOOTER_COLUMNS = [
  {
    label: "Explore",
    items: [
      { label: "Marketplace", url: "/marketplace" },
      { label: "Browse all services", url: "/services" },
      { label: "Crypto P2P", url: "/crypto-p2p" },
      { label: "Pricing", url: "/pricing" },
    ],
  },
  {
    label: "Services",
    items: [
      { label: "Social marketing", url: "/services/social" },
      { label: "Temporary numbers", url: "/services/numbers" },
      { label: "eSIM and data", url: "/services/esim" },
      { label: "Gift cards", url: "/services/gift-cards" },
      { label: "Proxies", url: "/services/proxies" },
      { label: "Domains", url: "/services/domains" },
      { label: "Websites built for you", url: "/services/websites" },
      { label: "Freelance work", url: "/services/freelance" },
      { label: "Mobile top-ups", url: "/services/top-ups" },
    ],
  },
  {
    label: "For business",
    items: [
      { label: "Business account", url: "/business" },
      { label: "Seller plans", url: "/pricing" },
      { label: "Payouts", url: "/business/payouts" },
      { label: "Seller workspace", url: "/dashboard/seller" },
    ],
  },
  {
    label: "Resources",
    items: [
      { label: "Help center", url: "/help" },
      { label: "Safety and rules", url: "/safety" },
      { label: "System status", url: "/status" },
      { label: "Legal and policies", url: "/legal" },
    ],
  },
];

export const HERO_SLIDES = [
  {
    key: "Social marketing",
    badge: "Social marketing",
    title: "Promote your profiles with services you can compare first",
    description:
      "Pick a platform, see the delivery estimate, refill terms and quality notes, then order from verified providers. We never ask for your password.",
    image: "/images/hero-social.jpg",
    from: "#16a34a",
    to: "#065f46",
    cta: { label: "Browse services", url: "/services/social" },
    cta2: { label: "How it works", url: "#how" },
    screen: {
      app: "Social boost",
      head: "Choose a service",
      chips: ["Instagram", "TikTok", "YouTube"],
      rows: [
        { title: "Followers", meta: "0–30 min start · 30-day refill", price: "$2.90 / 1K" },
        { title: "Video views", meta: "0–15 min start", price: "$0.28 / 1K" },
        { title: "Subscribers", meta: "1–12 h start · 30-day refill", price: "$9.50 / 1K" },
      ],
      cta: "Order service",
    },
  },
  {
    key: "Temporary numbers",
    badge: "Temporary numbers",
    title: "Receive verification codes without using your own number",
    description:
      "Choose a country and service, get a number for a short rental period and see the code arrive in your dashboard. For lawful verification only.",
    image: "/images/hero-numbers.jpg",
    from: "#0ea5e9",
    to: "#1e3a8a",
    cta: { label: "Get a number", url: "/services/numbers" },
    cta2: { label: "Usage rules", url: "/safety" },
    screen: {
      app: "Numbers",
      head: "Available now",
      chips: ["Country", "Service"],
      rows: [
        { title: "Telegram · United Kingdom", meta: "91% success · 102 in stock", price: "$0.18" },
        { title: "WhatsApp · Nigeria", meta: "84% success · 63 in stock", price: "$0.15" },
        { title: "Google · Germany", meta: "93% success · 74 in stock", price: "$0.22" },
      ],
      cta: "Get number",
    },
  },
  {
    key: "eSIM and data",
    badge: "eSIM and mobile data",
    title: "Stay connected in every country you travel to",
    description:
      "Buy eSIM data plans and mobile top-ups with clear coverage, validity and price. Pay in your currency and activate in minutes.",
    image: "/images/hero-esim.jpg",
    from: "#a855f7",
    to: "#581c87",
    cta: { label: "See data plans", url: "/services/esim" },
    cta2: { label: "Marketplace", url: "/marketplace?category=esim" },
    screen: {
      app: "eSIM",
      head: "Popular plans",
      chips: ["Regional", "Global"],
      rows: [
        { title: "Europe · 5 GB", meta: "30 days · 35 countries", price: "$12.00" },
        { title: "Nigeria · 3 GB", meta: "7 days · local", price: "$6.00" },
        { title: "Global · 10 GB", meta: "30 days · 100+ countries", price: "$24.00" },
      ],
      cta: "Buy plan",
    },
  },
  {
    key: "Gift cards",
    badge: "Gift cards and subscriptions",
    title: "Send gifts and renew subscriptions from one wallet",
    description:
      "Buy digital gift cards and authorized subscriptions from verified sellers. Your payment is protected until you confirm delivery.",
    image: "/images/hero-giftcards.jpg",
    from: "#f59e0b",
    to: "#b45309",
    cta: { label: "Shop gift cards", url: "/services/gift-cards" },
    cta2: { label: "Buyer protection", url: "/safety" },
    screen: {
      app: "Gift cards",
      head: "Top picks",
      chips: ["Gift cards", "Subscriptions"],
      rows: [
        { title: "Amazon gift card", meta: "Instant code · US region", price: "$100.00" },
        { title: "Steam wallet", meta: "Instant code · Global", price: "$19.20" },
        { title: "Telegram Premium", meta: "12 months · your account", price: "$21.00" },
      ],
      cta: "Buy now",
    },
  },
  {
    key: "Proxies",
    badge: "Proxies",
    title: "Choose the proxy type that fits your project",
    description:
      "Compare residential, mobile, datacenter and static ISP proxies by region, rotation and bandwidth. Acceptable-use rules apply to every order.",
    image: "/images/hero-proxies.jpg",
    from: "#14b8a6",
    to: "#0f766e",
    cta: { label: "Compare proxies", url: "/services/proxies" },
    cta2: { label: "Acceptable use", url: "/legal/acceptable-use" },
    screen: {
      app: "Proxies",
      head: "Proxy plans",
      chips: ["Residential", "Datacenter", "ISP"],
      rows: [
        { title: "Residential · rotating", meta: "1 GB · 195 countries", price: "$4.50" },
        { title: "Datacenter · static", meta: "30 days · 1 IP", price: "$1.80" },
        { title: "Static ISP", meta: "30 days · US / UK", price: "$3.20" },
      ],
      cta: "Choose plan",
    },
  },
];

export const HOME_FEATURES = {
  eyebrow: "Greenland, built for trust",
  title: "Every step of an order is covered, from checkout to payout",
  description:
    "Verified sellers, clear order updates and a conversation tied to every order. Shared tools help keep each marketplace service organized.",
  cta: { label: "Explore marketplace", url: "/marketplace" },
  disclaimer:
    "Protection, payouts and service availability depend on eligible providers, local requirements and the payment setup.",
  servicesDuration: 44,
  features: [
    {
      icon: "shield-check",
      tone: "#16a34a",
      title: "Verified sellers",
      text: "Identity checks and listing review help buyers choose trustworthy providers.",
    },
    {
      icon: "lock",
      tone: "#0ea5e9",
      title: "Order protection",
      text: "Track order status, delivery and dispute steps in one clear flow.",
    },
    {
      icon: "wallet",
      tone: "#f59e0b",
      title: "Flexible payments",
      text: "Review available payment methods, currencies and fees before checkout.",
    },
    {
      icon: "message-circle",
      tone: "#a855f7",
      title: "Order-linked chat",
      text: "Keep seller conversations and order updates together.",
    },
    {
      icon: "play",
      tone: "#ec4899",
      title: "Seller stories",
      text: "Discover seller updates, new offers and price changes.",
    },
    {
      icon: "clipboard-check",
      tone: "#14b8a6",
      title: "Clear dispute process",
      text: "Share details and evidence so issues can be reviewed fairly.",
    },
    {
      icon: "users",
      tone: "#8b5cf6",
      title: "Referral rewards",
      text: "Invite friends and qualify for rewards when they complete eligible orders.",
    },
    {
      icon: "life-buoy",
      tone: "#ef4444",
      title: "Human and AI support",
      text: "Find quick answers and a path to human help for sensitive issues.",
    },
  ],
  services: [
    { label: "Social marketing", icon: "share-2", tone: "#1877f2", url: "/services/social" },
    { label: "Temporary numbers", icon: "smartphone", tone: "#0ea5e9", url: "/services/numbers" },
    { label: "eSIM and data", icon: "signal", tone: "#a855f7", url: "/services/esim" },
    { label: "Gift cards", icon: "gift", tone: "#f59e0b", url: "/services/gift-cards" },
    { label: "Proxies", icon: "server", tone: "#14b8a6", url: "/services/proxies" },
    { label: "Domains", icon: "globe", tone: "#16a34a", url: "/services/domains" },
    { label: "Website builds", icon: "monitor", tone: "#ec4899", url: "/services/websites" },
    { label: "Freelance work", icon: "briefcase", tone: "#8b5cf6", url: "/services/freelance" },
    { label: "Subscriptions", icon: "repeat", tone: "#ef4444", url: "/services/gift-cards" },
    { label: "Mobile top-ups", icon: "zap", tone: "#0ea5e9", url: "/services/top-ups" },
  ],
};

export interface BentoService {
  slug: ServiceCategorySlug;
  name: string;
  icon: string;
  tone: string;
  filled?: boolean;
  wide?: boolean;
  price: string;
  description: string;
  longDescription: string;
  note?: string;
  image: string;
  flow: { icon: string; label: string }[];
  speed: string;
  url: string;
  highlights: string[];
}

export const HOME_SERVICES: BentoService[] = [
  {
    slug: "social",
    name: "Social marketing",
    icon: "users",
    tone: "#15803d",
    filled: true,
    wide: true,
    price: "From $0.28 per 1K",
    description: "Grow a profile with services you can compare first.",
    longDescription:
      "Compare compliant social promotion packages across Instagram, TikTok, YouTube, X and Telegram. Check start speed, refill guarantees and verified seller ratings before ordering.",
    note: "Compliant services only. We never ask for passwords.",
    image: "/images/hero-social.jpg",
    flow: [
      { icon: "search", label: "Pick a service" },
      { icon: "wallet", label: "Pay" },
      { icon: "bar-chart-3", label: "See results" },
    ],
    speed: "Starts in minutes",
    url: "/services/social",
    highlights: ["No account passwords requested", "30-day refill options", "Transparent delivery estimates"],
  },
  {
    slug: "numbers",
    name: "Temporary numbers",
    icon: "smartphone",
    tone: "#0ea5e9",
    price: "From $0.09",
    description: "Get a number and receive a verification code.",
    longDescription:
      "Rent private, short-term virtual numbers across 60+ countries to receive OTP verification codes cleanly in your Greenland dashboard without exposing your personal line.",
    note: "Lawful verification only.",
    image: "/images/hero-numbers.jpg",
    flow: [
      { icon: "search", label: "Pick a number" },
      { icon: "wallet", label: "Pay" },
      { icon: "message-circle", label: "Get the code" },
    ],
    speed: "Code in minutes",
    url: "/services/numbers",
    highlights: ["Real-time SMS inbox", "Auto-refund if no code arrives", "60+ country corridors"],
  },
  {
    slug: "esim",
    name: "eSIM and data",
    icon: "signal",
    tone: "#a855f7",
    price: "From $6",
    description: "Mobile data for the country you’re heading to.",
    longDescription:
      "Land connected with instant QR-code eSIM data plans spanning local, regional and global coverage. No physical SIM swaps, no surprise roaming bills.",
    image: "/images/hero-esim.jpg",
    flow: [
      { icon: "search", label: "Pick a plan" },
      { icon: "wallet", label: "Pay" },
      { icon: "signal", label: "Go online" },
    ],
    speed: "Active in minutes",
    url: "/services/esim",
    highlights: ["Instant QR delivery", "100+ global destinations", "4G/5G partner carriers"],
  },
  {
    slug: "gift-cards",
    name: "Gift cards",
    icon: "gift",
    tone: "#b45309",
    filled: true,
    price: "From $19",
    description: "Digital cards and subscriptions, sent as a code.",
    longDescription:
      "Shop verified digital gift cards and authorized premium subscriptions including Amazon, Steam, Apple, PlayStation and Telegram Premium with escrow-protected delivery.",
    image: "/images/hero-giftcards.jpg",
    flow: [
      { icon: "search", label: "Choose a card" },
      { icon: "wallet", label: "Pay" },
      { icon: "gift", label: "Get the code" },
    ],
    speed: "Instant",
    url: "/services/gift-cards",
    highlights: ["Region-verified codes", "Escrow until redeemed", "Instant order-chat delivery"],
  },
  {
    slug: "proxies",
    name: "Proxies",
    icon: "shield-check",
    tone: "#0d9488",
    price: "From $1.80",
    description: "Residential, datacenter and ISP proxies.",
    longDescription:
      "Source clean rotating residential, dedicated datacenter and static ISP proxies with transparent bandwidth, protocol support and geo-targeting.",
    note: "Acceptable-use rules apply.",
    image: "/images/hero-proxies.jpg",
    flow: [
      { icon: "search", label: "Pick a type" },
      { icon: "wallet", label: "Pay" },
      { icon: "key-round", label: "Get a login" },
    ],
    speed: "Instant",
    url: "/services/proxies",
    highlights: ["HTTP/SOCKS5 credentials", "195+ country pool", "Dedicated static ISP options"],
  },
  {
    slug: "domains",
    name: "Domains",
    icon: "globe",
    tone: "#16a34a",
    wide: true,
    price: "From $9",
    description: "Search a name, register it and point it at your site.",
    longDescription:
      "Check domain availability across .com, .io, .app, .co, .store and .ng extensions in seconds, manage DNS records and pair with WHOIS privacy.",
    image: "/images/listing-domains.jpg",
    flow: [
      { icon: "search", label: "Search a name" },
      { icon: "wallet", label: "Pay" },
      { icon: "globe", label: "Go live" },
    ],
    speed: "Same day",
    url: "/services/domains",
    highlights: ["Free WHOIS privacy", "Instant DNS propagation", "Transparent renewal pricing"],
  },
  {
    slug: "websites",
    name: "Websites built for you",
    icon: "pencil",
    tone: "#7e22ce",
    filled: true,
    wide: true,
    price: "From $199",
    description: "Tell us what you need and our team designs and launches it.",
    longDescription:
      "Commission a bespoke landing page, corporate site or full online store built by Greenland Studio. Fixed scope, milestone chat and source handover included.",
    note: "Built by the Greenland team.",
    image: "/images/listing-websites.jpg",
    flow: [
      { icon: "pencil", label: "Share your brief" },
      { icon: "wallet", label: "Pay" },
      { icon: "globe", label: "We launch it" },
    ],
    speed: "7 to 14 days",
    url: "/services/websites",
    highlights: ["Mobile-first responsive design", "SEO & analytics setup", "Full source code handover"],
  },
  {
    slug: "freelance",
    name: "Freelance work",
    icon: "users",
    tone: "#db2777",
    price: "From $15",
    description: "Hire a pro and pay as you approve the work.",
    longDescription:
      "Work with vetted designers, copywriters, developers and growth specialists. Funds stay protected in Greenland escrow until you approve each deliverable.",
    image: "/images/listing-freelance.jpg",
    flow: [
      { icon: "search", label: "Find a pro" },
      { icon: "wallet", label: "Fund it" },
      { icon: "check", label: "Approve" },
    ],
    speed: "Per project",
    url: "/services/freelance",
    highlights: ["Identity-verified talent", "Milestone escrow release", "Built-in revision chat"],
  },
  {
    slug: "top-ups",
    name: "Mobile top-ups",
    icon: "zap",
    tone: "#d97706",
    price: "From $1",
    description: "Send airtime or data to any number, anywhere.",
    longDescription:
      "Recharge prepaid airtime, data bundles and utility credits across major global carriers directly from your Greenland multi-currency wallet.",
    image: "/images/listing-topups.jpg",
    flow: [
      { icon: "smartphone", label: "Enter a number" },
      { icon: "wallet", label: "Pay" },
      { icon: "zap", label: "Credit sent" },
    ],
    speed: "Instant",
    url: "/services/top-ups",
    highlights: ["140+ supported carriers", "Instant SMS receipt", "Pay in USD or local FX"],
  },
];

export const HOME_ACTIONS = {
  title: "Tell us the job. We’ll find the seller.",
  description:
    "Growing a following, receiving a code, staying online abroad or sending a gift. Choose what you’re here to do and see how it works before you spend a cent.",
  interval: 7000,
  actions: [
    {
      scene: "social" as const,
      label: "Social marketing",
      tone: "#0f3d2a",
      title: "Grow your audience",
      meta: "From $0.28 per 1K",
      text: "Compare services by platform, start time and refill terms, then order from a verified provider. We never ask for your password.",
      cta: { label: "Browse social services", url: "/services/social" },
    },
    {
      scene: "numbers" as const,
      label: "Temporary numbers",
      tone: "#0b3b5c",
      title: "Receive a verification code",
      meta: "From $0.09",
      text: "Rent a number for a short window and watch the SMS arrive in your dashboard. For lawful verification only.",
      cta: { label: "Get a number", url: "/services/numbers" },
    },
    {
      scene: "esim" as const,
      label: "eSIM and data",
      tone: "#3b1d5a",
      title: "Stay online when you travel",
      meta: "From $6",
      text: "Pick an eSIM data plan for where you’re headed, pay in your currency and activate it in minutes.",
      cta: { label: "See data plans", url: "/services/esim" },
    },
    {
      scene: "gift" as const,
      label: "Gift cards",
      tone: "#5a3a0a",
      title: "Send a gift that arrives at once",
      meta: "Instant delivery",
      text: "Buy a digital gift card or subscription from a verified seller. The code appears in your order chat.",
      cta: { label: "Shop gift cards", url: "/services/gift-cards" },
    },
    {
      scene: "websites" as const,
      label: "Domains and websites",
      tone: "#12403d",
      title: "Put your brand on the web",
      meta: "Built by our team",
      text: "Search for a domain, then order a website package that the Greenland team designs and delivers for you.",
      cta: { label: "Start a website", url: "/services/websites" },
    },
  ],
};

export const HOW_IT_WORKS = {
  title: "From sign-up to delivery in six steps.",
  subtitle: "Scroll to follow one order from start to finish.",
  disclaimer:
    "Demo copy. Order protection and payouts depend on the approved payment setup and providers.",
  cta: {
    title: "Ready to place your first order?",
    text: "It’s free to sign up — new demo accounts start with $250.00 sandbox credit.",
    primary: { label: "Create an account", url: "/register" },
    secondary: { label: "Browse services", url: "/services" },
  },
  steps: [
    {
      who: "You",
      highlight: false,
      tone: "#0f3d2a",
      art: "signup" as const,
      title: "Create your account",
      text: "Sign up with your email. It takes a minute.",
    },
    {
      who: "You",
      highlight: false,
      tone: "#0b3b5c",
      art: "wallet" as const,
      title: "Add money to your wallet",
      text: "Top up in your own currency with clear FX preview.",
    },
    {
      who: "You",
      highlight: false,
      tone: "#3b1d5a",
      art: "seller" as const,
      title: "Pick a service and a seller",
      text: "Compare prices, ratings and delivery times.",
    },
    {
      who: "Greenland",
      highlight: true,
      tone: "#5a3a0a",
      art: "hold" as const,
      title: "Pay, and we hold it",
      text: "The seller isn’t paid until you confirm delivery.",
    },
    {
      who: "Seller",
      highlight: false,
      tone: "#12403d",
      art: "delivery" as const,
      title: "Your order arrives",
      text: "The code, credentials or file lands in your order chat.",
    },
    {
      who: "You",
      highlight: false,
      tone: "#4a1d3d",
      art: "confirm" as const,
      title: "Confirm and you’re done",
      text: "Happy? Confirm and leave a review. Problem? Open a dispute.",
    },
  ],
};

export const SELLER_PLANS = [
  {
    slug: "starter",
    name: "Starter",
    description: "The essentials for an independent seller getting started.",
    icon: "store",
    color: "#16a34a",
    isPopular: false,
    monthlyCents: 1000,
    yearlyCents: 9600,
    commissionRate: 10,
    features: [
      { label: "Active listings", value: "Up to 10", included: true },
      { label: "Stories per month", value: "5 stories", included: true },
      { label: "Order chat & escrow", value: "Included", included: true },
      { label: "Marketplace reviews", value: "Included", included: true },
      { label: "P2P & gift-card offers", value: "Included", included: true },
      { label: "Featured placement", value: "Not included", included: false },
    ],
  },
  {
    slug: "professional",
    name: "Professional",
    description: "More room to grow your catalogue and promote your offers.",
    icon: "zap",
    color: "#0ea5e9",
    isPopular: true,
    monthlyCents: 2500,
    yearlyCents: 24000,
    commissionRate: 8,
    features: [
      { label: "Active listings", value: "Up to 50", included: true },
      { label: "Stories per month", value: "25 stories", included: true },
      { label: "Order chat & escrow", value: "Included", included: true },
      { label: "Marketplace reviews", value: "Included", included: true },
      { label: "P2P & gift-card offers", value: "Included", included: true },
      { label: "Featured placement", value: "Included", included: true },
    ],
  },
  {
    slug: "business",
    name: "Business",
    description: "Room to manage a larger catalogue and a steady content schedule.",
    icon: "shopping-bag",
    color: "#8b5cf6",
    isPopular: false,
    monthlyCents: 6000,
    yearlyCents: 57600,
    commissionRate: 5,
    features: [
      { label: "Active listings", value: "Unlimited", included: true },
      { label: "Stories per month", value: "Unlimited", included: true },
      { label: "Order chat & escrow", value: "Included", included: true },
      { label: "Marketplace reviews", value: "Included", included: true },
      { label: "P2P & gift-card offers", value: "Included", included: true },
      { label: "Featured placement", value: "Priority", included: true },
    ],
  },
];

export const HELP_FAQS = [
  {
    category: "Orders & Protection",
    question: "How does Greenland order protection work?",
    answer:
      "When you pay for a listing, your funds are placed on hold in escrow. The seller only receives the payout after you inspect the delivery and click Confirm — or after the review window closes with no dispute.",
  },
  {
    category: "Orders & Protection",
    question: "What happens if my code or service does not arrive?",
    answer:
      "Open the order room from your Dashboard and message the seller first. If the issue is not resolved, click Request Refund / Dispute so our team can review the order-linked chat and refund eligible funds to your wallet.",
  },
  {
    category: "Wallet & Payments",
    question: "Which currencies can I view and spend in?",
    answer:
      "USD is the settlement currency on Greenland. You can preview balances and prices in USD, EUR, GBP, NGN, CAD and GHS from your wallet and account settings.",
  },
  {
    category: "Wallet & Payments",
    question: "Is my business balance separate from my personal wallet?",
    answer:
      "Yes. Pending escrow earnings and completed seller payouts are tracked cleanly in your Seller Workspace so you always know what is available to withdraw.",
  },
  {
    category: "Selling on Greenland",
    question: "Do I need a registered company to sell?",
    answer:
      "Any verified account can activate a Starter, Professional or Business seller plan from the Seller Workspace and launch a public storefront in minutes.",
  },
  {
    category: "Selling on Greenland",
    question: "How are seller commissions calculated?",
    answer:
      "Commission is deducted only when an order is completed and released. Starter is 10%, Professional is 8%, and Business is 5% — always shown transparently before you publish.",
  },
  {
    category: "Crypto P2P",
    question: "When will live Crypto P2P trading open?",
    answer:
      "Crypto P2P is currently available as an interactive preview while legal review and custody provider integrations finish. Join the waitlist on the Crypto P2P page to be notified first.",
  },
  {
    category: "Safety & Security",
    question: "Will Greenland ever ask for my social media password?",
    answer:
      "Never. Compliant social marketing services only require your public profile URL or post link. Report any seller asking for passwords or off-platform payment immediately.",
  },
];

export const LEGAL_POLICIES = [
  {
    slug: "terms-of-service",
    title: "Terms of Service",
    footerLabel: "Terms of Service",
    updated: "January 2026",
    summary: "Rules for creating an account, buying and selling digital services, escrow protection and platform conduct.",
    sections: [
      {
        heading: "1. Using Greenland",
        body: "Greenland operates a digital commerce marketplace connecting verified sellers with buyers across digital services, gift cards, eSIM data, temporary numbers, proxies, domains, websites and freelance work. You must be at least 18 years old and provide accurate registration details.",
      },
      {
        heading: "2. Orders and Escrow Hold",
        body: "Every marketplace purchase deducts the order total from your Greenland wallet and holds it until delivery is confirmed. Buyers agree to inspect delivered goods promptly and confirm valid deliveries or raise a dispute with evidence inside the order room.",
      },
      {
        heading: "3. Seller Responsibilities",
        body: "Sellers must deliver exactly what is described within the stated estimate, hold valid rights to sell listed digital goods, and keep all communication and payment on Greenland. Off-platform solicitation is strictly prohibited.",
      },
      {
        heading: "4. Fees and Subscriptions",
        body: "Seller plans renew on the selected billing cycle and list applicable commission percentages transparently. Greenland reserves the right to suspend listings that violate these terms or applicable law.",
      },
    ],
  },
  {
    slug: "privacy-notice",
    title: "Privacy Notice",
    footerLabel: "Privacy Notice",
    updated: "January 2026",
    summary: "How we collect, store, protect and use your account, order and verification information.",
    sections: [
      {
        heading: "1. Information We Collect",
        body: "We collect the details you provide when creating an account (name, email, country, preferred currency), order records, order-linked chat messages, and technical logs required to protect your account against fraud.",
      },
      {
        heading: "2. How We Use Data",
        body: "Data is used strictly to fulfill marketplace orders, maintain wallet ledgers, resolve disputes fairly, verify seller eligibility, and send essential service notifications. We never sell personal data to third-party advertisers.",
      },
      {
        heading: "3. Security & Retention",
        body: "Passwords are stored using salted bcrypt hashes and sessions use SHA-256 hashed tokens inside httpOnly cookies. You may update your profile details or request account deletion from support at any time.",
      },
    ],
  },
  {
    slug: "refund-policy",
    title: "Refund & Dispute Policy",
    footerLabel: "Refund Policy",
    updated: "January 2026",
    summary: "When orders qualify for a refund, how disputes are reviewed and how wallet reversals work.",
    sections: [
      {
        heading: "1. Eligible Refunds",
        body: "Orders that are undelivered past their deadline, materially different from the listing description, or contain invalid unredeemable codes qualify for a full refund back to your Greenland wallet while funds remain in escrow.",
      },
      {
        heading: "2. Raising a Dispute",
        body: "From your order room, select Request Refund / Dispute and describe the issue. Keep all screenshots, timestamps and communication inside the order chat so reviewers have a complete, verifiable record.",
      },
      {
        heading: "3. Completed Orders",
        body: "Once a buyer explicitly confirms delivery, escrow funds are released to the seller's available balance. Always test codes, credentials or deliverables before confirming.",
      },
    ],
  },
  {
    slug: "acceptable-use",
    title: "Acceptable Use Policy",
    footerLabel: "Acceptable Use",
    updated: "January 2026",
    summary: "Permitted and prohibited uses for temporary numbers, proxies, social marketing and digital goods.",
    sections: [
      {
        heading: "1. Lawful Use Only",
        body: "Temporary numbers, proxies, domains and all marketplace services may only be used for lawful purposes. Fraud, phishing, spam, credential stuffing, bypassing sanctions, or impersonating individuals is prohibited.",
      },
      {
        heading: "2. Authorized Digital Goods",
        body: "Sellers may only list legitimately sourced gift cards, subscriptions and software services. Stolen, carded or unauthorized accounts are banned and result in immediate account termination.",
      },
    ],
  },
  {
    slug: "cookie-policy",
    title: "Cookie Policy",
    footerLabel: "Cookies",
    updated: "January 2026",
    summary: "Strictly necessary session cookies and local preferences used to keep Greenland fast and secure.",
    sections: [
      {
        heading: "1. Strictly Necessary Cookies",
        body: "We set an httpOnly session cookie (`gl_session`) solely to keep you signed in securely. Without this cookie, authenticated features like your wallet and orders cannot function.",
      },
      {
        heading: "2. Preferences",
        body: "We store your chosen light/dark theme and dismissed announcement banners in browser localStorage so the interface remembers your layout cleanly without tracking you across other sites.",
      },
    ],
  },
];

export const SYSTEM_SERVICES = [
  { name: "Public Storefront & Catalog", group: "Core", status: "operational", uptime: "99.99%", latency: "42 ms" },
  { name: "Authentication & Sessions", group: "Core", status: "operational", uptime: "99.98%", latency: "58 ms" },
  { name: "Wallet Ledger & Escrow", group: "Payments", status: "operational", uptime: "100.00%", latency: "36 ms" },
  { name: "Order Room & Messaging", group: "Marketplace", status: "operational", uptime: "99.97%", latency: "64 ms" },
  { name: "Gift Card Instant Delivery", group: "Providers", status: "operational", uptime: "99.94%", latency: "110 ms" },
  { name: "Temporary Numbers SMS Relay", group: "Providers", status: "operational", uptime: "99.89%", latency: "145 ms" },
  { name: "eSIM QR Provisioning", group: "Providers", status: "operational", uptime: "99.95%", latency: "98 ms" },
  { name: "Crypto P2P Engine", group: "Preview", status: "preview", uptime: "Sandbox", latency: "—" },
];
