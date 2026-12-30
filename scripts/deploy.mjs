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

const run = (args) =>
  spawnSync("npm", args, { stdio: "inherit", shell: process.platform === "win32" }).status ?? 1;
const status = run(["run", "build:vinext"]);
if (status) process.exit(status);
process.exit(
  run([
    "exec",
    "--",
    "wrangler",
    ...(target === "preview" ? ["versions", "upload"] : ["deploy"]),
    "--config",
    "dist/server/wrangler.json",
  ]),
);
