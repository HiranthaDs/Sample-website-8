import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

if (existsSync(".env.local")) loadEnvFile(".env.local");
const required = [
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  console.error("Missing build variables: " + missing.join(", "));
  console.error(
    "In Cloudflare, open Worker Settings > Build > Build variables and secrets and add the values listed in .env.example. Runtime variables alone do not supply build variables.",
  );
  process.exit(1);
}
const worker = process.env.WORKERS_CI === "1" || process.argv.includes("--worker");
const result = spawnSync("npm", ["exec", "--", worker ? "vite" : "next", "build"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
process.exit(result.status ?? 1);
