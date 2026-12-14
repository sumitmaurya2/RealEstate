import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const failures = [];
const passed = [];
const secretNames = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "AI_API_KEY",
  "CRON_SECRET",
  "RESEND_API_KEY",
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_APP_SECRET",
];

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (["node_modules", ".next", ".git", "coverage"].includes(entry.name)) continue;
      files.push(...await walk(fullPath));
    } else if (entry.isFile()) files.push(fullPath);
  }
  return files;
}

function check(condition, successMessage, failureMessage) {
  if (condition) passed.push(successMessage);
  else failures.push(failureMessage);
}

const sourceFiles = await walk(path.join(root, "src"));
for (const file of sourceFiles) {
  const content = await readFile(file, "utf8");
  const firstLines = content.slice(0, 300);
  if (/^[\s"']use client["'];?/m.test(firstLines)) {
    for (const secretName of secretNames) {
      check(!content.includes(secretName), `Client bundle scan: ${path.relative(root, file)} does not reference ${secretName}.`, `Client file ${path.relative(root, file)} references server secret name ${secretName}.`);
    }
    check(!content.includes("createAdminClient"), `Client bundle scan: ${path.relative(root, file)} does not import the service-role client.`, `Client file ${path.relative(root, file)} references createAdminClient.`);
  }
}

const config = await readFile(path.join(root, "next.config.ts"), "utf8");
for (const header of ["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy"]) {
  check(config.includes(header), `Security headers configured: ${header}.`, `Missing security header configuration: ${header}.`);
}

const ignore = await readFile(path.join(root, ".gitignore"), "utf8");
check(/^\.env\*$/m.test(ignore) && /^!\.env\.example$/m.test(ignore), "Environment files are ignored except the safe example template.", "Ensure .gitignore ignores .env* but allows .env.example.");

const migrationDirectory = path.join(root, "supabase/migrations");
const migrationFiles = (await readdir(migrationDirectory)).filter((name) => name.endsWith(".sql")).sort();
const migrationSources = await Promise.all(migrationFiles.map((name) => readFile(path.join(migrationDirectory, name), "utf8")));
const allMigrations = migrationSources.join("\n");
const phase5Migration = await readFile(path.join(migrationDirectory, "0005_phase5_security_operations.sql"), "utf8");
for (const required of ["enable row level security", "consume_public_rate_limit", "purge_expired_public_rate_limits", "write_phase5_audit_event", "service_role"]) {
  check(phase5Migration.toLowerCase().includes(required.toLowerCase()), `Phase 5 database security contains ${required}.`, `Phase 5 database migration is missing ${required}.`);
}

const createdTables = [...new Set([...allMigrations.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-z_][a-z0-9_]*)/gi)].map((match) => match[1].toLowerCase()))];
const rlsTables = new Set([...allMigrations.matchAll(/alter\s+table\s+(?:only\s+)?public\.([a-z_][a-z0-9_]*)\s+enable\s+row\s+level\s+security/gi)].map((match) => match[1].toLowerCase()));
const tablesWithoutRls = createdTables.filter((table) => !rlsTables.has(table));
check(createdTables.length > 0 && tablesWithoutRls.length === 0, `All ${createdTables.length} declared public tables have explicit RLS enablement.`, `Tables missing an explicit RLS enablement statement: ${tablesWithoutRls.join(", ") || "table scan found none"}.`);

const unsafeDefinerFunctions = [];
for (const match of allMigrations.matchAll(/create\s+or\s+replace\s+function\s+public\.([a-z_][a-z0-9_]*)\b[\s\S]*?\bas\s+\$\$/gi)) {
  const definitionHeader = match[0];
  if (/\bsecurity\s+definer\b/i.test(definitionHeader) && !/\bset\s+search_path\s*=/i.test(definitionHeader)) {
    unsafeDefinerFunctions.push(match[1]);
  }
}
check(unsafeDefinerFunctions.length === 0, "Every SECURITY DEFINER function declares a fixed search_path.", `SECURITY DEFINER functions missing a fixed search_path: ${unsafeDefinerFunctions.join(", ")}.`);

const envExample = await readFile(path.join(root, ".env.example"), "utf8");
check(!envExample.includes("NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY") && !envExample.includes("NEXT_PUBLIC_AI_API_KEY"), "Example environment file does not expose secrets through NEXT_PUBLIC variables.", "A server secret appears to be configured as a public environment variable.");

const packageJson = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
check(Boolean(packageJson.scripts?.typecheck && packageJson.scripts?.lint && packageJson.scripts?.test && packageJson.scripts?.build), "Typecheck, lint, unit test and production build scripts are defined.", "One or more required validation scripts are missing.");
check((await stat(path.join(root, ".nvmrc"))).isFile(), "Node runtime version is pinned in .nvmrc.", "Missing .nvmrc runtime pin.");

for (const message of passed) console.log(`PASS ${message}`);
for (const message of failures) console.error(`FAIL ${message}`);
console.log(`\nSecurity source checks: ${passed.length} passed, ${failures.length} failed.`);
if (failures.length) process.exitCode = 1;
