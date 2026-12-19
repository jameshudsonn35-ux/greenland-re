"use client";

import { useState } from "react";
import { Copy, RefreshCw } from "lucide-react";
import { PageHero } from "@/components/dashboard/page-hero";
import { FX_RATES, formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

export default function BusinessToolsPage() {
  const { toast } = useToast();
  const [usd, setUsd] = useState("100");
  const [sale, setSale] = useState("50");
  const [feePct, setFeePct] = useState(8);
  const [baseUrl, setBaseUrl] = useState("https://greenland.market/store/yourstore");
  const [source, setSource] = useState("instagram");
  const [campaign, setCampaign] = useState("launch");
  const [password, setPassword] = useState("Gl#9kP2$mXv8!qR4");

  const genPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*";
    setPassword(Array.from({ length: 18 }, () => chars[Math.floor(Math.random() * chars.length)]).join(""));
  };

  const utm = `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}utm_source=${encodeURIComponent(source)}&utm_medium=social&utm_campaign=${encodeURIComponent(campaign)}`;
  const saleCents = Math.round((Number(sale) || 0) * 100);
  const feeCents = Math.round((saleCents * feePct) / 100);

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Everyday utilities"
        icon="wrench"
        title="Business tools"
        description="Free calculators and helpers built into your Greenland workspace to plan pricing, convert FX and track campaigns."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
          <h2 className="text-base font-extrabold text-txt">Multi-currency FX converter</h2>
          <input type="number" value={usd} onChange={(e) => setUsd(e.target.value)} className="mt-3 h-11 w-full rounded-xl border border-line bg-surface-2 px-3.5 text-lg font-extrabold text-txt tabular-nums" placeholder="Amount in USD" />
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {Object.keys(FX_RATES).map((code) => (
              <div key={code} className="rounded-xl bg-surface-2 p-3">
                <p className="text-[10px] font-extrabold text-muted">{code}</p>
                <p className="mt-0.5 text-sm font-extrabold text-txt tabular-nums">
                  {formatMoney(Math.round((Number(usd) || 0) * 100), code)}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
          <h2 className="text-base font-extrabold text-txt">Seller commission calculator</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="grid gap-1">
              <label className="text-xs font-bold text-muted">Listing price (USD)</label>
              <input type="number" value={sale} onChange={(e) => setSale(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3 text-sm font-extrabold text-txt tabular-nums" />
            </div>
            <div className="grid gap-1">
              <label className="text-xs font-bold text-muted">Seller plan</label>
              <select value={feePct} onChange={(e) => setFeePct(Number(e.target.value))} className="h-11 rounded-xl border border-line bg-surface-2 px-3 text-sm font-bold text-txt">
                <option value={10}>Starter (10%)</option>
                <option value={8}>Professional (8%)</option>
                <option value={5}>Business (5%)</option>
              </select>
            </div>
          </div>
          <div className="mt-4 space-y-2 rounded-2xl bg-surface-2 p-4 text-xs">
            <div className="flex justify-between text-muted"><span>Platform fee ({feePct}%)</span><span className="font-bold text-txt">−{formatMoney(feeCents)}</span></div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold text-primary"><span>Your net payout</span><span className="tabular-nums">{formatMoney(saleCents - feeCents)}</span></div>
          </div>
        </section>

        <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
          <h2 className="text-base font-extrabold text-txt">UTM campaign link builder</h2>
          <div className="mt-3 space-y-2.5">
            <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="URL" className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-xs text-txt" />
            <div className="grid grid-cols-2 gap-2">
              <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source" className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-xs text-txt" />
              <input value={campaign} onChange={(e) => setCampaign(e.target.value)} placeholder="Campaign" className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-xs text-txt" />
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-surface-2 p-3">
              <span className="mono flex-1 truncate text-[11px] text-txt">{utm}</span>
              <button type="button" onClick={() => { navigator.clipboard?.writeText(utm); toast("UTM copied!", "success"); }} className="text-primary cursor-pointer"><Copy className="size-4" /></button>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
          <h2 className="text-base font-extrabold text-txt">Strong password generator</h2>
          <p className="mt-1 text-xs text-muted">Generate 18-character random credentials for your accounts.</p>
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-surface-2 p-3.5">
            <span className="mono flex-1 truncate text-sm font-extrabold text-txt">{password}</span>
            <button type="button" onClick={genPassword} className="rounded-lg bg-surface p-2 text-muted hover:text-txt cursor-pointer" aria-label="Regenerate"><RefreshCw className="size-4" /></button>
            <button type="button" onClick={() => { navigator.clipboard?.writeText(password); toast("Password copied!", "success"); }} className="rounded-lg bg-primary p-2 text-white cursor-pointer" aria-label="Copy"><Copy className="size-4" /></button>
          </div>
        </section>
      </div>
    </div>
  );
}
