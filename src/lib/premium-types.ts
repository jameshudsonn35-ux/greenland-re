export type PremiumRecipientFieldType = "username" | "phone" | "email" | "url";

export interface PremiumRecipientField {
  key: string;
  label: string;
  type: PremiumRecipientFieldType;
  required: boolean;
  primary?: boolean;
  placeholder?: string;
  help?: string;
  max?: number;
  hosts?: string[];
}

export interface PremiumActivationGuide {
  intro: string;
  steps: Array<{ title: string; body: string }>;
  checklist: string[];
  afterOrder: string[];
  warnings: string[];
}

export interface PremiumCatalogPlan {
  code: string;
  name: string;
  durationValue: number;
  durationUnit: "month" | "year";
  durationLabel: string;
  currencyCode: string;
  priceCents: number;
  compareAtCents?: number;
  serviceFeeCents?: number;
  recipientFields: PremiumRecipientField[];
  supportedRegions?: string[];
  instructions: string;
  estimatedFulfillmentMinutes: number;
  maxQuantity?: number;
  featured?: boolean;
  sortOrder: number;
}

export interface PremiumCatalogService {
  code: string;
  slug: string;
  name: string;
  shortDescription: string;
  description: string;
  imageUrl: string;
  icon: string;
  color: string;
  recipientTypes: string[];
  eligibilityRules: string[];
  restrictions: string;
  activationGuide: PremiumActivationGuide;
  featured?: boolean;
  sortOrder: number;
  categorySlug: string;
  plans: PremiumCatalogPlan[];
}

export interface PremiumCatalogCategory {
  slug: string;
  name: string;
  description: string;
  icon: string;
  sortOrder: number;
  services: PremiumCatalogService[];
}

export interface PremiumCatalogResponse {
  checkoutAvailable?: boolean;
  categories: Array<{
    id: string;
    slug: string;
    name: string;
    description: string;
    icon: string;
    sortOrder: number;
    services: Array<{
      id: string;
      code: string;
      slug: string;
      name: string;
      shortDescription: string;
      description: string;
      imageUrl: string;
      icon: string;
      color: string;
      recipientTypes: string[];
      eligibilityRules: string[];
      restrictions: string;
      activationGuide: PremiumActivationGuide;
      featured: boolean;
      plans: Array<PremiumCatalogPlan & { id: string }>;
    }>;
  }>;
}

export type PremiumOrderStatus = "queued" | "processing" | "completed" | "cancelled";

export interface PremiumOrderSummary {
  id: string;
  serviceOrderId: string;
  reference: string;
  title: string;
  serviceName: string;
  imageUrl: string;
  color: string;
  planName: string;
  primaryIdentifierMasked: string;
  amountCents: number;
  currencyCode: string;
  orderStatus: string;
  status: PremiumOrderStatus;
  estimatedFulfillmentMinutes: number | null;
  createdAt: string;
  recipient?: Record<string, string>;
}
