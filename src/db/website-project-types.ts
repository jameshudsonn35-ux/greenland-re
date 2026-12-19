import type { WebsiteProjectTypeField } from "./schema";

export interface WebsiteProjectTypeSeed {
  slug: string;
  name: string;
  description: string;
  fields: WebsiteProjectTypeField[];
  sortOrder: number;
}

export const websiteProjectTypeSeeds: WebsiteProjectTypeSeed[] = [
  {
    slug: "business",
    name: "Business website",
    description: "A polished site for your company, services, and contact enquiries.",
    sortOrder: 1,
    fields: [
      { key: "services", label: "Main services or products", type: "textarea", required: true, placeholder: "List the services or products visitors should find." },
      { key: "teamSize", label: "How large is your team?", type: "select", required: false, options: ["Just me", "2–10", "11–50", "50+"] },
    ],
  },
  {
    slug: "ecommerce",
    name: "E-commerce website",
    description: "An online store with product browsing and checkout.",
    sortOrder: 2,
    fields: [
      { key: "catalogSize", label: "Expected product count", type: "select", required: true, options: ["1–20", "21–100", "101–500", "500+"] },
      { key: "paymentMethods", label: "Payment providers or methods", type: "text", required: false, placeholder: "e.g. Stripe, PayPal, bank transfer" },
      { key: "shippingNeeded", label: "Do you need shipping setup?", type: "checkbox", required: false },
    ],
  },
  {
    slug: "marketplace",
    name: "Marketplace website",
    description: "A platform connecting buyers and sellers or service providers.",
    sortOrder: 3,
    fields: [
      { key: "participantTypes", label: "Who will use the platform?", type: "textarea", required: true, placeholder: "e.g. buyers, independent sellers, service providers" },
      { key: "paymentsNeeded", label: "Will the platform handle payments?", type: "checkbox", required: false },
    ],
  },
  {
    slug: "portfolio",
    name: "Portfolio website",
    description: "Showcase your work, experience, and creative services.",
    sortOrder: 4,
    fields: [
      { key: "portfolioItems", label: "Approximate portfolio items", type: "number", required: false, hint: "An estimate is fine." },
      { key: "enquiryForm", label: "Should visitors be able to request a quote?", type: "checkbox", required: false },
    ],
  },
  {
    slug: "blog",
    name: "Blog or content website",
    description: "Publish articles, guides, and other editorial content.",
    sortOrder: 5,
    fields: [
      { key: "publishingFrequency", label: "Expected publishing frequency", type: "select", required: false, options: ["Daily", "Weekly", "Monthly", "Occasionally"] },
      { key: "authorAccounts", label: "Do you need multiple author accounts?", type: "checkbox", required: false },
    ],
  },
  {
    slug: "news",
    name: "News website",
    description: "An editorial publication with sections, authors, and breaking news.",
    sortOrder: 6,
    fields: [
      { key: "newsSections", label: "Main news sections", type: "textarea", required: true, placeholder: "e.g. local news, business, sport" },
      { key: "languages", label: "Publishing languages", type: "text", required: false, placeholder: "e.g. English, French" },
    ],
  },
  {
    slug: "education",
    name: "Educational platform",
    description: "Courses, learning resources, student accounts, or training.",
    sortOrder: 7,
    fields: [
      { key: "courseFormats", label: "Learning formats", type: "select", required: false, options: ["Video courses", "Live classes", "Downloads", "Mixed formats"] },
      { key: "studentAccounts", label: "Do learners need accounts and progress tracking?", type: "checkbox", required: false },
    ],
  },
  {
    slug: "community",
    name: "Community or forum",
    description: "A place for members to discuss topics and share updates.",
    sortOrder: 8,
    fields: [
      { key: "memberFeatures", label: "Key community features", type: "textarea", required: true, placeholder: "e.g. profiles, groups, discussions, moderation" },
      { key: "privateMembership", label: "Will any areas be members-only?", type: "checkbox", required: false },
    ],
  },
  {
    slug: "saas",
    name: "SaaS website",
    description: "A software product site with plans, accounts, and app workflows.",
    sortOrder: 9,
    fields: [
      { key: "coreWorkflows", label: "Core product workflows", type: "textarea", required: true, placeholder: "Describe what users should be able to do." },
      { key: "userRoles", label: "User roles", type: "text", required: false, placeholder: "e.g. owner, staff, customer" },
      { key: "integrations", label: "Required integrations", type: "text", required: false, placeholder: "e.g. email, analytics, payments" },
    ],
  },
  {
    slug: "landing-page",
    name: "Landing page",
    description: "A focused campaign page designed around one main action.",
    sortOrder: 10,
    fields: [
      { key: "conversionGoal", label: "Primary conversion goal", type: "select", required: true, options: ["Collect leads", "Sell a product", "Book a call", "Promote an event", "Other"] },
      { key: "leadCapture", label: "Should visitors submit their contact details?", type: "checkbox", required: false },
    ],
  },
  {
    slug: "directory",
    name: "Directory website",
    description: "Search and browse businesses, services, places, or professionals.",
    sortOrder: 11,
    fields: [
      { key: "directoryListings", label: "What will be listed?", type: "text", required: true, placeholder: "e.g. local restaurants, consultants" },
      { key: "userSubmissions", label: "Can users submit listings?", type: "checkbox", required: false },
    ],
  },
  {
    slug: "real-estate",
    name: "Real estate website",
    description: "Property listings, search filters, and enquiries or viewing requests.",
    sortOrder: 12,
    fields: [
      { key: "propertyTypes", label: "Property types", type: "text", required: false, placeholder: "e.g. rentals, homes for sale, commercial" },
      { key: "mapSearch", label: "Do you need map-based search?", type: "checkbox", required: false },
    ],
  },
  {
    slug: "booking",
    name: "Booking or reservation website",
    description: "Appointments, reservations, availability, and customer enquiries.",
    sortOrder: 13,
    fields: [
      { key: "bookingType", label: "What should customers book?", type: "text", required: true, placeholder: "e.g. consultations, rooms, tables" },
      { key: "onlinePayments", label: "Should customers pay when booking?", type: "checkbox", required: false },
    ],
  },
  {
    slug: "financial-crypto",
    name: "Financial or crypto website",
    description: "A financial services or digital asset product website.",
    sortOrder: 14,
    fields: [
      { key: "financialFeatures", label: "Main features or information", type: "textarea", required: true, placeholder: "Describe the user experience and information required." },
      { key: "complianceNotes", label: "Jurisdictions or compliance requirements", type: "text", required: false },
    ],
  },
  {
    slug: "digital-products",
    name: "Digital products website",
    description: "Sell downloads, memberships, software, or other digital goods.",
    sortOrder: 15,
    fields: [
      { key: "digitalProductTypes", label: "Products you plan to sell", type: "text", required: true, placeholder: "e.g. ebooks, presets, software licences" },
      { key: "deliveryAutomation", label: "Should delivery be automatic after payment?", type: "checkbox", required: false },
    ],
  },
  {
    slug: "nonprofit",
    name: "Nonprofit or charity website",
    description: "Explain your mission and help supporters get involved.",
    sortOrder: 16,
    fields: [
      { key: "waysToHelp", label: "How can supporters help?", type: "text", required: false, placeholder: "e.g. donate, volunteer, fundraise" },
      { key: "donations", label: "Do you need online donations?", type: "checkbox", required: false },
    ],
  },
  {
    slug: "web-application",
    name: "Custom web application",
    description: "A purpose-built application with tailored user workflows.",
    sortOrder: 17,
    fields: [
      { key: "userRoles", label: "User roles and permissions", type: "textarea", required: true, placeholder: "Describe the types of users and what each can do." },
      { key: "integrations", label: "Required integrations", type: "text", required: false, placeholder: "e.g. payment gateway, email, calendar" },
    ],
  },
  {
    slug: "other",
    name: "Other website or platform",
    description: "For ideas that do not fit another project type.",
    sortOrder: 18,
    fields: [
      { key: "projectRequirements", label: "What are you looking to build?", type: "textarea", required: true, placeholder: "Describe the website or platform you have in mind." },
    ],
  },
];
