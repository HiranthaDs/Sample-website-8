import { mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

if (process.env.CONFIRM_REMOTE_BACKUP !== "yellow-girl-read-only") {
  console.error("Backup refused. Set CONFIRM_REMOTE_BACKUP=yellow-girl-read-only.");
  process.exit(1);
}

mkdirSync("backups", { recursive: true });
const stamp = new Date().toISOString().replaceAll(":", "-");
const output = join("backups", `yellow-girl-schema-${stamp}.sql`);
const result = spawnSync(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["supabase", "db", "dump", "--remote", "--file", output],
  { stdio: "inherit", env: process.env },
);

process.exit(result.status ?? 1);
