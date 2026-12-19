import { pool } from "./index";
import { seedBoostData } from "./boost-seed";

seedBoostData()
  .then(() => console.log("Boost providers and platforms seeded."))
  .catch((error) => {
    console.error("Boost seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
