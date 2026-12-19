"use client";

import Link from "next/link";
import { Store } from "lucide-react";
import clsx from "clsx";

interface AppLogoProps {
  size?: "sm" | "md" | "lg";
  href?: string;
  name?: string;
  className?: string;
  showName?: boolean;
}

const PRESETS = {
  sm: { tile: "size-7 rounded-lg", icon: "size-3.5", text: "text-xs" },
  md: { tile: "size-9 rounded-xl", icon: "size-4", text: "text-[15px]" },
  lg: { tile: "size-11 rounded-2xl", icon: "size-5", text: "text-2xl" },
};

export function AppLogo({
  size = "md",
  href,
  name = "Greenland",
  className,
  showName = true,
}: AppLogoProps) {
  const preset = PRESETS[size];
  const content = (
    <>
      <span
        className={clsx(
          preset.tile,
          "grid shrink-0 place-items-center text-white shadow-sm ring-1 ring-white/15"
        )}
        style={{
          background: "linear-gradient(135deg, #16A36A 0%, #0E7A4E 60%, #0B5E3C 100%)",
        }}
      >
        <Store className={preset.icon} strokeWidth={2.2} aria-hidden="true" />
      </span>
      {showName && (
        <span className={clsx("font-extrabold tracking-tight", preset.text)}>
          {name}
        </span>
      )}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={clsx("inline-flex items-center gap-2.5", className)}>
        {content}
      </Link>
    );
  }

  return <div className={clsx("inline-flex items-center gap-2.5", className)}>{content}</div>;
}
