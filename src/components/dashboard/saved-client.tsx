"use client";

import { useState } from "react";
import { Bookmark } from "lucide-react";
import { ListingCard, type ListingCardData } from "@/components/marketplace/listing-card";
import { EmptyState } from "@/components/dashboard/empty-state";

export function SavedClient({
  initialItems,
  currency,
}: {
  initialItems: ListingCardData[];
  currency: string;
}) {
  const [items, setItems] = useState(initialItems);

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title="No saved listings"
        description="Tap the heart icon on any marketplace listing to bookmark it."
        action={{ href: "/marketplace", label: "Browse marketplace" }}
      />
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((item) => (
        <ListingCard
          key={item.id}
          listing={item}
          currency={currency}
          onUnfavorite={(id) => setItems((prev) => prev.filter((x) => x.id !== id))}
        />
      ))}
    </div>
  );
}
