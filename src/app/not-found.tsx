import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";

export default function NotFound() {
  return (
    <PublicShell>
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center py-24 text-center">
        <p className="text-brand text-8xl font-extrabold tracking-tighter">404</p>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-muted">
          The page or listing you&apos;re looking for doesn&apos;t exist or has moved.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground transition hover:bg-primary-hover"
        >
          <ArrowLeft className="size-4" /> Back to Greenland
        </Link>
      </div>
    </PublicShell>
  );
}
