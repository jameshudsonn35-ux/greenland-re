import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  query: z.string().trim().min(1).max(80),
});

const TLDS = [
  { tld: ".com", priceCents: 1199, renewCents: 1399, slug: "com-domain-registration-1yr" },
  { tld: ".io", priceCents: 3900, renewCents: 4200, slug: "io-domain-registration-1yr" },
  { tld: ".app", priceCents: 1599, renewCents: 1799, slug: "com-domain-registration-1yr" },
  { tld: ".co", priceCents: 2499, renewCents: 2799, slug: "com-domain-registration-1yr" },
  { tld: ".store", priceCents: 900, renewCents: 2999, slug: "com-domain-registration-1yr" },
  { tld: ".ng", priceCents: 1450, renewCents: 1450, slug: "com-domain-registration-1yr" },
];

const TAKEN_NAMES = new Set(["google", "amazon", "apple", "meta", "greenland", "stripe", "github", "openai"]);

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a domain name to search." }, { status: 400 });
  }

  const raw = parsed.data.query.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "");
  const label = raw.split(".")[0].replace(/[^a-z0-9-]/g, "").slice(0, 63);
  if (!label) {
    return NextResponse.json({ error: "Enter valid letters or numbers." }, { status: 400 });
  }

  const results = TLDS.map((t, idx) => {
    const taken = TAKEN_NAMES.has(label) && idx < 2 ? true : label.length <= 2 && idx === 0;
    return {
      domain: `${label}${t.tld}`,
      tld: t.tld,
      available: !taken,
      priceCents: t.priceCents,
      renewCents: t.renewCents,
      listingSlug: t.slug,
    };
  });

  return NextResponse.json({ label, results });
}
