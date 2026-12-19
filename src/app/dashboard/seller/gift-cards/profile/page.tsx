import Link from "next/link";
import { ArrowRight, BadgeCheck, CircleCheck, CircleX, ShieldCheck, Store, WalletCards } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SellerGiftCardProfilePage() {
  const user = (await getCurrentUser())!;
  const hasPaidPlan = user.role === "admin" || user.sellerPlan !== "none";
  const verified = user.businessKycStatus === "approved";

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 px-5 py-7 text-white sm:px-7">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-100"><WalletCards className="size-3.5" /> Gift-card seller profile</span>
          <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">Selling with confidence</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">Review the account requirements and the order handoff used for your gift-card sales.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4 p-5 sm:p-6">
          <Avatar name={user.storeName ?? user.name} avatarPicture={user.avatarPicture} avatarColor={user.avatarColor} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-extrabold text-txt">{user.storeName ?? user.name}</p>
            <p className="mt-1 text-xs text-muted">Seller plan: <span className="font-bold capitalize text-txt">{user.sellerPlan}</span> · Business verification: <span className="font-bold capitalize text-txt">{user.businessKycStatus}</span></p>
          </div>
          <Link href="/dashboard/seller/settings" className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-3 text-xs font-extrabold text-txt transition hover:border-primary/40">Store settings <ArrowRight className="size-3.5" /></Link>
        </div>
      </div>

      <section className="grid gap-3 md:grid-cols-2">
        <div className={`rounded-2xl border p-4 ${hasPaidPlan ? "border-success/20 bg-success-soft/40" : "border-warning/30 bg-warning-soft"}`}>
          <div className="flex items-start gap-3">
            {hasPaidPlan ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-success-ink" /> : <CircleX className="mt-0.5 size-5 shrink-0 text-warning-ink" />}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-txt">{hasPaidPlan ? "Paid seller plan active" : "A paid seller plan is required"}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{hasPaidPlan ? "Your plan currently allows you to publish gift-card offers." : "Offer creation and activation are restricted until you choose a seller plan."}</p>
              {!hasPaidPlan && <Link href="/dashboard/seller/plan" className="mt-3 inline-flex text-xs font-extrabold text-primary underline underline-offset-2">View seller plans</Link>}
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-start gap-3">
            {verified ? <BadgeCheck className="mt-0.5 size-5 shrink-0 text-success-ink" /> : <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-txt">{verified ? "Business identity verified" : "Complete business verification"}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{verified ? "Your seller profile has approved business KYC." : "Keep your seller identity details up to date to support marketplace trust and compliance."}</p>
              <Link href="/dashboard/seller/verification" className="mt-3 inline-flex text-xs font-extrabold text-primary underline underline-offset-2">{verified ? "Review verification" : "Open verification"}</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
        <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><Store className="size-5" /></span><div><h2 className="text-sm font-extrabold text-txt">Your gift-card workflow</h2><p className="mt-0.5 text-xs text-muted">Payment is reserved from the buyer&apos;s wallet and settled after the handoff.</p></div></div>
        <ol className="mt-5 grid gap-3 sm:grid-cols-3">
          {[
            ["1", "List genuine inventory", "Choose a catalog brand and enter the correct region, face value, price and quantity."],
            ["2", "Deliver the actual code", "When an order arrives, submit a valid code from your orders workspace. Never invent or reuse codes."],
            ["3", "Receive released funds", "The buyer reveals and checks the code. Their confirmation releases the held amount to your wallet."],
          ].map(([number, title, description]) => (
            <li key={number} className="rounded-2xl border border-line bg-surface-2/50 p-4">
              <span className="grid size-7 place-items-center rounded-full bg-primary/10 text-xs font-extrabold text-primary">{number}</span>
              <h3 className="mt-3 text-xs font-extrabold text-txt">{title}</h3>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{description}</p>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/dashboard/seller/gift-cards/offers" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover">Manage offers <ArrowRight className="size-3.5" /></Link>
          <Link href="/dashboard/seller/gift-cards/orders" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 text-xs font-extrabold text-txt transition hover:border-primary/40">View orders</Link>
        </div>
      </section>
    </div>
  );
}
