import Image from "next/image";

export function CountryFlag({
  iso2,
  name,
  flagImage,
  flagEmoji,
  className = "",
}: {
  iso2: string;
  name: string;
  flagImage?: string | null;
  flagEmoji?: string | null;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={`${name} flag`}
      className={`inline-flex h-[18px] w-6 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-line bg-surface text-[12px] leading-none ${className}`}
    >
      {flagImage ? (
        <Image
          src={flagImage}
          alt=""
          aria-hidden="true"
          width={24}
          height={18}
          sizes="24px"
          unoptimized
          className="size-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{flagEmoji || iso2.toUpperCase()}</span>
      )}
    </span>
  );
}
