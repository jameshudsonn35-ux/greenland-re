import { pool } from "../src/db";
import { processReferralSettlements } from "../src/lib/referrals";

async function main() {
  const result = await processReferralSettlements();
  console.info("Referral settlement completed:", result);
}

main()
  .catch((error: unknown) => {
    console.error("Referral settlement failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
