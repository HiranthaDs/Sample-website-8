import { spawnSync } from "node:child_process";

const target = process.argv[2];
if (!new Set(["preview", "production"]).has(target)) {
  console.error("Usage: node scripts/deploy.mjs <preview|production>");
  process.exit(1);
}

if (target === "production" && process.env.CONFIRM_PRODUCTION_DEPLOY !== "yellow-girl-production") {
  console.error(
    "Production deployment refused. Set CONFIRM_PRODUCTION_DEPLOY=yellow-girl-production only after owner approval.",
  );
  process.exit(1);
}

const args = ["@vinext/cloudflare", "deploy"];
if (target === "preview") args.push("--env", "preview");

const result = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", args, {
  stdio: "inherit",
  env: process.env,
});

process.exit(result.status ?? 1);
