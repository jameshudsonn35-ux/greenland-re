import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { numberProviders } from "@/db/schema";

export class NumberServiceError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "NumberServiceError";
  }
}

export async function getConfiguredNumberProvider() {
  const selected = (process.env.NUMBERS_PROVIDER ?? "default").trim().toLowerCase();
  const providers = await db
    .select()
    .from(numberProviders)
    .where(eq(numberProviders.isEnabled, true))
    .orderBy(desc(numberProviders.isDefault), asc(numberProviders.priority));
  const provider = selected === "default"
    ? providers.find((item) => item.isDefault)
    : providers.find((item) => item.slug === selected);

  if (!provider) {
    throw new NumberServiceError("No enabled default number provider is configured.", 503);
  }
  if (provider.adapter !== "pvapins-v1") {
    throw new NumberServiceError(
      `${provider.name} is registered but its API adapter has not been installed yet.`,
      503,
    );
  }
  return provider;
}
