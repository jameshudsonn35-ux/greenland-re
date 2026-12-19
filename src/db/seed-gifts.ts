import { pool } from "./index";
import { seedGiftCatalog } from "./gift-catalog-seed";

seedGiftCatalog()
  .then(() => {
    console.log("Gift catalogue seeded successfully.");
  })
  .catch((error: unknown) => {
    console.error("Gift catalogue seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
