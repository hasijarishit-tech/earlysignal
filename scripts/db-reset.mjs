// Deletes the local embedded database. It is recreated and re-seeded on the next start.
import { rmSync } from "node:fs";

if (process.env.DATABASE_URL) {
  console.error("DATABASE_URL is set. This script only resets the local embedded database.");
  process.exit(1);
}
const dir = process.env.PGLITE_DIR || ".data/pglite";
rmSync(dir, { recursive: true, force: true });
rmSync(`${dir}.lock`, { force: true });
console.log("Local database removed. Stop any running server first, then start it again.");
