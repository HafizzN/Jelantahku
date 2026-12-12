/**
 * Membuat akun dummy + data demo di database yang ditunjuk DATABASE_URL (mis. Neon).
 * Aman dijalankan berulang: akun di-upsert berdasarkan email (password disetel ulang).
 *
 *   $env:DATABASE_URL="postgresql://...?sslmode=require"; pnpm --dir backend seed
 */
import "dotenv/config";
import { getDatabaseMode } from "../lib/db";
import { DUMMY_ACCOUNTS } from "../lib/dummy-accounts";
import { seedDummyData } from "../lib/seed";

async function main() {
  console.log(`Database: ${getDatabaseMode()}`);
  await seedDummyData();
  console.log("Akun dummy siap:");
  for (const a of DUMMY_ACCOUNTS) {
    console.log(`  ${a.roleLabel.padEnd(18)} ${a.email.padEnd(26)} ${a.password}`);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed gagal:", err);
  process.exit(1);
});
