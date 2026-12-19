import { and, inArray, isNotNull } from "drizzle-orm";
import { db, pool } from "../src/db";
import { boostOrders } from "../src/db/schema";
import { flagStuckBoostSubmissions, syncBoostProviderOrder } from "../src/lib/boost/order-sync";

async function syncOrders() {
  const stuck = await flagStuckBoostSubmissions();
  const rows = await db
    .select({ id: boostOrders.serviceOrderId })
    .from(boostOrders)
    .where(and(
      inArray(boostOrders.status, ["pending", "processing"]),
      isNotNull(boostOrders.providerOrderId),
    ))
    .limit(100);

  let updated = 0;
  let errors = 0;
  for (const row of rows) {
    try {
      await syncBoostProviderOrder(row.id);
      updated++;
    } catch (error) {
      errors++;
      console.error("Boost status sync failed:", error instanceof Error ? error.message : "Unknown error");
    }
  }
  console.log(`Boost order sync finished: checked=${updated}, errors=${errors}, stuck flagged=${stuck}.`);
  if (errors > 0) process.exitCode = 1;
}

syncOrders()
  .catch((error) => {
    console.error("Boost order sync failed:", error instanceof Error ? error.message : "Unknown error");
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
