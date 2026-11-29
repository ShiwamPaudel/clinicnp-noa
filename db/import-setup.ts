/**
 * import-setup.ts — start a new install with another install's setup.
 *
 * Written for Namo Om Aarogya Healthcare (2083-08-13), which bills the same
 * services at the same rates as Koshi Aarogya Healthcare and runs the same
 * laboratory catalogue. It reads a full copy of the other install — a backup
 * file from Settings → Backup, or a read-only copy with the same `tables`
 * shape — and writes ONLY the setup into the database `.env.local` points at:
 *
 *   medicines and their packs · suppliers · service groups · services and
 *   their rates · doctors (without logins) · outside laboratories · the lab
 *   catalogue (departments, sample types, tests, values, profiles, packages,
 *   price lists) · lab signatures · lab report settings (margins and notes,
 *   NOT the other install's report letterhead) · roles · the company's
 *   settings (VAT, rounding, footer, calendar, discount method, modules).
 *
 * Never copied: the company's name, address, phone, PAN, DDA, bill letterhead
 * and sign-in logo; logins; patients, visits, bookings, bills, stock, money,
 * vouchers, lab orders; the audit log; backups; phones registered for alerts.
 * The chart of accounts is not copied either: the migrations create it.
 *
 * It only ever writes to the target, in one write batch (all of it or none of
 * it), and it refuses to run on a target that already has medicines,
 * services, lab tests or doctors — which is also what makes pointing it at a
 * live install by mistake harmless.
 *
 * Order: migrate, bootstrap, then this.
 *
 *   pnpm db:migrate
 *   pnpm db:bootstrap --name "…" --pan … --clinic --lab --admin … --password "…"
 *   pnpm db:import-setup --from .backups/<copy>.json.gz          (dry run)
 *   pnpm db:import-setup --from .backups/<copy>.json.gz --yes    (writes)
 */
import { createClient, type InStatement, type InValue } from "@libsql/client";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { ulid } from "ulid";

for (const f of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(f);
  } catch {
    // file absent — fine
  }
}

type Row = Record<string, unknown>;

function arg(name: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : "";
}

/** Inserted as they are, parents before children. */
const INSERT_TABLES = [
  "suppliers",
  "racks",
  "items",
  "item_locations",
  "item_units",
  "doctors",
  "lab_partners",
  "services",
  "lab_departments",
  "lab_sample_types",
  "lab_tests",
  "lab_test_parameters",
  "lab_test_groups",
  "lab_test_group_items",
  "lab_test_group_profiles",
  "lab_partner_prices",
  "lab_signatories",
] as const;

/** The company's settings that are not who the company is. */
const COMPANY_SETTINGS = [
  "vat_registered",
  "invoice_footer",
  "print_format",
  "rounding_on",
  "expiry_alert_days",
  "min_rate_is_cost",
  "cbms_enabled",
  "module_pharmacy",
  "module_clinic",
  "module_lab",
  "rack_display",
  "floor_width_cm",
  "floor_depth_cm",
  "date_calendar",
  "percent_discount_method",
];

/** Lab report settings, except the other install's report letterhead. */
const LAB_SETTINGS_SKIP = new Set(["id", "header_image", "footer_image"]);

/** Must be empty on the target, or nothing is written. */
const MUST_BE_EMPTY = ["items", "services", "lab_tests", "doctors", "suppliers"];

const ROWS_PER_INSERT = 40;

