import Image from "next/image";
import clsx from "clsx";

const sizes = {
  xs: { className: "size-7 text-[10px]", pixels: 28 },
  sm: { className: "size-8 text-[11px]", pixels: 32 },
  md: { className: "size-10 text-xs", pixels: 40 },
  lg: { className: "size-12 text-sm", pixels: 48 },
  xl: { className: "size-20 text-2xl", pixels: 80 },
} as const;

export function Avatar({
  name,
  avatarPicture,
  avatarColor,
  size = "md",
  className,
}: {
  name: string;
  avatarPicture?: string | null;
  avatarColor?: string;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const variant = sizes[size];
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "U";

  return (
    <span
      role={avatarPicture ? undefined : "img"}
      aria-label={avatarPicture ? undefined : name}
      className={clsx(
        "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-extrabold text-white",
        variant.className,
        className,
      )}
      style={{ backgroundColor: avatarColor ?? "#16a34a" }}
    >
      {avatarPicture ? (
        <Image
          src={avatarPicture}
          alt={name}
          width={variant.pixels}
          height={variant.pixels}
          sizes={`${variant.pixels}px`}
          className="size-full object-cover"
        />
      ) : (
        initials
      )}
    </span>
  );
}
