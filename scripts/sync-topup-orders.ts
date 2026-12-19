import { inArray } from "drizzle-orm";
import { db, pool } from "../src/db";
import { topupOrders } from "../src/db/schema";
import { syncTopupOrder } from "../src/lib/topups/order-sync";

async function syncOrders() {
  const rows = await db
    .select({ id: topupOrders.serviceOrderId })
    .from(topupOrders)
    .where(inArray(topupOrders.status, ["submitting", "processing", "needs_review"]))
    .limit(100);

  let checked = 0;
  let errors = 0;
  for (const row of rows) {
    try {
      await syncTopupOrder(row.id);
      checked++;
    } catch (error) {
      errors++;
      console.error("Top-up status sync failed:", error instanceof Error ? error.message : "Unknown error");
    }
  }
  console.log(`Top-up order sync finished: checked=${checked}, errors=${errors}.`);
  if (errors > 0) process.exitCode = 1;
}

syncOrders()
  .catch((error: unknown) => {
    console.error("Top-up order sync failed:", error instanceof Error ? error.message : "Unknown error");
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