async function main() {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) throw new Error("TURSO_DATABASE_URL is not set");
  const from = arg("from");
  if (!from) {
    console.error("\nUsage: pnpm db:import-setup --from <backup or copy .json[.gz]> [--yes]\n");
    process.exit(1);
  }
  const write = process.argv.includes("--yes");

  const raw = readFileSync(from);
  const text = from.endsWith(".gz") ? gunzipSync(raw).toString("utf8") : raw.toString("utf8");
  const source = JSON.parse(text) as { tables?: Record<string, Row[]> };
  const S = source.tables;
  if (!S) throw new Error("that file has no tables in it");

  const where = url.startsWith("file:") ? url : url.replace(/^libsql:\/\//, "").split(".")[0];
  console.log(`\nTarget: ${where}`);
  console.log(`Source: ${from}\n`);

  const c = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });

  // --- refuse anything but a freshly bootstrapped install ---
  const company = await c.execute("SELECT name FROM company WHERE id = 1");
  if (company.rows.length === 0) {
    throw new Error("The target has no company yet. Run pnpm db:bootstrap first.");
  }
  for (const t of MUST_BE_EMPTY) {
    const n = Number((await c.execute(`SELECT COUNT(*) AS n FROM ${t}`)).rows[0]!.n);
    if (n > 0) {
      throw new Error(`The target already has ${n} rows in ${t}. This only loads into a fresh install; nothing was written.`);
    }
  }
  console.log(`Target company: ${company.rows[0]!.name as string}`);

  const columnsOf = async (table: string): Promise<Set<string>> =>
    new Set((await c.execute(`PRAGMA table_info(${table})`)).rows.map((r) => r.name as string));

  /** Every column the source has must exist on the target: same migrations. */
  const checkColumns = (table: string, cols: Set<string>, row: Row) => {
    for (const k of Object.keys(row)) {
      if (!cols.has(k)) throw new Error(`${table}.${k} is in the source but not the target. Run pnpm db:migrate on the target first.`);
    }
  };

  const statements: InStatement[] = [];
  const plan: string[] = [];

  // --- company settings ---
  const sc = (S.company ?? [])[0];
  if (sc) {
    const cols = await columnsOf("company");
    const sets = COMPANY_SETTINGS.filter((k) => k in sc && cols.has(k));
    statements.push({
      sql: `UPDATE company SET ${sets.map((k) => `${k} = ?`).join(", ")}, updated_at = ? WHERE id = 1`,
      args: [...sets.map((k) => sc[k] as InValue), new Date().toISOString()],
    });
    plan.push(`company settings: ${sets.join(", ")}`);
  }

  // --- roles: same ids, same permissions ---
  const roles = S.roles ?? [];
  if (roles.length > 0) {
    const cols = await columnsOf("roles");
    for (const r of roles) {
      checkColumns("roles", cols, r);
      const keys = Object.keys(r);
      statements.push({
        sql: `INSERT INTO roles (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})
              ON CONFLICT(id) DO UPDATE SET ${keys.filter((k) => k !== "id").map((k) => `${k} = excluded.${k}`).join(", ")}`,
        args: keys.map((k) => r[k] as InValue),
      });
    }
    plan.push(`roles: ${roles.length}`);
  }

  // --- service groups: the source's list replaces the seeded one ---
  const groups = S.service_groups ?? [];
  if (groups.length > 0) {
    const cols = await columnsOf("service_groups");
    for (const g of groups) {
      checkColumns("service_groups", cols, g);
      const keys = Object.keys(g);
      statements.push({
        sql: `INSERT INTO service_groups (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})
              ON CONFLICT(id) DO UPDATE SET ${keys.filter((k) => k !== "id").map((k) => `${k} = excluded.${k}`).join(", ")}`,
        args: keys.map((k) => g[k] as InValue),
      });
    }
    // services is empty on the target (checked above), so nothing points at these
    statements.push({
      sql: `DELETE FROM service_groups WHERE id NOT IN (${groups.map(() => "?").join(", ")})`,
      args: groups.map((g) => g.id as InValue),
    });
    plan.push(`service groups: ${groups.length} (seeded groups not in the source removed)`);
  }

  // --- plain inserts ---
  for (const t of INSERT_TABLES) {
    let rows = S[t] ?? [];
    if (rows.length === 0) continue;
    // a doctor's login belongs to the other install
    if (t === "doctors") rows = rows.map((r) => ({ ...r, user_id: null }));
    const cols = await columnsOf(t);
    rows.forEach((r) => checkColumns(t, cols, r));
    const keys = Object.keys(rows[0]!);
    for (let i = 0; i < rows.length; i += ROWS_PER_INSERT) {
      const chunk = rows.slice(i, i + ROWS_PER_INSERT);
      statements.push({
        sql: `INSERT INTO ${t} (${keys.join(", ")}) VALUES ${chunk.map(() => `(${keys.map(() => "?").join(", ")})`).join(", ")}`,
        args: chunk.flatMap((r) => keys.map((k) => (r[k] ?? null) as InValue)),
      });
    }
    plan.push(`${t}: ${rows.length}${t === "doctors" ? " (no logins)" : ""}`);
  }

  // --- lab report settings, without the other install's letterhead ---
  const ls = (S.lab_settings ?? [])[0];
  if (ls) {
    const cols = await columnsOf("lab_settings");
    const keys = Object.keys(ls).filter((k) => !LAB_SETTINGS_SKIP.has(k) && cols.has(k));
    statements.push({
      sql: `UPDATE lab_settings SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = 1`,
      args: keys.map((k) => ls[k] as InValue),
    });
    plan.push(`lab report settings: ${keys.join(", ")} (report header and footer images left empty)`);
  }

  // --- one audit entry saying where the setup came from ---
  const admin = await c.execute("SELECT id FROM users WHERE role_id = 'admin' ORDER BY created_at LIMIT 1");
  statements.push({
    sql: "INSERT INTO audit_log (id, user_id, action, detail_json, at) VALUES (?, ?, 'setup_imported', ?, ?)",
    args: [
      ulid(),
      (admin.rows[0]?.id as string | undefined) ?? null,
      JSON.stringify({ from: from.split(/[\\/]/).pop(), loaded: plan }),
      new Date().toISOString(),
    ],
  });

  console.log("Will load:");
  for (const p of plan) console.log(`  ${p}`);
  console.log(`(${statements.length} statements, one write batch)\n`);

  if (!write) {
    console.log("Dry run: nothing written. Add --yes to load it.\n");
    return;
  }

  await c.batch(statements, "write");

  // --- read back ---
  const fk = await c.execute("PRAGMA foreign_key_check");
  for (const t of [...INSERT_TABLES, "service_groups", "roles"]) {
    const n = Number((await c.execute(`SELECT COUNT(*) AS n FROM ${t}`)).rows[0]!.n);
    const want = (S[t] ?? []).length;
    console.log(`${n === want ? "ok  " : "DIFF"} ${t}: ${n}${n === want ? "" : ` (source ${want})`}`);
  }
  console.log(fk.rows.length === 0 ? "\nforeign keys: clean\n" : `\nforeign keys: ${fk.rows.length} dangling\n`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
