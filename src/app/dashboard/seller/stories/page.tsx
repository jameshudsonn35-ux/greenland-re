"use client";

import { useEffect, useState } from "react";
import { Loader2, Megaphone, Plus, Trash2, X } from "lucide-react";
import { PageHero } from "@/components/dashboard/page-hero";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/dashboard/empty-state";

interface Story {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  tone: string;
  ctaLabel: string;
  ctaUrl: string;
}

const IMAGES = [
  "/images/hero-giftcards.jpg",
  "/images/hero-social.jpg",
  "/images/hero-esim.jpg",
  "/images/hero-proxies.jpg",
  "/images/listing-websites.jpg",
];

export default function SellerStoriesPage() {
  const { toast } = useToast();
  const [stories, setStories] = useState<Story[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: "", caption: "", tone: "#16a34a", imageUrl: IMAGES[0], ctaLabel: "View offer", ctaUrl: "/marketplace" });

  useEffect(() => {
    fetch("/api/seller/stories").then((r) => r.json()).then((d) => setStories(d.stories ?? []));
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/seller/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) { toast(data.error || "Failed", "error"); return; }
      setStories((prev) => [data.story, ...prev]);
      setOpen(false);
      setForm({ title: "", caption: "", tone: "#16a34a", imageUrl: IMAGES[0], ctaLabel: "View offer", ctaUrl: "/marketplace" });
      toast("Story published to buyer dashboards!", "success");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    await fetch(`/api/seller/stories?id=${id}`, { method: "DELETE" });
    setStories((prev) => prev.filter((s) => s.id !== id));
    toast("Story removed", "info");
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Promotions"
        icon="megaphone"
        title="Stories & promotions"
        description="Share restocks, flash deals and new launches directly in the Seller Stories strip on buyer dashboards."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-xs font-extrabold text-primary-deep cursor-pointer">
            <Plus className="size-4" /> New story
          </button>
        }
      />

      {stories.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No active stories"
          description="Publish a restock, promotion or launch update to feature it on buyer dashboards."
          action={{ label: "Publish a story", onClick: () => setOpen(true) }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stories.map((s) => (
            <article key={s.id} className="relative overflow-hidden rounded-3xl p-5 text-white shadow-soft" style={{ backgroundColor: s.tone }}>
              <img src={s.imageUrl} alt="" className="absolute inset-0 size-full object-cover opacity-35" />
              <div className="relative flex min-h-48 flex-col justify-between">
                <div className="flex justify-end">
                  <button type="button" onClick={() => remove(s.id)} className="grid size-8 place-items-center rounded-full bg-black/40 text-white hover:bg-danger cursor-pointer"><Trash2 className="size-3.5" /></button>
                </div>
                <div>
                  <h3 className="text-lg font-extrabold">{s.title}</h3>
                  <p className="mt-1 text-xs text-white/85">{s.caption}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs" onClick={() => setOpen(false)}>
          <form onSubmit={create} onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-3 rounded-3xl border border-line bg-surface p-6 shadow-lift">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-txt">Publish story</h3>
              <button type="button" onClick={() => setOpen(false)} className="text-muted cursor-pointer"><X className="size-5" /></button>
            </div>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Headline" className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt" />
            <textarea required rows={3} value={form.caption} onChange={(e) => setForm({ ...form, caption: e.target.value })} placeholder="Short promo caption..." className="w-full rounded-xl border border-line bg-surface-2 p-3 text-sm text-txt" />
            <div className="grid grid-cols-2 gap-2">
              <input value={form.ctaLabel} onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })} placeholder="Button label" className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-xs text-txt" />
              <input value={form.ctaUrl} onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })} placeholder="/marketplace/..." className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-xs text-txt" />
            </div>
            <select value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-xs text-txt">
              {IMAGES.map((img) => <option key={img} value={img}>{img.replace("/images/", "")}</option>)}
            </select>
            <button type="submit" disabled={busy} className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary text-xs font-extrabold text-primary-foreground cursor-pointer">
              {busy ? <Loader2 className="size-4 animate-spin" /> : "Publish story"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
