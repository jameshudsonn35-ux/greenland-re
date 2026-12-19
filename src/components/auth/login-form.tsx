"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, Sparkles } from "lucide-react";
import { useToast } from "@/components/ui/toast";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const nextUrl = searchParams.get("next") || "/dashboard";

  const submit = async (e?: React.FormEvent, override?: { email: string; password: string }) => {
    e?.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(override ?? { email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      toast("Welcome back to Greenland!", "success");
      router.push(nextUrl);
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
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-primary-ink">Log in</p>
        <h1 className="text-balance text-3xl font-extrabold leading-tight tracking-tight text-txt sm:text-4xl">
          Welcome <span className="text-primary">back.</span>
        </h1>
        <p className="text-sm leading-relaxed text-muted">
          Enter your email and password to access your account.
        </p>
      </div>

      {/* Quick demo login box */}
      <div className="mt-6 rounded-2xl border border-primary/25 bg-primary-soft p-3.5">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-primary-ink">
          <Sparkles className="size-3.5" />
          Try a live demo account
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setEmail("demo@greenland.market");
              setPassword("Greenland123!");
              submit(undefined, { email: "demo@greenland.market", password: "Greenland123!" });
            }}
            className="rounded-xl border border-primary/25 bg-surface px-3 py-2 text-left transition hover:border-primary cursor-pointer"
          >
            <div className="text-xs font-extrabold text-txt">Buyer Demo</div>
            <div className="truncate text-[10px] text-muted">demo@greenland.market</div>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setEmail("vino@greenland.market");
              setPassword("Greenland123!");
              submit(undefined, { email: "vino@greenland.market", password: "Greenland123!" });
            }}
            className="rounded-xl border border-primary/25 bg-surface px-3 py-2 text-left transition hover:border-primary cursor-pointer"
          >
            <div className="text-xs font-extrabold text-txt">Seller Demo</div>
            <div className="truncate text-[10px] text-muted">vino@greenland.market</div>
          </button>
        </div>
      </div>

      <form onSubmit={submit} className="mt-6 space-y-4">
        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-semibold text-danger-ink">
            {error}
          </div>
        )}

        <div className="grid gap-1.5">
          <label htmlFor="email" className="text-xs font-bold text-txt">
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-11 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium text-txt transition focus:border-primary focus:outline-none"
          />
        </div>

        <div className="grid gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="text-xs font-bold text-txt">
              Password
            </label>
            <Link href="/forgot-password" className="text-xs font-bold text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="h-11 w-full rounded-xl border border-line bg-surface pl-3.5 pr-10 text-sm font-medium text-txt transition focus:border-primary focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-txt cursor-pointer"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : <>Sign in <ArrowRight className="size-4" /></>}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="font-bold text-primary hover:underline">
          Create one free
        </Link>
      </p>
    </div>
  );
}
