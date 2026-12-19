export function AuthHeader({
  eyebrow,
  title,
  accent,
  description,
}: {
  eyebrow: string;
  title: string;
  accent?: string;
  description?: string;
}) {
  return (
    <div className="space-y-2.5">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-primary-ink">
        {eyebrow}
      </p>
      <h1 className="text-balance text-3xl font-extrabold leading-tight tracking-tight text-txt sm:text-4xl">
        {title}{" "}
        {accent && <span className="text-primary">{accent}</span>}
      </h1>
      {description && (
        <p className="text-sm leading-relaxed text-muted">{description}</p>
      )}
    </div>
  );
}
