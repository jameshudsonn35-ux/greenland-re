"use client";

import { useRouter } from "next/navigation";
import { Pause, Play, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";

export function SellerProductActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const { toast } = useToast();

  const toggle = async () => {
    const next = status === "active" ? "paused" : "active";
    const res = await fetch(`/api/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      toast(`Listing ${next}`, "info");
      router.refresh();
    }
  };

  const remove = async () => {
    const res = await fetch(`/api/listings/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Listing deleted", "success");
      router.refresh();
    }
  };

  return (
    <>
      <button type="button" onClick={toggle} title={status === "active" ? "Pause" : "Activate"} className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:text-txt cursor-pointer">
        {status === "active" ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      </button>
      <button type="button" onClick={remove} title="Delete" className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:border-danger hover:text-danger cursor-pointer">
        <Trash2 className="size-3.5" />
      </button>
    </>
  );
}
