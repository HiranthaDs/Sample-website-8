// In-memory verification only; this script never connects to hosted databases.
// Pass the directory containing a separately installed PGlite package.
import { createRequire } from "node:module";
import { resolve } from "node:path";
const require = createRequire(resolve(process.argv[2], "package.json"));
const { PGlite } = require("@electric-sql/pglite");
const { btree_gist } = require("@electric-sql/pglite/contrib/btree_gist");
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const root = process.cwd();
const db = new PGlite({ extensions: { btree_gist } });
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema storage; create schema extensions;
create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}');
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
grant usage on schema auth to anon,authenticated,service_role;
grant execute on all functions in schema auth to anon,authenticated,service_role;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
alter table storage.objects enable row level security;
grant usage on schema storage to anon,authenticated,service_role;
grant all on storage.objects to authenticated,service_role;`);
for (const file of readdirSync(join(root, "supabase/migrations"))
  .filter((f) => f.endsWith(".sql"))
  .sort()) {
  const sql = readFileSync(join(root, "supabase/migrations", file), "utf8").replace(
    "create extension if not exists pgcrypto with schema extensions;",
    "",
  );
  try {
    await db.exec(sql);
    console.log("Migration OK", file);
  } catch (e) {
    console.error("FAIL", file, e.message);
    process.exit(1);
  }
}
for (const file of process.argv.length > 3
  ? process.argv.slice(3)
  : [
      "tests/sql/reception-boundaries.sql",
      "tests/sql/dining-service.sql",
      "tests/sql/kitchen-role-boundaries.sql",
      "tests/sql/dine-in-foundation.sql",
      "tests/sql/order-invoice-boundaries.sql",
      "tests/sql/editorial-boundaries.sql",
      "tests/sql/restaurant-order-boundaries.sql",
      "tests/sql/production-request-boundaries.sql",
    ]) {
  try {
    await db.exec(readFileSync(join(root, file), "utf8"));
    console.log("SQL PASS", file);
  } catch (e) {
    console.error("SQL FAIL", file, e.message);
    process.exit(1);
  }
}
await db.close();
