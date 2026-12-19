import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "pvapins.com", pathname: "/uploads/images/**" },
      { protocol: "https", hostname: "**.pvapins.com", pathname: "/uploads/images/**" },
    ],
  },
  async redirects() {
    return [
      { source: "/wallet", destination: "/dashboard/wallet", permanent: false },
      { source: "/referrals", destination: "/dashboard/referrals", permanent: false },
      { source: "/p2p", destination: "/dashboard/p2p", permanent: false },
      { source: "/giftcards", destination: "/dashboard/gift-cards", permanent: false },
      { source: "/domains", destination: "/services/domains", permanent: false },
      { source: "/numbers", destination: "/services/numbers", permanent: false },
      { source: "/esim", destination: "/services/esim", permanent: false },
      { source: "/proxies", destination: "/services/proxies", permanent: false },
      { source: "/websites", destination: "/services/websites", permanent: false },
      { source: "/freelance", destination: "/services/freelance", permanent: false },
      { source: "/topups", destination: "/services/top-ups", permanent: false },
      { source: "/settings", destination: "/dashboard/settings", permanent: false },
      { source: "/settings/profile", destination: "/dashboard/settings", permanent: false },
      { source: "/settings/security", destination: "/dashboard/settings/security", permanent: false },
      { source: "/settings/appearance", destination: "/dashboard/settings/appearance", permanent: false },
      { source: "/settings/identity", destination: "/dashboard/settings/identity", permanent: false },
      { source: "/app/boost", destination: "/dashboard/boost", permanent: false },
      { source: "/app/numbers", destination: "/dashboard/numbers", permanent: false },
      { source: "/app/proxies", destination: "/dashboard/proxies", permanent: false },
      { source: "/app/top-ups", destination: "/dashboard/top-ups", permanent: false },
      { source: "/app/bill-payments", destination: "/dashboard/bill-payments", permanent: false },
      { source: "/app/premium", destination: "/dashboard/premium", permanent: false },
      { source: "/app/gifting", destination: "/dashboard/gifting", permanent: false },
      { source: "/app/websites", destination: "/dashboard/websites", permanent: false },
      { source: "/app/domains", destination: "/dashboard/domains", permanent: false },
      { source: "/app/gift-cards", destination: "/dashboard/gift-cards", permanent: false },
      { source: "/app/orders", destination: "/dashboard/orders", permanent: false },
      { source: "/app/messages", destination: "/dashboard/messages", permanent: false },
      { source: "/app/notifications", destination: "/dashboard/notifications", permanent: false },
      { source: "/app/saved", destination: "/dashboard/saved", permanent: false },
      { source: "/app/support", destination: "/dashboard/support", permanent: false },
      { source: "/app/business", destination: "/dashboard/seller", permanent: false },
    ];
  },
};

export default nextConfig;
