import { spawnSync } from "node:child_process";

const projectRef = process.env.SUPABASE_PROJECT_REF;
const expected = projectRef ? `yellow-girl:${projectRef}` : "";

if (!projectRef || process.env.CONFIRM_REMOTE_MIGRATION !== expected) {
  console.error(
    `Remote migration refused. Set CONFIRM_REMOTE_MIGRATION=${expected || "yellow-girl:<project-ref>"} for this intentional run.`,
  );
  process.exit(1);
}

const result = spawnSync(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["supabase", "db", "push", "--remote", "--yes"],
  { stdio: "inherit", env: process.env },
);

process.exit(result.status ?? 1);
