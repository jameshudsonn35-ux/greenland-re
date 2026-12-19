import { db } from "./index";
import { giftCatalogItems, giftCategories } from "./schema";

const categories = [
  { id: "food-drink", slug: "food-drink", name: "Food & Drink", description: "Thoughtful treats for a little celebration.", sortOrder: 10 },
  { id: "flowers", slug: "flowers", name: "Flowers", description: "Fresh, colourful gestures for someone special.", sortOrder: 20 },
  { id: "experience", slug: "experience", name: "Experience", description: "Make a shared memory with a night out.", sortOrder: 30 },
  { id: "wellness", slug: "wellness", name: "Wellness", description: "A little room to pause and recharge.", sortOrder: 40 },
  { id: "culture", slug: "culture", name: "Culture", description: "Stories and ideas for curious minds.", sortOrder: 50 },
];

const gifts = [
  {
    id: "gift-coffee",
    categoryId: "food-drink",
    name: "Artisan Coffee Box",
    description: "A curated specialty coffee gift box, thoughtfully packed for slow mornings and good conversation.",
    imageUrl: "/images/gifts/artisan-coffee.svg",
    fulfillmentMode: "physical",
    priceCents: 2800,
    deliveryMinDays: 2,
    sortOrder: 10,
  },
  {
    id: "gift-flowers",
    categoryId: "flowers",
    name: "Luxury Rose Bouquet",
    description: "A hand-tied rose bouquet arranged by a local florist and sent with your personal greeting.",
    imageUrl: "/images/gifts/rose-bouquet.svg",
    fulfillmentMode: "physical",
    priceCents: 4500,
    deliveryMinDays: 2,
    sortOrder: 20,
  },
  {
    id: "gift-cinema",
    categoryId: "experience",
    name: "Date Night Cinema Pass",
    description: "A thoughtful cinema pass for two, with space to add a note for the occasion.",
    imageUrl: "/images/gifts/cinema-pass.svg",
    fulfillmentMode: "digital",
    priceCents: 3200,
    deliveryMinDays: 1,
    sortOrder: 30,
  },
  {
    id: "gift-spa",
    categoryId: "wellness",
    name: "Wellness & Spa Credit",
    description: "A flexible spa and relaxation gift credit for birthdays, milestones, or just because.",
    imageUrl: "/images/gifts/spa-credit.svg",
    fulfillmentMode: "digital",
    priceCents: 6500,
    deliveryMinDays: 1,
    sortOrder: 40,
  },
  {
    id: "gift-books",
    categoryId: "culture",
    name: "Digital Book Lover Pack",
    description: "A digital reading gift for someone who is always ready for one more chapter.",
    imageUrl: "/images/gifts/book-pack.svg",
    fulfillmentMode: "digital",
    priceCents: 2000,
    deliveryMinDays: 1,
    sortOrder: 50,
  },
  {
    id: "gift-cake",
    categoryId: "food-drink",
    name: "Celebration Cake Voucher",
    description: "A bakery gift voucher to make birthdays, milestones, and small wins even sweeter.",
    imageUrl: "/images/gifts/celebration-cake.svg",
    fulfillmentMode: "digital",
    priceCents: 3800,
    deliveryMinDays: 1,
    sortOrder: 60,
  },
].map((gift) => ({
  ...gift,
  currencyCode: "USD",
  stockQuantity: null,
  deliveryCountries: ["US", "NG", "GB", "CA"],
}));

export async function seedGiftCatalog(): Promise<void> {
  await db.insert(giftCategories).values(categories).onConflictDoNothing();
  await db.insert(giftCatalogItems).values(gifts).onConflictDoNothing();
}
