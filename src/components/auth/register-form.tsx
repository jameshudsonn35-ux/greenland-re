"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Gift, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";

export function RegisterForm() {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState("United States");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          country,
          password,
          referralCode: new URLSearchParams(window.location.search).get("ref"),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }
      toast(
        data.sandboxCreditCents > 0
          ? "Account created! $250 sandbox credit added."
          : "Account created successfully.",
        "success"
      );
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="space-y-2.5">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-primary-ink">Sign up</p>
        <h1 className="text-balance text-3xl font-extrabold leading-tight tracking-tight text-txt sm:text-4xl">
          Create <span className="text-primary">your account.</span>
        </h1>
        <p className="text-sm leading-relaxed text-muted">
          Join Greenland in under a minute. We only ask for what we need.
        </p>
      </div>

      {process.env.NODE_ENV !== "production" && (
        <div className="mt-5 flex items-center gap-2.5 rounded-2xl border border-primary/20 bg-primary-soft px-3.5 py-2.5 text-xs font-semibold text-primary-ink">
          <Gift className="size-4 shrink-0" />
          New accounts receive $250.00 in sandbox wallet credit to test checkout.
        </div>
      )}

      <form onSubmit={submit} className="mt-6 space-y-4">
        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-semibold text-danger-ink">
            {error}
          </div>
        )}

        <div className="grid gap-1.5">
          <label htmlFor="name" className="text-xs font-bold text-txt">
            Full name
          </label>
          <input
            id="name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Morgan"
            className="h-11 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium text-txt transition focus:border-primary focus:outline-none"
          />
        </div>

        <div className="grid gap-1.5">
          <label htmlFor="reg-email" className="text-xs font-bold text-txt">
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-11 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium text-txt transition focus:border-primary focus:outline-none"
          />
        </div>

        <div className="grid gap-1.5">
          <label htmlFor="country" className="text-xs font-bold text-txt">
            Country
          </label>
          <select
            id="country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="h-11 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium text-txt transition focus:border-primary focus:outline-none"
          >
            {["United States", "United Kingdom", "Nigeria", "Germany", "Canada", "Ghana", "France", "Netherlands"].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-1.5">
          <label htmlFor="reg-password" className="text-xs font-bold text-txt">
            Password
          </label>
          <input
            id="reg-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="h-11 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium text-txt transition focus:border-primary focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : <>Create account <ArrowRight className="size-4" /></>}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-bold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
