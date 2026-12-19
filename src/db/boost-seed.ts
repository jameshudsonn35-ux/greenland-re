import { db } from "./index";
import { boostProviders, socialPlatforms } from "./schema";

export const boostPlatformSeeds = [
  {
    code: "instagram",
    name: "Instagram",
    color: "#e1306c",
    imagePath: "/images/social/instagram.svg",
    placeholder: "https://www.instagram.com/your-profile-or-post",
    allowedHosts: ["instagram.com"],
    sortOrder: 10,
  },
  {
    code: "tiktok",
    name: "TikTok",
    color: "#111827",
    imagePath: "/images/social/tiktok.svg",
    placeholder: "https://www.tiktok.com/@your-profile/video/...",
    allowedHosts: ["tiktok.com"],
    sortOrder: 20,
  },
  {
    code: "youtube",
    name: "YouTube",
    color: "#ff0033",
    imagePath: "/images/social/youtube.svg",
    placeholder: "https://www.youtube.com/watch?v=...",
    allowedHosts: ["youtube.com", "youtu.be"],
    sortOrder: 30,
  },
  {
    code: "facebook",
    name: "Facebook",
    color: "#0866ff",
    imagePath: "/images/social/facebook.svg",
    placeholder: "https://www.facebook.com/your-profile-or-post",
    allowedHosts: ["facebook.com", "fb.watch", "fb.me"],
    sortOrder: 40,
  },
  {
    code: "x",
    name: "X",
    color: "#111111",
    imagePath: "/images/social/x.svg",
    placeholder: "https://x.com/your-profile-or-post",
    allowedHosts: ["x.com", "twitter.com"],
    sortOrder: 50,
  },
  {
    code: "telegram",
    name: "Telegram",
    color: "#229ed9",
    imagePath: "/images/social/telegram.svg",
    placeholder: "https://t.me/your-channel-or-post",
    allowedHosts: ["t.me", "telegram.me"],
    sortOrder: 60,
  },
  {
    code: "linkedin",
    name: "LinkedIn",
    color: "#0a66c2",
    imagePath: "/images/social/linkedin.svg",
    placeholder: "https://www.linkedin.com/company/your-page",
    allowedHosts: ["linkedin.com", "lnkd.in"],
    sortOrder: 70,
  },
];

export async function seedBoostData() {
  const now = new Date();
  await db
    .insert(socialPlatforms)
    .values(boostPlatformSeeds.map((platform) => ({ ...platform, updatedAt: now })))
    .onConflictDoNothing({ target: socialPlatforms.code });

  await db
    .insert(boostProviders)
    .values({
      slug: "justanotherpanel",
      name: "JustAnotherPanel",
      adapter: "smm_panel_v2",
      isEnabled: true,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: boostProviders.slug,
      set: {
        name: "JustAnotherPanel",
        adapter: "smm_panel_v2",
        updatedAt: now,
      },
    });
}
