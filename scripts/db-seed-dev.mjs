import { spawnSync } from "node:child_process";

if (process.env.CONFIRM_LOCAL_SEED !== "yellow-girl-local-only") {
  console.error(
    "Local seed refused. Set CONFIRM_LOCAL_SEED=yellow-girl-local-only. This script never accepts a remote target.",
  );
  process.exit(1);
}

const result = spawnSync(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["supabase", "db", "reset"],
  { stdio: "inherit", env: process.env },
);

process.exit(result.status ?? 1);
