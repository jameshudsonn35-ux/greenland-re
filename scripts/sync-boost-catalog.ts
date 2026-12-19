import { pool } from "../src/db";
import { syncBoostCatalog } from "../src/lib/boost/catalog-sync";

syncBoostCatalog()
  .then((result) => {
    console.log("Boost catalogue sync complete:", result);
  })
  .catch((error) => {
    console.error("Boost catalogue sync failed:", error instanceof Error ? error.message : "Unknown error");
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
