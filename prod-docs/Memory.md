# Memory.md — ClinicNP
### The AI agent's working memory. Read it first, every session. Update it at the end of every session.

> **Why this file exists:** when the context resets or a different tool picks up the project, this file is the difference between continuing the work and rediscovering (or hallucinating) the codebase. Maintaining 40 lines here is cheaper than burning tokens re-reading everything.

> **Migration note for whoever installs this file:** this replaces the header and decisions table of the previous Faarma Memory.md. **Keep the previous file's full session entries S-001 … S-009 verbatim** under "Inherited session log" below — they are history and Rules.md forbids deleting them. The one-line index below is an index, not a replacement.

---

## How to maintain this file (rules for the AI)

1. **Read this file first, every session** — before opening any code.
2. **Update it at the end of every working session**, not only at phase ends. This is part of the Definition of Done (Rules.md §7).
3. **Append, don't rewrite.** Session entries are immutable. Only the "Current state" block is edited in place.
4. Keep it tight: Current state ≤ 45 lines; each session entry ≤ 15 lines. Link to files and commits instead of pasting code.
5. Record every **decision** and **assumption** the moment it's made, especially deviations from the PRD or Architecture.
6. Record anything that was **requested but deliberately not built** (out-of-scope asks per Rules.md §2) so the next session doesn't quietly build it.
7. Never store secrets, patient data, or real customer data here.

---

## CURRENT STATE  *(edit in place — the only mutable section)*

*Rewritten 2083-08-13 (C-046) for the Namo Om Aarogya Healthcare install. Everything about KAHC below this block is history: it happened on KAHC's database, not this one.*

**Product:** **ClinicNP** — three modules: Pharmacy, Clinic and **Laboratory** (in-house lab, built 2083-08-03, prod-docs/Lab.md). The product is named ClinicNP whatever is switched on. Sign-in is username + password only; what each person can do comes from an editable role (D-165).
**This install:** **Namo Om Aarogya Healthcare Pvt. Ltd.** (NOA). One database for all three modules.
**Origin:** forked 2083-08-13 from the **Koshi Aarogya Healthcare** (KAHC) tree at its commit `d035d64` (C-001 … C-045 below), with KAHC's setup copied (D-232). KAHC is **live production** on its own; **nothing in this repo points at it, and nothing here may read from or write to it** (D-233).
**Repo:** `D:\IBN\Installations\clinicnp-noa`, branch `main`, fresh history from 2083-08-13, **no remote** (the owner connects one). The owner **always pushes themselves**: commit only when asked, never push.
**Database:** hosted Turso `clinicnp-noa-clinicnp-noa.aws-ap-south-1.turso.io` (in `.env.local`), created empty by the owner; **36 migrations, bootstrapped and setup loaded 2083-08-13** (C-047). Blob: NOA's own store, connected to the Vercel project by the owner (Vercel adds `BLOB_STORE_ID` there) and copied into `.env.local` for local runs; checked **private** on 2083-08-13 (write, read, delete of a test file). Live address will be https://clinicnp-noa.infobytesnepal.com (`PUBLIC_APP_URL`). Repo remote: GitHub `ShiwamPaudel/clinicnp-noa` (set 2083-08-13, owner asked for the push).
🟠 **Admin login is `admin` / `admin123`** at the owner's request; the owner configures company details, bill header, lab report header/footer and logo in Settings. PAN is the placeholder `000000000`. Both must change before go-live (Go-live-checklist §1, §6).

### What goes into the database (C-046)

Order: `pnpm db:migrate` (36) → `pnpm db:bootstrap … --clinic --lab` with NOA's real details → `pnpm db:import-setup --from .backups/kahc-readonly-copy-for-noa-2026-11-29T10-44-31-747Z.json.gz --yes`. The load (D-232, D-234): 6,768 medicines / 14,344 packs (no prices), 12 service groups, 210 services (99 with a rate), 117 lab tests, 25 values, 14 profiles + the Whole Body Checkup package, 13 departments, 12 sample types, 7 doctors (no logins), 2 lab signatures, 1 supplier, 7 roles, lab report margins and notes, KAHC's company settings. Rehearsed on a scratch DB: identical field for field.

### Schema

`0001` … `0021`, append-only, never edit an applied file (comments were reworded once in C-028 — the runner tracks files by name only, never by content). `_migrations` tracks by column **`name`**; the table is created by `db/migrate.ts`, not by a migration file.

**Audit facts established 2083-05-12 (do not re-derive):**
- `stock_moves.reason` and `users.role` have CHECK constraints → changing either needs a table rebuild.
- Table rebuilds work **only** with `PRAGMA foreign_keys = OFF` issued *outside* the transaction. `PRAGMA defer_foreign_keys = ON` inside it fails with `SQLITE_CONSTRAINT_FOREIGNKEY` (tested both ways).
- libSQL **does** support `ALTER TABLE … DROP COLUMN`, so not every column removal needs a rebuild.
- All business tables use **TEXT ULID** primary keys; only `fiscal_years` is INTEGER.

### Environment quick-reference

- pnpm 11.13 · vitest · Playwright · Vercel. Settings in `pnpm-workspace.yaml` (`allowBuilds`: esbuild and sharp yes, protobufjs no).
- 🔴 **Once NOA's keys are in, `.env.local` points at NOA's hosted database.** `pnpm dev`, `db:seed`, `db:reset`, `db:migrate` and `pnpm build` (it runs `db/check.ts`) all reach it unless a shell variable overrides it. `process.loadEnvFile` does **not** override a variable already set, so for local work `export TURSO_DATABASE_URL=file:<drive letter path>` first. **`db:seed` has no guard against a hosted database** — never run it without that export.
- `.env.local` holds `AUTH_SECRET`, `CRON_SECRET` and the `VAPID_*` pair generated for NOA on 2083-08-13 (`VAPID_SUBJECT` is `mailto:noa@clinicnp.infobytesnepal.com`). **Never regenerate the VAPID pair** (D-122). The Blob store must be a **private** one; until it is set, files go to the gitignored `.filestore/`.
- Commands: `pnpm db:migrate` · `db:check` · `db:seed` · `db:bootstrap` · `db:reset [--keep-access|--keep-setup]` · `db:import-items` · `pnpm dev` · `build` · `test` · `sweep` · `run audit` · `a11y <url>` · `alert-keys` · `node scripts/make-icons.mjs`.
- **The clinic module defaults OFF on a fresh company row** (`module_clinic INTEGER NOT NULL DEFAULT 0`, 0006) — bootstrap with `--clinic`. `counters` uses **`next_value`**, not `value`.
- The laboratory reference copy used to build the Lab module was deleted on 2083-08-03, as the owner asked; nothing of its name remains.
- **Alerts to a phone cannot be tested under `pnpm dev`.** Use `pnpm build && pnpm start`, or the deployed site.
- **`pnpm run audit`, never `pnpm audit`** — pnpm's builtin shadows it.
- **Never run `pnpm build` while `pnpm dev` is running.** They share `.next`; stop dev, `rm -rf .next`, rebuild.
- **Windows notes:** libsql `file:` paths need a drive letter. Free a held port with `Get-NetTCPConnection -LocalPort N -State Listen | Stop-Process`. Bash heredocs mangle backslashes and quotes — use a scratchpad `.mjs`/`.py` file for anything with escapes.
- **Testing note:** integration tests import repos with the vitest `@` alias plus a `server-only` stub (`tests/stubs/server-only.ts`); point `TURSO_DATABASE_URL` at a temp file DB before importing repos; `fileParallelism: false`; `__resetDbForTests()` between files. Run `pnpm test` with `TURSO_DATABASE_URL` blanked in the shell.
- 2083-08-03 after C-031: typecheck clean, **52 files / 594 tests** green, `pnpm build` passes (`/billing` 149 kB First Load, unchanged).
- 2083-08-05 after C-032: see C-032 for the counts.
- 2083-08-05 C-033: data and housekeeping only (no app code changed).
- 2083-08-05 C-034: typecheck clean, **54 files / 599 tests** green.
- 2083-08-06 C-035: typecheck clean, **57 files / 616 tests** green, `pnpm build` passes (`/billing` 150 kB).
- 2083-08-07 C-036: typecheck clean, **59 files / 624 tests** green.
- 2083-08-08 C-037: typecheck clean, **60 files / 633 tests** green, `pnpm build` passes on a scratch DB.
- 2083-08-09: **0032 applied to KAHC** (owner allowed it; 32 migrations). Deploy this code only with 0032 in place: saving results writes `lab_orders.received_at`.
- 2083-08-21 C-070: **74 files / 757 tests** green, `pnpm build` passes; **0042 applied to NOA** (42 migrations; backup `.backups/noa-before-0042-live-2026-12-07T06-15-40-095Z.json.gz`): pick-list answers that print bold (D-255), report header, Stock ledger for several medicines (D-256); 5,708 unused medicines switched off on live (D-257). **Deploy** for the code to take effect.
- 2083-09-01 C-078: **77 files / 797 tests** green, `next build` passes on a local copy of live with 0044; "Cash + QR" at the counter (D-267). **0044 applied to NOA** at the owner's word (44 migrations; backup `.backups/noa-before-0044-2026-12-16T09-09-07-331Z.json.gz`; 163 bills before and after, `foreign_key_check` clean, every balance and 15 day closes the same under the old code and the new). **Deploy** for the code to take effect.
- 2083-08-26 C-077: **75 files / 775 tests** green, `next build` passes on a local copy of live with 0043; "Always show the decimals" per test (D-265), Pre-Booking S.N. and total (D-266). **0043 applied to NOA** at the owner's word (43 migrations; backup `.backups/noa-before-0043-2026-12-12T15-01-48-037Z.json.gz`; row counts equal, `foreign_key_check` clean; nothing ticked yet). **Deploy** for the code to take effect.
- 2083-08-22 C-076: **75 files / 769 tests** green; the report header's right side ends at the right margin (D-264). No migration. **Deploy** for it to take effect.
- 2083-08-22 C-075: **75 files / 769 tests** green, `next build` passes; the lab report's header in aligned columns (D-263). No migration. **Deploy** for it to take effect.
- 2083-08-21 C-074: **75 files / 767 tests** green, `pnpm build` passes; optional Address on New bill's register box (D-262). No migration. **Deploy** for it to take effect.
- 2083-08-21 C-073: **75 files / 767 tests** green, `pnpm build` passes; Address suggestions (D-260), Age before Gender (D-261). No migration. **Deploy** for it to take effect.
- 2083-08-21 C-072: **74 files / 759 tests** green; expense bills on credit (D-259). No migration. **Deploy** for it to take effect.
- 2083-08-21 C-071: the 1,019 unused Consumable and Other items switched off on live (D-258; backup `.backups/noa-before-consumable-other-off-2026-12-07T06-55-25-473Z.json.gz`). No code changed.
- 2083-08-19 C-069: **73 files / 749 tests** green; Sales return button and screen removed; Cancel bill also undoes later dues payments on the bill, so a cancelled bill nets to nothing in cash, bank and the patient's account (D-254). No migration. **Deploy** for it to take effect. Run vitest from `D:\` (upper case): from `d:\` Vite loads React twice on Windows and every hook test fails.
- 2083-08-18 C-068: NOA's lab catalogue exported read-only for KAHC (owner: KAHC's catalogue to be exactly NOA's, prices too, KAHC-only rows deleted, signatures and margins too) in `.backups/kahc-lab-catalogue-2026-12-04/` (`noa-lab-catalogue.json` + sha256, `catalogue-summary.md`, `prompt.md` for the KAHC session). Nothing here touches KAHC.
- 2083-08-17 C-067: **73 files / 747 tests** green; calculated lab values without trailing zeros (0.80 → 0.8), saved ones shown the same way (D-253). No migration. **Deploy** for it to take effect.
- 2083-08-17 C-066: data only on NOA (backup `.backups/noa-before-bank-rename-2026-12-03T18-01-07-565Z.json.gz`): SIDDHARTHA BANK LTK renamed **Siddhartha Bank Limited** (still the main bank); the built-in `sys:bank_unassigned` (renamed by someone to "Bank (Siddhartha Bank Limited)") named back "Bank (account not chosen)" and switched off. Bank reconciliation: books Rs 14,900 vs owner's formula Rs 16,137; the Rs 1,237 gap is payment #5 (loan refund from the bank) next to the same refund in cash (#4, receipt #1).
- 2083-08-17 C-065: **73 files / 744 tests** green; **0041 applied to NOA** (backup `.backups/noa-before-0041-2026-12-03T17-49-51-031Z.json.gz`): a profile's note on the report (D-252); dashboard tile "From the shelf" now "Pharmacy Sales". **Deploy** for it to take effect.
- 2083-08-17 C-064: **73 files / 741 tests** green; signatures cropped to their ink when a report is drawn, so all print the same size (D-251). No migration, no data change. **Deploy** for it to take effect.
- 2083-08-17 C-063: **72 files / 738 tests** green; approved results move into the profile table the catalogue now puts them in (D-250). **Deploy**, then press **Update bills waiting for results** once: patient no. 8's RA Factor (lab #4, invoice 7, approved on its own) then prints inside Bone and Joint Screening.
- 2083-08-17 C-062: **72 files / 737 tests** green; lab reports cut into A4 pages by the app, "Page X of Y" under the signatures, no page margin (D-249, replaces D-247); added tests reach every approved report (D-248 amended). No migration. **Deploy**, then press **Update bills waiting for results** once.
- 2083-08-17 C-061: **72 files / 730 tests** green; a test added to a profile / package also reaches **approved** reports billed in the last 7 days (D-248). No migration. After deploying, press **Update bills waiting for results** once so report #4 (Whole Body Checkup, all approved) takes RA Factor; writing it on live from here was blocked by the permission guard. Backup taken first anyway: `.backups/noa-before-ra-factor-sync-2026-12-03T12-28-48-705Z.json.gz`.
- 2083-08-17 C-060: **72 files / 729 tests** green; "Page X of Y" prints 30 mm higher on lab reports (D-247). No migration. **Deploy the code** for it to take effect.
- 2083-08-17 C-059: **71 files / 728 tests** green; a test's note on the report prints after its profile's closed box, also in a package (D-246). No migration. **Deploy the code** for it to take effect.
- 2083-08-17 C-058: **71 files / 727 tests** green; **0040 applied to NOA** (backup `.backups/noa-before-0040-2026-12-03T12-11-09-809Z.json.gz`, 72 tables, 23,110 rows): lab report signatures on every page or the last page only, centred department, one-line method, Cust. No., Results Entered On; Day close says Bank for QR; Main bank under the account list (D-245). **Deploy the code** for it to take effect.
- 2083-08-17 C-057: **71 files / 722 tests** green; **migration 0039** (`company.main_bank_account_id`): QR money and unassigned bank payments read as the main bank; Accounts Summary shows Cash and Bank balances only (D-244). **0039 applied to NOA 2083-08-17** (39 migrations; backup first: `.backups/noa-before-0039-2026-12-03T10-22-42-258Z.json.gz`, 72 tables, 22,903 rows). Main bank still unset: after deploying, choose SIDDHARTHA BANK LTK (`acc:01M8XN6FFRFG24G0EWTKZ125D2`) under Accounts → Account heads → Main bank.
- 2083-08-16 C-056: **71 files / 721 tests** green; lab orders still being worked on follow later test / profile / package changes (D-243). No migration. **Deploy the code**, then press **Update bills waiting for results** (Lab → Profiles or Tests) once for the edits already made.
- 2083-08-16 C-055: **70 files / 719 tests** green; day close shows opening / closing cash in hand and takes From / To dates (D-242). No migration. **Deploy the code** for it to take effect.
- 2083-08-16 C-054: **69 files / 715 tests** green; a result typed ".4" saves and prints as "0.4" (D-241). No migration. **Deploy the code** for it to take effect.
- 2083-08-15 C-053: **68 files / 699 tests** green; NOA's bill rounding switched on in live (D-240). No code change, no migration.
- 2083-08-15 C-052: **68 files / 695 tests** green; a test's / value's reference text ("Print as", "Reference, as printed") up to 1,000 characters (was 200). No migration. **Deploy the code** for it to take effect.
- 2083-08-15 C-051: data only (no code, no migration): NOA's opening stock on live and today's demo records cleared (D-239).
- 2083-08-15 C-050: **68 files / 695 tests** green; **0038 applied to NOA** (38 migrations). Deploy this code only with 0038 in place.
- 2083-08-14 C-049: **68 files / 692 tests** green; NOA cleared for its first real day (D-236); package order (D-237), no migration.
- 2083-08-14 C-048: typecheck clean, **68 files / 690 tests** green; **0037 applied to NOA** (37 migrations). Deploy this code only with 0037 in place.
- 2083-08-13 C-045: data only (no code, no migration): rates and new tests from the owner's `Frequent Test List.xlsx` on live (D-231). Live: 117 tests, 15 profiles, 11 ultrasound services.
- 2083-08-11 C-044: typecheck clean, **67 files / 682 tests** green; Accounts in plain words with six tabs (D-230). No migration, no data change.
- 2083-08-11 C-043: typecheck clean, **66 files / 677 tests** green; 17 tests and 2 profiles from the owner's test_folder files on live (D-229), notes print their line breaks, note limit 2,000. No migration. **Deploy the code** for the notes' line breaks and the Iron note's length (1,044) to save from the test editor.
- 2083-08-09 C-042: typecheck clean, **66 files / 669 tests** green, `pnpm build` passes; one note per profile / department (D-222); duplicate Whole Body service deleted on live (D-223). No migration.
- 2083-08-09 C-041: typecheck clean, **65 files / 664 tests** green, `pnpm build` passes; **0035 applied to KAHC**; formulas, defaults and Stool on live (D-220); follow-up booking (D-221).
- 2083-08-09 C-040: the live lab catalogue now holds 53 tests, 10 profiles and the Whole Body Checkup package (D-219); no code change.
- 2083-08-09 C-039: typecheck clean, **63 files / 646 tests** green, `pnpm build` passes; **0034 applied to KAHC**; the lab catalogue is empty (D-218).
- 2083-08-09 C-038: typecheck clean, **63 files / 644 tests** green, `pnpm build` passes on a scratch DB. **0033 applied to KAHC** the same day (owner allowed it; backup `.backups/kahc-before-0033-2026-11-25T09-28-57-721Z.json.gz`). Deploy this code only with 0033 in place: every visit query reads the new columns.

### Working practices that were earned the hard way

- **Verify against the thing you changed, not a copy of it.** Every claim about the database is read back from the database.
- **Back up before every destructive or schema-changing operation**, and dry-run every table rebuild against a replica built from that backup.
- **Migrations are mine to run** (D-088). A schema change is not finished until the database has run it and the screens have been opened.

**Next up** *(items 2–7 were written for KAHC and apply to NOA in the same way)*
0. NOA: the owner's Turso and private Blob keys into `.env.local` → migrate, bootstrap, `db:import-setup --yes` → NOA's bill letterhead, sign-in logo, lab report header and footer (owner is supplying them) → logins → Vercel project with every variable → Go-live-checklist.md.
1. Before go-live: real PAN and phone in Settings → Company; a strong Admin password; NOA's bank accounts under Accounts → Chart of accounts; opening balances (Accounts → Vouchers → Opening balance).
2. Accounting, waiting on the owner: insurance / SSF / corporate credit billing at the counter (bill to a party); TDS rates (account exists, nothing applied); patients' opening dues from the old software; a Tally export; matching a supplier payment to a chosen bill (oldest first today). See prod-docs/Accounting.md.
3. Before go-live, the owner fills in: rates for the 52 lab tests and 3 profiles Aster's list did not price, and the 91 Clinic services (Lab → Tests has a "No price yet" filter; `import-templates/aster-price-match.csv` says what each rate came from); reference ranges (lab in-charge); each outside laboratory under Settings → Outside labs, and its price list as tests are sent.
3a. Lab follow-ups, not built yet: a screen to print only some tests of a report (the print route already takes `?only=`); filling in a reference range on results entered before the range existed.
4. Lab-only install: patients and service billing follow Clinic **or** Lab, but the counter and patient screens have only been walked with all three modules on.
5. Owner said "fix later" (2083-08-07): the lab report preview that repeats pages, and `/stock` drawing every item (both under Known issues).
6. Vercel: set `PUBLIC_APP_URL`, `AUTH_SECRET`, `CRON_SECRET`, the `VAPID_*` pair and the Blob pair on the Vercel project, then check the live site and its nightly backup (Deploy.md).
7. The user manual (`ClinicNP User Manual.pdf`, root, gitignored) is general ClinicNP, no KAHC name or logo. Its screenshots predate D-201 wording and D-204; the owner said leave it as it is for now. It is rebuilt from scratchpad scripts that are not in the repo.

### Known issues / risks

- `nepali-date-converter.toJsDate()` returns non-midnight times → `lib/bs.ts toAD()` normalises to local midnight; keep all date maths on `toAD()` output (D-006).
- Stock valuation "salable value" uses the base-unit selling rate — a conservative proxy (D-010). With the catalogue unpriced it reads 0 until prices arrive.
- Offline bills print a provisional slip number; the final SI number appears on reprint after sync (D-003).
- CSP still allows inline script (nonce CSP deferred); the login throttle is per-identity, not per-IP.
- `company.print_format` is still stored and validated but **nothing reads it** — one bill format since D-102/D-103. Do not wire it back up.
- `storageDescription()` in `lib/file-store.ts` and `NOT_BACKED_UP` in `lib/repos/backup.ts` are exported and **called from nowhere**.
- The dashboard still shows pharmacy panels when the pharmacy module is off.
- **Restore still receives the whole archive as one request body**, and a Vercel function's request body stops at 4.5 MB. Before the archive nears that, Restore should read a kept copy on the server instead.
- The Stock tab strip is wider than the screen below about 800 px, so every Stock page scrolls sideways on a phone.
- **`cn()` joins classes, it does not merge them.** Size a box with a wrapper, not a competing width class.
- *(latent, not fixed)* `billRequestBody` in `offline/outbox.ts` drops the inline `patient` snapshot, although D-064 and `ingestBill` expect it. It self-heals (the patient queue drains first and a bill that overtakes it retries), but D-064's "the bill can create the patient itself" is not what ships.
- The per-line "Disc." boxes on medicine and service lines are still rupees only; only the bill discount has the `रू | %` switch (C-015).
- Per-report recomputation beyond the `?fy=` range, and "refund a closed-year bill into the open year", remain unbuilt.
- `/stock` draws all 6,768 items in one table (about 3 minutes on a dev server). Needs paging or an in-stock filter.

**Requested but deliberately NOT built** *(keep this list; it is the scope fence)*
- EMR features, prescription printing, SMS, patient portal.
- Report delivery by SMS or email (owner, 2083-08-03: QR code on the bill only, for now).
- A print-format setting. One bill, on A4, letterhead across the top (D-102, D-103).
- Any maker's badge, version string or support number on a screen behind the login. The sign-in screen is the only place ClinicNP or Infobytes Nepal is named (D-108).
- *(Superseded for this install, 2083-08-03:)* "Lab result entry / report generation / reference ranges belong to another product" — built as the Laboratory module (C-030). Credit limits, advance balances and party statements move into scope with the accounting work.
- Lab report delivery by SMS or email; referring-doctor commission (owner: typed name only).
- Bank reconciliation (owner, 2083-08-04): the books just record every bill, purchase, payment and voucher.

---

## DECISIONS LOG  *(append only)*

### Inherited from Faarma v1 — still binding
| # | Decision | Why |
|---|---|---|
| D-001 | No ORM; raw SQL via `@libsql/client` in `lib/repos/` | Team practice; transaction control |
| D-002 | Stock in base units only; conversion in `lib/units.ts` | One source of truth for strip/tablet maths |
| D-003 | Offline bills get provisional numbers; final invoice number assigned on sync | Server-side sequential numbering is a compliance requirement |
| D-004 | Magenta reserved for human decisions + one CTA per screen | Design discipline |
| D-005 | Auth.js v5 split config: edge-safe `auth.config.ts` for middleware; providers/DB only in `auth.ts` | Keeps libsql/node-crypto out of the edge runtime |
| D-006 | `toAD()` normalises to local midnight; all date maths uses it | Converter returns non-midnight times |
| D-007 | PIN quick-switch is a second Credentials provider (`id: "pin"`) | Reuses one session mechanism |
| D-008 | *(assumption)* `items.preferred_supplier_id` + `company.min_rate_is_cost` added up front | Needed by reorder + below-cost warning |
| D-009 | Login/PIN lockout: 5 fails / 15 min → 15-min lock | A 4-digit PIN must be throttled |
| D-010 | *(assumption)* Salable value = sellable base qty × base-unit rate | Consistent, conservative |
| D-011 | Purchase per-base cost spreads over free/bonus units | Bonus stock genuinely lowers unit cost |
| D-012 | Backup/restore is a logical JSON export/import in one txn with `PRAGMA defer_foreign_keys=ON`, not Turso branch-swap | Branch-swap needs the platform API; logical restore is atomic |
| D-013 | PWA via serwist; `src/app/sw.ts` excluded from the app tsconfig; SW off in dev | Avoids dom/webworker lib conflicts |
| D-014 | Brand name "Faarma" (per logo art) | Owner-confirmed at the time |
| D-015 | User guide = self-contained HTML with real screenshots, owner prints to PDF | Simplest reliable handover |
| D-016 | Visual picker sells in base unit at base rate; larger-unit pricing stays on the unit chip | v1 scope |
| D-017 | Manufacturer dropped from the item UI; column retained | Owner request |
| D-018 | Perceived slowness was `pnpm dev` recompiles; production is fast | No code change needed |
| D-019 | **Hard block on overselling** (client + server + 409 route); supersedes the soft-allow era of `bill_lines.short_base_qty` | Owner decision |
| D-020 | Item `shape` drives all unit art; default `tablet` | Pictorial picker |
| D-021 | Inline unit panel replaces the modal picker | Owner mockup |
| D-022 | SVG art, not photos, for unit art | Offline-safe, small |

### New for ClinicNP v2
| # | Decision | Why |
|---|---|---|
| D-023 | **ClinicNP continues the Faarma repository** rather than starting green-field | v1's FEFO, outbox, numbering and print are proven and tested; rebuilding would risk all of it for no gain. *(If the owner instead wants a separate repo, this is the one decision to flip — everything else in these docs holds either way.)* |
| D-024 | **AushadhiPOS retired everywhere**; Faarma survives only as the derived `appName` when the Clinic module is off | One codebase, two sale-able SKUs, no extra setting |
| D-025 | `appName` is **derived from enabled modules**, not stored as a setting | Avoids settings sprawl (Rules.md §6) |
| D-026 | **Service lines live in `bill_service_lines`**, a sibling of `bill_lines` under the same `bills` parent — not a widening of `bill_lines` | Keeps the hottest, most-tested table and the whole FEFO path untouched; the two line kinds have genuinely different shapes |
| D-027 | **One sales invoice series** covers medicine, service and mixed bills | IRD expects one unbroken sequence per business; a mixed invoice cannot belong to two series |
| D-028 | **Patient numbers are lifetime** (`P-000123`) from a `counters` table, never reset at year close, never reused after a merge | A patient is not a fiscal-year object |
| D-029 | **Closed fiscal years are read-only**; corrections are booked in the open year with a reference to the old number | A closed year's report must never change after it is closed |
| D-030 | **Modules enforced server-side** via `requireModule()`, with a 404 (not 403) for disabled routes | Hiding nav is cosmetics; a 403 would confirm the data exists |
| D-031 | **Age stored as value + unit + "as on" date**, with DOB optional | Nepali clinics record age, not DOB; a stored age must never display as if it were current |
| D-032 | **Partner cost and doctor share are snapshotted onto the bill line** at billing time | Editing a rate or a share must never rewrite history |
| D-033 | **Patient files: server-mediated upload and serve only**, private blobs, soft delete with a 30-day GC | A file URL that works logged-out would be a serious breach |
| D-034 | **Offline patient registration** reuses the bill outbox pattern (client ULID → provisional number → server-assigned number on sync); duplicates are flagged for a human, never auto-merged | A clinic in a power cut still has to register the person in front of them |
| D-035 | Stock-out reasons are a **fixed list**, not user-configurable codes | Reports depend on stable reason semantics; free-form codes make them meaningless |
| D-036 | ClinicNP lives in a **new git repo** at the first install's own folder, seeded from the v1 tree; the v1 tree is left untouched | v1 had no git at all, so there was no rollback net. Confirms D-023 (continuation) while giving Phase 1 a safe baseline commit |
| D-037 | The wordmark is **typographic, not raster** (`components/ui/wordmark.tsx`) — sage with the "NP" in navy; Faarma renders in sage alone | A derived name (D-025) cannot be a fixed image. Also removed `next/image` from the counter, taking `/billing` from 140 kB → 135 kB. The old Faarma brand PNGs are deleted |
| D-038 | The counter's IndexedDB is renamed `faarma` → `clinicnp` with a **verified carry-over**: copy `outbox` + `held`, confirm the counts, and only then delete the old database | A queued bill is never destroyed to tidy a name. Risk is near-zero anyway (v1 never deployed), but the guard is cheap |
| D-039 | The hosted Turso is **never** the dev target. `.env.local` in this repo points at a local file DB and carries **no** Turso credentials | Memory's standing rule: never test or capture against the clinic's data |
| D-040 | *(assumption, pending owner)* The vocabulary sweep **excludes `db/migrations/`** | `0001_init.sql:1` carries the retired name in a comment and Rules §5 forbids editing an applied migration. The name survives in no shipped string |
| D-041 | **CBMS removed entirely** at the owner's instruction, not left behind a toggle | The clinic does not report to the government billing system. `cbms_queue` and `company.cbms_enabled` stay in the schema (unused, empty) because removing them needs a rebuild that buys nothing |
| D-042 | Table rebuilds use `PRAGMA foreign_keys = OFF` **outside** the transaction | Tested: `defer_foreign_keys = ON` inside the transaction fails with `SQLITE_CONSTRAINT_FOREIGNKEY` on `DROP TABLE`. `db/migrate.ts` implements this behind the `@rebuild` directive, with `@verify` row counts |
| D-043 | **`(app)/loading.tsx` removed.** Its Suspense boundary streamed a 200 before any guard ran, so `notFound()` gave a 404 body with a 200 status | Rules §1.11 needs a real 404. Measured 200 → 404 after removal. `NavProgress` still covers navigation feedback. Reasoning kept in `src/app/(app)/README-loading.md` |
| D-044 | Middleware does **not** enforce modules (contra Architecture §2.2) | Middleware is edge-only and D-005 keeps libSQL out of the edge runtime. Enforcement is `requireModule`/`requireModulePage` at every page, route and action — verified 200 → 404 → 200 across all 15 pharmacy routes |
| D-045 | **Rate limiting lives in our own database** (`rate_limits`), no third-party service | Owner asked for it without external dependencies. Fixed windows keyed by window index, so one upsert is the whole algorithm; swept by the nightly cron |
| D-046 | **`bill_line_batches` is read back by `rowid`, not `id`** | Ids are ULIDs, and two minted in the same millisecond sort backwards ~44% of the time (measured over 20,000 pairs). `ORDER BY id` was handing returned stock to the wrong batch and mis-costing COGS. This was the real cause of the "flaky phase-4 test" — it was never flakiness |
| D-047 | Accountant is enforced read-only by `canBill()`, not just by the role label | Every existing `role !== "admin"` branch meant "staff"; without an explicit guard the new third role would have silently inherited Staff's billing rights |
| D-048 | Clinic tables use **TEXT ULID primary keys**, and the id IS the client ULID — no separate `ulid` column | Matches `bills`, so an offline registration keeps one identity end to end (Phase 5). Architecture's INTEGER-key sketch would have needed a second column saying the same thing |
| D-049 | Files go to **Vercel Blob `access:'private'`**; with no token configured they go to a gitignored `.filestore` instead | The private mode exists in @vercel/blob 2.8. The local folder is a development convenience so the upload/serve path is testable without provisioning a store — it is never used when a token is present, and it is not a second production backend |
| D-050 | The visit vocabulary lives in **`lib/visit-types.ts`**, not in the repo | `lib/repos/*` is `server-only`, and the browser needs the same labels. Importing a value from a server-only module broke the build; types and labels now sit outside the repo layer |
| D-051 | `lib/age.ts` shifts a notional birth date back with the **day clamped to the month end** | Without the clamp, 29 Feb minus one year became 1 March, which delayed every later birthday and cost a whole year at the leap-day boundary. Caught by a test, fixed in the module |
| D-052 | "Files pending" currently lists **visits with no file attached** | The PRD defines it as billed services flagged "keeps a file". Services arrive in Phase 3; until then a visit with nothing attached is the honest stand-in, and the repo query narrows in Phase 3 |
| D-053 | The follow-up window runs from the last **paid** consultation, not from the last follow-up | `lastConsultationAd` ignores lines where `followup_applied = 1`. Otherwise one paid visit would chain free follow-ups indefinitely, each one restarting the clock |
| D-054 | Which service groups count as **consultations** is a flag on the group (`0010`), not the group's name | The doctor-share bases `pct_consult`/`fixed_consult` pay on consultations only, and the follow-up window is a consultation idea. Every group is renameable and a clinic may add "Emergency Consultation", so matching on the name would be a rule that quietly breaks the first time somebody edits a label |
| D-055 | A **public** Vercel Blob store is refused outright; files fall back to local disk and the checklist says why | The supplied token was valid but its store was created with public access, which hands out permanent world-readable URLs — exactly what a patient's lab report must never have (Rules §1.13). A store is created public or private once and for all, so this needs a new store, not a setting |
| D-056 | The server **refuses** a line claiming a follow-up discount the rule does not allow, but **accepts** a person deliberately charging the full rate inside the window | The first is a price nobody chose — stale catalog or worse. The second is a call somebody made at the counter, marked on the line with the magenta dot and audit-logged. Architecture §5.3 says the server wins; it does not say the server overrules a human being |
| D-057 | `bill_service_lines.partner_cost_paisa` stores the cost **per test**, not per line | The ledger multiplies by quantity. Storing the line total as well would double-count the moment anyone billed two of anything — which is exactly what the first draft did |
| D-058 | The outbox payload is built by an **exported, tested function** rather than inline | It is listed field by field so the queue's bookkeeping never reaches the server, and that shape silently dropped service lines and the patient when bills grew. `tests/outbox.test.ts` fails when a bill gains a field the payload does not carry |
| D-059 | Clinic reports filter on **AD dates**, like every other report | The range picker and the fiscal-year selector both produce AD bounds. One date basis is what makes a clinic report and a pharmacy report over the same period agree with each other; BS is still what people read |
| D-060 | A bill in a **closed year is refundable**, into the year that is open, carrying a reference to the original invoice | The closed year's figures must never move (D-029), but a patient standing at the counter is owed their money. The closed year keeps the sale; the open year carries the refund |
| D-061 | The dashboard trend computes **each series on its own, net of refunds** | It used to sum `bills.total_paisa`, which is gross, so subtracting a net service figure drew a medicine line reading Rs 509 beneath a tile reading Rs 9. Both halves are now netted the same way and the chart adds up to the tiles |
| D-062 | A doctor's share on a refunded line is scaled by **how much of the line was refunded** | A fully refunded consultation takes its whole share back; a partial refund takes back its share of it. The frozen `doctor_share_paisa` stays on the row either way, so nothing is rewritten |
| D-063 | On a screen narrower than 768px the menu **starts as icons only** | A 232px menu on a 390px phone leaves 158px for the day's takings. A phone's choice is not written to the width preference, so a desktop does not inherit it |
| D-064 | A patient registered offline is identified by a **client-minted ULID**, and the bill made for them carries their details inline | The two queues drain independently and either can land first. Whichever reaches the server creates the person under that id; the other finds them already there. Without the inline copy, a bill that overtook its registration would have nobody to belong to |
| D-065 | Two devices registering the same person offline **both land**, and are listed for review rather than merged | Both records are real and both may already have a bill against them. A household sharing one phone is ordinary, and two people can have one name — so the machine says what matches and a person decides |
| D-066 | **One retry loop drives both queues**, registrations first, and the status chip counts them together | What the counter needs to know is how much work has not left this machine, not which list it is on. Registrations go first only so the common case is tidy; nothing depends on the order |
| D-067 | After three failures an item **stops retrying in silence**: the counter says why and an Admin may take it out | A queue that retries forever without saying so is how a day's work disappears. Nothing is ever discarded without somebody choosing to |
| D-068 | Logging out clears the caches and **deliberately leaves the queues** | A bill or registration that has not reached the server is work nobody else has a copy of. Signing out is not a reason to throw it away |
| D-069 | The backup carries a **manifest** of patient files, not the bytes | A clinic's scans run to hundreds of megabytes and a backup nobody can download is not a backup. After a restore the owner is told how many files were found and how many were not |
| D-070 | The service worker **never caches a write, and never caches a patient file** | A cached "OK" would swallow a day's work, and a file must not sit in a browser cache on a shared counter machine after somebody signs out |
| D-071 | `lib/bs.ts` unwraps the converter's **CommonJS default** either way | Next's bundler hands back the constructor; a plain Node runner hands back the module object. Any script using BS dates died on `NepaliDate is not a constructor` |
| D-072 | Guide chapters are numbered **by position**, not by a number typed into each title | Inserting the clinic chapters in the middle produced two chapter sixes |
| D-073 | The **INSERT arity check** lives in `scripts/audit.mjs`, not in a code review | `saveCompany` shipped with fourteen columns against fifteen values and threw on every single call. Counting placeholders is something a person does badly and a machine does perfectly |
| D-074 | Every repo function a screen calls gets **at least one test that calls it** | The company profile was the one write path no test touched, and it was the one that was broken. Green tests measured what was covered, not what worked |
| D-075 | **Service groups are the department list.** There will not be a second list of departments | Groups already carry the services, their rates and their reports. A parallel department table would drift from them within a month, and then two screens would disagree about which department a test belongs to |
| D-076 | The outside-lab workflow stops at **Report received**. ClinicNP records that a report came back; it never records what the report says | The first install sends samples out and the partner laboratory issues the result. Storing values would make ClinicNP look like the authority on a number it did not measure. This is the same line Rules §2.2 draws around lab results, and it holds |
| D-077 | **Opening stock is not a purchase**, and will not be recorded as one | Entering the shelf as a fake purchase invents a supplier, an invoice number and a payable that nobody owes. `createBatchWithStock` already takes a null `purchaseId`; the gap is a screen, not a schema |
| D-078 | **The rack map and the free-text shelf note both stay**, and the item form shows whichever fits: the picker when racks are drawn, the note when they are not | Deleting the note would throw away what shops typed for years; showing both at once would give one question two answers. The note also remains the counter's fallback, so a shop that never draws a rack loses nothing |
| D-079 | **An item's shelf is saved by the item form**, not by a separate action, and validated by one shared `assertCellFits` | A second save button for a field on the same screen is a second thing to forget. Both writers — the form and the shelf inspector — go through the same check, so a rule added once holds everywhere |
| D-080 | **Racks ride in the offline catalog**, and `catalogVersion()` counts them | The counter has to name a shelf with the connection down, like everything else it does. Renaming a rack touches no item and no stock move, so without racks in the version string a counter would keep lighting up "Rack 1" after it became "Fridge" |
| D-081 | A rack cell is **all three columns or none**. A rack chosen with no row and column is **refused**, never quietly stored as no shelf | Half a cell is somebody who meant to finish and was interrupted. Dropping it silently loses their intent; the map then lights nothing and nobody knows why |
| D-082 | Shelf information is shown **at search**, not on the bill line | Search is the one second between hearing a name and walking to a shelf. Once the medicine is on the bill it has already been fetched, and a location on a printed bill tells the customer where the shop keeps its stock |
| D-083 | **`items` is a product catalogue, not a shop's copy of one.** Where a medicine is kept moved to `item_locations` (0013), and `items.rack` / `rack_id` / `rack_row` / `rack_col` were dropped | Vicks comes in a jar in every pharmacy in Nepal; which shelf it sits on is true in one shop. Mixing the two means a shared Nepali catalogue could never be imported or refreshed without trampling what each shop arranged. D-078 to D-081 stand, but on the new table |
| D-084 | **Selling rates have the same problem and are NOT being moved.** `item_units.selling_rate_paisa` is per-shop and stays where it is; the rule is that an import creates missing items and never overwrites a rate, a location or stock | Splitting rates off `item_units` would touch billing, returns, valuation, profit and the offline catalog for no benefit the import cannot get by simply not writing that column. Worth revisiting only if ClinicNP ever becomes multi-tenant |
| D-085 | **A shop floor holds racks, shelves and desks.** One table, one `kind` column, no behaviour attached to it | All three are a grid of places as far as the software is concerned. The distinction is for the person reading the map: a plan that says "Rack 3" while they are looking at the front desk is a plan they stop trusting. The day a desk needs its own rules it is a different feature, not a different label |
| D-086 | **No CHECK constraint on `racks.kind`**, and an unrecognised value reads as a rack | This project has twice rebuilt a table to widen a CHECK (0007 for stock_moves.reason, 0012 for the whole company table). A CHECK here would guard a column only a compiler-checked enum writes to, and would cost a rebuild the day somebody adds a fridge |
| D-087 | **Drawing the room is a setting; putting things in it is stock.** Settings to Shop layout draws furniture, Stock to Shelves places medicines | The owner's own words: location "is something I would like to Stocks". It is also the faster path, since a shop opening with two hundred items will not visit two hundred item-edit screens, and this screen keeps focus in the search box after each placement |
| D-088 | **Migrations are mine to run.** The owner's standing instruction, 2083-05-23: "Always Fix the Migrate Please". A schema change is not finished when the file is written, or when the code is committed; it is finished when production has run it and the screens have been loaded | Handing a migration over as a line in a report put production in front of a database it did not match. The person who wrote the migration is the one who knows what it does and what to check afterwards |
| D-089 | **`pnpm build` refuses to build against a database that has not run every migration**, and Vercel runs `pnpm build` | Discipline in a document did not survive one busy afternoon. A guard in the build cannot be forgotten. It fails only on positive evidence (it read `_migrations` and found a file missing) and skips on anything else, so it can never break a deploy for an unrelated reason |
| D-090 | **One bill format, on A4, with the shop's own letterhead as an image.** The `thermal` / `a5` / `a4_half` choice is gone from Settings and `InvoiceA4` is what every bill renders | The owner said three times that the printer is a normal A4 office printer, and the software defaulted to an 80mm thermal roll — `a4_half` was selectable and still printed a receipt. A format setting is a thing that gets set wrong once and then prints wrong for a year. The narrow slips (lab dispatch, OPD, return, stock-out) keep their column: they are internal paperwork to be cut out and clipped to something, not bills |
| D-091 | **The letterhead is an image stored in `company.logo_url` as a data URL**, resized in the browser to fit ~220 KB — not a file path, and not a blob fetched at print time | Every shop already has a letterhead it is happy with; re-typing it into six fields gets a bill that looks like the software rather than the shop. A file on one PC's disk is not on the tablet, is gone after a reinstall and is not in the backup. A data URL travels with the company profile, is cached with it, is backed up with it, and is already in the page before anybody presses Print — which matters because a pharmacy prints most often with the internet down. PAN and DDA stay as text behind the image: they are what make it a tax invoice, and an image cannot be relied on to carry a number somebody has to read back |
| D-092 | **An imported medicine with no price cannot be billed.** The counter refuses it and says "No price yet"; Items to Set prices is where it stops being unpriced | Brand names are public and a shop's prices are not, so a catalogue arrives unpriced and that is the correct state, not an error. But a zero rate reaching a bill is a real bill with Rs 0 on it. Refusing at the counter and giving one screen to clear the condition is cheaper than either inventing prices or blocking the import |
| D-093 | **The item importer only ever creates.** A brand name already present is skipped whole — never re-priced, never re-shaped, never moved off its shelf — and it shows before it writes | This is D-084 made operational. An import that overwrites is an import nobody dares run twice, and the one thing it must survive is being re-run with ten more rows on the end |
| D-094 | **A laboratory stage is four timestamps, not a status column.** `collected_at`, `dispatched_at`, `report_received_at`, `report_given_at` (0016); the stage is derived from which of them are stamped | A status says where something is; a timestamp says where it is *and* when it got there, which is the half you need when a sample has gone missing and the question is who had it last. Deriving the stage means it cannot disagree with itself |
| D-095 | **Saving a bill no longer means the sample has gone.** `bills.ts` used to stamp `dispatched_at` for any line with a lab partner; it now writes null, and dispatch is a click on Laboratory to Send | Ordering a test is not drawing a sample, and drawing one is not sending it. The old behaviour made the first two stages unreachable and would have shown every new test as already at the laboratory. The stage conditions are still written to survive a line dispatched without ever having been collected, because those old rows exist |
| D-096 | **`outsourced` is what puts a test in the laboratory queue** — not `keeps_file`, which is gone from every screen and replaced by `services.sample_type` | `outsourced` already means "this goes to somebody else", and a second flag beside it would let the two disagree. `keeps_file` existed to drive a files-pending list that the pipeline replaces. The column stays in the table, unread |
| D-097 | **ClinicNP still records that a report came back, never what it said** | Unchanged from the original brief, and worth restating now that there is a screen called "Report in": the outside laboratory issues the result, and software that stores a number it did not measure starts looking like the authority on it |
| D-098 | **The shop floor is a room measured in centimetres, not a grid of rack-widths** (0017). `pos_x` / `pos_y` and the `UNIQUE (pos_x, pos_y)` index are gone; furniture carries `x_cm`, `y_cm`, `width_cm`, `depth_cm` and a quarter-turn `rotation` | A pharmacy is a long counter, a tall rack against the back wall, a fridge in the corner and a shelf tucked in a gap. None of that fits on a chessboard of identical squares, and the unique index meant two pieces could never share a square even when one was a third the size of the other. Centimetres because that is what somebody measuring a shop with a tape has; integers because a floor plan does not need half a millimetre |
| D-099 | **Two pieces of furniture may now stand in the same place.** Overlap is drawn on the plan, never refused by the database | A shelf tucked under a counter is a real arrangement, and a planner that would not store it would be lying about the room. The warning belongs where somebody can see it and judge it |
| D-100 | **The floor planner is hand-built SVG, with no canvas library** | Konva, Fabric and the rest are built for thousands of shapes and draw to a `<canvas>`, which is one opaque element to the keyboard and to a screen reader — and every screen here has to pass `scripts/a11y.mjs`. A pharmacy has twenty pieces of furniture, not twenty thousand. Every piece is a real SVG node that can be tabbed to, nudged with the arrow keys and read aloud; the theme colours come from the same tokens as the rest of the app; and it adds nothing to the bundle |
| D-101 | **A drag saves geometry and nothing else.** `moveRacks` can touch position, size and rotation, and has no way to reach a name, a kind, or the grid of shelves inside a piece | The planner writes on every drop, so it must be the narrowest write in the app. Moving a rack across the room must never be able to strand a medicine on a shelf number that stopped existing, and the way to be certain is for the move to have no way of changing shelf numbers. It is also not audited per drag: a floor plan is moved dozens of times in one sitting, and an audit log full of "rack moved 5 cm" is an audit log nobody reads |
| D-102 | **The letterhead carries PAN and DDA; the bill does not repeat them.** The registration strip prints only when no header image is set | D-091 kept them as text on the grounds that an image cannot be relied on to carry a number. The owner's letterhead does carry them, so the strip was printing the same two numbers twice. A shop without an image still needs them somewhere, which is what the fallback is for |
| D-103 | **Nothing after the total but the shop's own footer line, left aligned.** No signature blocks, no "billed by" | Nobody signs a pharmacy counter bill. Two ruled lines at the foot of every sheet are a form asking to be filled in that never is, and they push a short bill down the page for nothing |
| D-104 | **`--keep-setup` is the go-live reset.** It deletes bills, patients, visits and the audit trail, and keeps the item catalogue, shelves, shop layout, services, doctors, laboratories, suppliers, logins and company details | A catalogue of five hundred medicines is not sample data. `--keep-access` was written for a shop that had typed its own name into Settings; by the time a shop is ready to trade it has also typed its catalogue, drawn its room and listed its tests, and none of that is a transaction |
| D-105 | **The first price a medicine is sold at becomes its price — once.** A unit whose `selling_rate_paisa` is still 0 takes the rate typed on the bill; every later bill prices that line for itself and leaves the shop's price list alone | 478 medicines arrived unpriced, and making somebody stop and open Items the first time each one is asked for is how a counter ends up not being used. The "once" is enforced as `UPDATE ... WHERE selling_rate_paisa = 0`, not by reading first: the second sale's update matches no row, and two tills selling the same new medicine in the same second cannot both win. Only the unit actually sold is priced — a strip at Rs 18 does not make a tablet Rs 1.80, because shops round loose sales up, and a derived price is a made-up price. The counter refuses to save a line still at zero, since a zero would otherwise become the price for good. It is the selling rate, never cost, and it is written to the audit log with the name of whoever set it |

| D-106 | **The settings preview of the bill is drawn by hand, and is therefore a liability.** It lives in `components/app/company-form.tsx` and must be changed by hand whenever `components/print/invoice-a4.tsx` changes | Rendering the real bill there would need a whole saved bill — lines, batches, totals, a fiscal year — which the settings screen does not have and should not fetch. So it is a picture of the bill rather than the bill. It fell out of date the same day the bill lost its PAN band, and sat there showing `PAN: —` on the one screen whose entire job is to say what will come out of the printer. There is now a comment on it saying so. If it drifts a second time, the answer is to delete it rather than to keep two things in step by memory |
| D-107 | **Never repeat back what an error object said.** Only text written for a screen may reach one; recognise your own errors by type and use your own wording for everything else | The offline queues wrote `HTTP ${status}` and `err.message` into `lastError`, which `components/pos/stuck-queue.tsx` prints verbatim on a counter screen — so a dropped connection showed a shopkeeper `TypeError: Failed to fetch`, and a server fault showed `HTTP 500`. Both now say what happened in a sentence. `ImageProblem` in `lib/logo-image.ts` is the pattern to copy: a named error class for messages authored for a user, and a fallback sentence for anything the browser threw on its own |
| D-108 | **The sign-in screen is the only place the maker is named.** `lib/vendor.ts` holds the company name and the support numbers, and nothing behind the login imports it | Everything past the login belongs to the clinic — their name on the bill, their letterhead, their stock. A maker's badge in the corner of a counter screen is the maker talking over the shopkeeper all day. The sign-in screen is the honest exception: nobody is working yet, and it is the screen somebody is looking at when they cannot get in, which is exactly when a support number stored anywhere else is no use |
| D-109 | **What the sign-in screen advertises is filtered by the modules that are switched on**, and it never lists more than five things | It is the only screen in the product that makes a claim, which makes it the only one that can lie. A pharmacy-only install must not be told about patients and laboratory samples: those pages 404 for it (D-030), so the first thing a new user would learn is that the software describes itself wrongly. Everything is claimed in the present tense because everything listed is already built. Pinned by `tests/login-screen.test.ts` |
| D-110 | **"Keeps working offline" outranks "Nepali dates" for the last of the five slots** | A clinic with a pharmacy fills four slots before either of them, so the ordering has to earn the last place rather than let one fall off the end. Bikram Sambat dates are table stakes for anything sold in Nepal; billing through a power cut is the claim nothing else on the shelf makes. Caught by the test, not by looking — the first version silently dropped the offline line on exactly the install this was written for |
| D-111 | **The installed-app icons are derived from `favicon.png` by `scripts/make-icons.mjs`, never hand-cropped** | Four sizes kept in step by hand drift, and the drift is invisible until somebody installs the app. There is no image library in this project and adding one for a job that runs about once a year is not worth it, so it resizes in the Playwright browser that is already here for the accessibility gate. Two of the four are not obvious: the maskable icon gets a solid navy tile with the mark inset 12%, because Android may crop everything outside the middle 80%; and `apple-touch-icon.png` is opaque, because iOS composites a transparent home-screen icon onto black and would put black corners around the disc |
| D-112 | **Vendor names and build vocabulary are banned on screen, and `pnpm sweep` enforces it** — Turso, Vercel, IndexedDB, the service worker, and migration, schema, deploy, JSON, timestamp | "Could not reach the database" and "Turso is unavailable" are the same unhelpful sentence, and the second is worse, because it sounds like the shopkeeper's fault for not knowing what a Turso is. The sweep now reports which kind of word it found. `sweep-ok` stays the escape hatch for a genuine non-screen use — a file extension, a URL pattern |
| D-113 | **Help text says what to do, never why the screen was built that way** | Rules §1b, and the reason it exists: the owner read "There is one bill format — the header image is the only thing that changes how it looks" on their settings screen and asked what it was doing there. It is a note to another programmer wearing a user's clothes. If a sentence would only make sense to somebody who had considered the alternative, it belongs in a code comment. This cannot be grepped for; it is review's job, and the whole product was read through once in C-013 looking for it |
| D-114 | **The sign-in form comes first on a phone, above the brand panel** (`order-1 lg:order-2`) | Somebody opening this on the shop's tablet wants the password box, not the sales pitch. The first version stacked the panel on top and put five features and a support block between the top of the page and the username field. The pitch is still there, underneath, where somebody idly waiting will find it |

| D-115 | **Booked consultations are built, overturning Rules §2.4's "no appointments, no scheduling"** | The rule was written to stop the product drifting into a hospital information system. The owner asked for this one directly and specifically: a doctor's name, a patient, a date and a time, and the doctor told. That is a diary, not a scheduling engine, and the first install was keeping it on paper on one desk. The rest of §2.4 is untouched and now says so explicitly — no SMS, no patient portal, no patient-facing booking, no recurring bookings, no queue numbers, no calendar sync |
| D-116 | **A booking is a separate row from a visit, and never becomes one automatically** | A visit is the record of an encounter that happened; a booking is an arrangement that may be cancelled, missed, or never turned up for. Writing a visit at booking time would put people who never came into the day's counts, the doctor's share and every clinic report. `appointments.visit_id` is set only when somebody actually walks in |
| D-117 | **Time of day is stored as `HH:MM` text beside the date, not as one combined moment** | A clinic books "Thursday at 2" in local time and always will. A combined moment forces a zone on a fact that has none, and the pair sorts correctly as text, which is all these lists ever ask of it. Both dates are kept as usual: `date_ad` for arithmetic and range reads, `date_bs` for what is shown (Rules §1.5) |
| D-118 | **Back to back is not a clash** | The overlap test is strictly `aStart < bEnd && bStart < aEnd`, so a 2:00 that runs fifteen minutes and a 2:15 are two consecutive patients, not a double booking. Getting this wrong in the other direction would have the software refuse the way every clinic in the country actually runs its afternoon. Pinned by `tests/appointment-types.test.ts` |
| D-119 | **A cancelled booking gives its time back; a called-off one still shows on the day** | Only `booked` and `arrived` occupy a slot. The row is never deleted — a consultation cancelled by mistake has to be visible, with its reason, or the front desk cannot tell "nobody booked" from "somebody unbooked them" |
| D-120 | **The booking is saved first and the doctor is told afterwards, best-effort** | A mail service having a bad afternoon must never be why the front desk has to ask a patient to ring back. `notify.ts` throws at nobody: every attempt is written to `alerts_sent` as sent, failed or off, and the screen says in one plain line what actually reached the doctor rather than claiming success |
| D-121 | **`web-push` is the one new dependency; email is one `fetch` and no dependency at all** | Alert delivery is ECDH plus HKDF plus AES-GCM against RFC 8291 and a signed token per delivery service — well over the ~50 lines Rules §3 says to hand-roll, and the wrong place to be clever. Sending email through Resend is a single POST with a key on it, so `lib/email.ts` calls it directly rather than adding a package that wraps one call. `web-push` is in `serverExternalPackages` |
| D-122 | **The two alert keys are configuration, generated once, never rotated** | Every phone that has switched alerts on is registered against the public half. A new pair silences all of them, with no error anywhere and nothing on any screen to show for it — the doctor simply stops being told. `pnpm alert-keys` prints a pair and says so; nothing in the app generates them at runtime |
| D-123 | **The Doctor role gets its own route tree (`/my`), not a narrowed back office** | A doctor holds a phone between patients. One column, thumb-height controls, a bar at the bottom. `requireBackOfficeUser()` sends a doctor to `/my/schedule` from every back-office page, and a Doctor sign-in never appears in counter quick-switch: it belongs to one person on their own phone, not to the shared machine |
| D-124 | **A Doctor sign-in with no doctor attached is told so, rather than shown an empty list** | An empty list looks like a quiet day. A doctor would sit through an afternoon of patients believing nobody had been booked. `/my/not-linked` says what is wrong and who can fix it |
| D-125 | **There is a "send a test alert" button, and it is not a nicety** | Turning alerts on succeeds on every phone, including the ones where nothing will ever arrive — a private window, a browser that never installs the app, a phone that has quietly withdrawn permission. Without a button that makes one appear, the first time anybody finds out is the morning a patient is waiting |

| D-126 | **Dues from a closed year are still collected — into the open year, and the old bill is never written to** | A patient pays in Shrawan for medicine taken in Ashar; refusing the money would be absurd, and writing `credit_settled_at` onto a closed year's bill is exactly what Rules §1.12 forbids. D-060 already solved this for refunds: the money lands where it arrived, referencing the old bill. So "paid" is derived from `due_payments`, not stamped on the bill, and the old whole-bill "Mark paid" is retired |
| D-127 | **A bill on dues must say who owes it** — a registered patient with the Clinic module on, a typed name without it — **but only a bill carrying `paidNowPaisa` is held to it** | The owner asked for dues bills to carry the patient's details "similar to service bills". Every counter since 0019 sends `paidNowPaisa`; a credit bill already queued on a counter before the deploy does not, and refusing it would strand it in a queue nobody can edit, which loses a sale. Those land as before and show on Dues as "No name on the bill" |
| D-128 | **What a bill owes is derived, never stored; payments are voided, never deleted** | A stored balance is a second copy of the truth that the first return, refund or undo would leave behind. One formula (`balanceDue` + `OWED_AT_SALE_SQL`) feeds every screen. A payment typed wrongly has to be correctable, so Admin can Undo — but the row stays, marked void, because a day already closed must still show what was entered and taken back. Undo is refused in a closed year |
| D-129 | **A credit bill with `due_paisa = 0` reads as owing its whole total** | New code cannot write that combination (`splitAtSale` turns a fully-paid dues bill into a cash/QR bill). It only arises from pre-0019 code running between the migration and the deploy, or from a pre-0019 backup — both from when credit meant nothing was paid. Found while planning the production run: without this, a "Credit" bill made in that window would have read as paid and the debt would have vanished. Replaced a restore-time fix-up with one read-side rule |
| D-130 | **'credit' stays the stored method; "Dues" is the word on screen** | Widening `bills.payment_method`'s CHECK means rebuilding the hottest table, with every foreign key into it, for a label. 'credit' already meant "not paid at the counter"; part payment is `due_paisa` < total plus `paid_now_method`. Day close splits a dues bill's paid part into Cash/QR, so the three method figures still add up to gross sales |
| D-131 | **One payment is one person's, clears their oldest bill first, and is idempotent on a receipt id the screen mints** | A person settling up asks what they owe in total, not per bill, and a shop clears the oldest debt first by hand. The receipt id makes a double press or a retry record once; `UNIQUE (receipt_id, bill_id)` makes even two racing presses land once. Mixing two people's bills in one receipt is refused |
| D-132 | **A return on a bill still owing comes off the debt first** (`sale_returns.against_due_paisa`) | Handing somebody cash for goods they have not finished paying for is wrong, and leaving the debt at its old figure would chase them for medicine they gave back. The day close subtracts only what was actually handed back from expected cash |
| D-133 | **Dues is its own sidebar item, beside Bills, outside both module groups** | The owner offered "a tab under a related one, or a new one". It is used daily by the front desk, spans medicine and services, and a button inside Bills (the old "Credit bills") was where nobody looked. `/bills/credit` redirects to `/dues`; the reports hub card points there too |
| D-134 | **Anyone who can bill can take a dues payment; only the owner can undo one** | Taking money is counter work — the old Admin-only "Mark paid" meant staff could not record a patient paying. Recording a receipt only adds money the drawer should hold, so it is not the fraud path; removing one is, so Undo is Admin-only and audited. The Accountant sees Dues read-only |
| D-135 | **A percentage bill discount is of the bill as it stands, recomputed as it changes, and sent as rupees; the rupees/percent choice carries to the next bill** | "10%" that froze at the moment it was typed would be wrong the moment a strip was added. The server and the printed bill only ever see the rupee figure, exactly as before, so nothing downstream changed. A counter that discounts in percent does so all day; making them switch every bill is friction for nothing |
| D-136 | **A cancelled bill takes its dues payments out of the day close too** | Cancelling has always taken a bill's money out of its day. Money paid back against it is part of that; the cancel dialog tells the owner to hand it back, and the day close now agrees with the drawer after they do |
| D-137 | **Every date box can show Nepali or English; everything behind it stays BS** — `company.date_calendar` (0020) picks the calendar a box opens in and writes its date in; a switch inside the box flips it for one pick | Packs and supplier bills print expiry in English, so every expiry was converted in somebody's head. The owner first asked for the choice in Settings (scope chosen: every date box), then for a toggle inside the popup as well. Keeping the box's contract as BS text in, BS text out means no server code, stored date, report or printed bill changed. Date of birth is not a date box — it is typed, in English, as before, and BS cannot represent anyone born before 1943 |
| D-138 | **Backups are kept in the private Blob store, or not at all — and never a row that claims otherwise** | The nightly job and the year close had been recording a size and discarding the backup since Phase 5. A public store is refused for patient data (D-055) and a Vercel server's disk is read-only, so the only honest home is a private store (GA 30 June 2026, supported by the installed SDK). The existing `backups.blob_url` holds the kept copy's key, so no migration; old size-only rows stay as the record. Copies are gzipped; the newest 30 nightly and 20 manual are kept, year-end copies for good. Downloads are streamed past Vercel's 4.5 MB response limit |
| D-139 | **The manufacture date on a purchase line is optional; if given, it must not be after the expiry** | Owner request. 22 of production's 24 batches already had none (opening stock never required it). Batch and expiry stay required — they drive sell-oldest-first and the expiry warnings; the manufacture date drives nothing |
| D-140 | **Closing a year needs a real backup: kept by the wizard, or downloaded within the last day** | The wizard's "a backup was taken first" named a file that did not exist. With private storage it keeps one and refuses to close if that fails; without it a year close is irreversible and the admin's own download is the only way back, so one from the last 24 hours is required, with a link in the dialog |
| D-141 | **Batch number and expiry are mandatory on every medicine line of a printed bill** — each batch the line was sold from, each with its own expiry; the counter refuses to save a line that cannot print both | Owner requirement ("It is mandatory"). The bill already had the columns, filled from the counter's FEFO preview and from `bill_line_batches` on a reprint, but a missing batch would have printed "—" without complaint. `lib/print-batches.ts` decides what prints and returns nothing when a batch number or expiry is missing, the counter refuses with the medicine's name, and the bill renders one batch per line in both cells so two batches read as two pairs. Expiry stays a BS date like the rest of the bill |
| D-142 | **The expiry on a bill prints as the English month and year, `MM/YYYY`** — 30 December 2026 → `12/2026`; supersedes D-141's "BS like the rest of the bill" | Owner decision. The pack prints "EXP 12/2026", and the person checking a bill against a pack reads the two side by side; a BS day date makes them convert. The day is dropped because packs do not carry one. Read straight from the stored AD date text, so no conversion or time zone can shift the month. Only the printed bill changes: the bill page on screen, the stock screens and the stock-out note keep their BS dates |
| D-143 | **A purchase carries the supplier's own totals block: a discount on the whole bill, and a rounding line** (`0021`), with VAT charged after the discount and the batch cost left at the line's rate | Every real invoice the owner sent ends this way — "LESS DISCOUNT 480.61 / ROUNDING 0.43 / NET TOTAL", "10% Discount", "Discount 0% + Trade Discount 0% + Taxable + VAT". Without somewhere to put them a purchase could not add up to the paper it was copied from, and the supplier's ledger would be wrong by the discount. `discount_paisa` keeps its old meaning (the line discounts) so nothing recorded before reads differently; the new figure is capped at what is left, because a mistyped discount that made a payable negative would flow straight into the ledger. The batch cost stays the line rate: the discount belongs to the invoice, not to one medicine — revisit only if profit-by-item needs landed cost |
| D-144 | **An invoice photo is read and thrown away; nothing is kept with the purchase** | The owner's instruction. It also keeps the feature out of the storage question entirely: no private store needed for it, nothing to back up, nothing to delete later |
| D-145 | **The invoice reader fills the purchase form and nothing else: it never saves, never picks the supplier, and leaves a box empty rather than guessing at it** | The owner's own description of how it should work — the photo fills the fields, the person tallies against the paper, amends, and only then records the purchase. So the reader writes to the same form the counter has always used, behind the same checks, and the Save button stays where it was. It does not touch the supplier: a name on a bill is not a supplier record, and the wrong one puts money on the wrong ledger. It fills no medicine it is not sure of, because a wrong medicine on a purchase is wrong stock, and it flags what it is unsure of instead — a row whose arithmetic does not close, a name it could not find, and the bill's own net total against what the lines come to |
| D-146 | **The model, the WebAssembly runtime and OpenCV are served by this app, not by a CDN** | The clinic's line is not reliable, and the moment somebody presses "Fill from a photo" is the worst moment to be waiting on somebody else's server — or to discover it is blocked. The model (~6 MB) is committed under `public/ocr/`; the runtime is copied out of node_modules into `public/ort/` at install and build time, so a 14 MB binary is not carried in git. `onnxruntime-web` is aliased to its wasm-only build, which avoids serving a 28 MB WebGPU runtime the reader never asks for |
| D-147 | **A photographed page is straightened before it is read** | Measured, not assumed: the same invoice photographed flat gave back all 12 of its rows and photographed at an angle gave back 1. OpenCV finds the sheet of paper and warps its corners square first. It costs a 13 MB lazy chunk, fetched once and cached, which is the price of the feature working on a photo taken by hand rather than on a scan |
| D-148 | **F2 starts a new bill by holding the one on screen, never by throwing it away** | The sheet always promised "F2 Start a new bill" and the key only moved the cursor, and outside the counter it did nothing at all. Starting fresh has to clear the counter, and the only safe way to clear a bill somebody may still want is to park it: F2 holds it (with the same tray limit as F7) and says so. Elsewhere in the back office F2 opens the counter, for Admin and Staff only — an Accountant has no counter |
| D-149 | **Resuming a held bill brings back its services and its patient, and swaps with a bill already on screen** | Resume restored the medicines and the typed name only: a held clinic bill came back without its consultation, and the bill on screen was overwritten without a word. Held bills now carry the attached patient as the patient bar showed them (`HeldBill.attachedPatient`, optional — older held bills come back with the name and a prompt to attach again), and resuming over a bill holds that one first. The chosen bill leaves the tray before the other goes in, so the swap never hits the tray limit |
| D-150 | **A selling price typed on a purchase line becomes the item's price, with every other pack worked out from it in proportion; left as it was, it changes nothing** | Owner's decision (C-024). Prices live on the item, one per pack, not on the batch, so a price on the purchase can only mean the item's price. Scaling the other packs keeps Box / Strip / Tablet from contradicting each other (the Pricing screen refuses a bigger pack that costs less). A price left as pre-filled writes nothing, so a strip the shop priced by hand above the box rate is never flattened by a purchase that did not touch it. Written in the same batch as the purchase, checked against the server's prices, logged as `items.pricing` with the purchase number. Two lines of one item with two different prices are refused |
| D-151 | **The margin shown is on the selling price, against what one unit really cost** | Owner's decision: (selling − cost) ÷ selling, the way a distributor quotes a retailer's margin. The cost counts the bonus units and the line discount in (`effectiveUnitCostPaisa`), because 10 at Rs 112 with 2 free is Rs 93 a unit, and a margin on the printed rate would overstate it |
| D-152 | **Paying a supplier at the time of purchase is an ordinary supplier payment, not a new kind of record** | `supplier_payments` already held every payment and the ledger already netted them off; what was missing was a way to say "part of this bill was paid today". The purchase form records it in the same batch as the purchase, dated with it, noted `Paid with purchase PI-…`, and never more than the bill. No migration. A purchase saved without it is owed in full, exactly as before. Later payments stay on the supplier's page. Laboratories already had the same arrangement on the Lab partner statement |
| D-153 | **A new purchase line's expiry starts four years from today** | Owner's instruction: it is to be changed to what the pack says, and starting near the real year saves paging through the calendar. Worked out on the English calendar and converted, since BS months differ in length from year to year. Lines filled from a photo keep the expiry the bill printed, and stay empty where the bill has none (the owner's earlier rule, D-145) |
| D-154 | **The invoice reader reads every photo at 1,800 px on the long side, and turns a photo it can read nothing from** | Measured on the Sohan bill: the WhatsApp-sized copy read 13 of 13 rows, the same bill at full camera size 10 to 11, and the same bill on its side 0 — which is what "Fill from a photo got nothing" looks like. Large photos are now scaled down as small ones were already scaled up. A read that finds no rows is tried again a quarter-turn each way and upside down, keeping the best; a photo taken the right way up is still read once |
| D-155 | **The side menu lays its items in two columns, and gains Payables** | Owner's design (C-025): Dashboard and New bill keep a full row each, every group after them is two columns, and Bills / Dues / Payables / Reports / Settings sit under a rule. The menu is 264 px wide open (was 232) so no label is cut short; folded to icons it is one column as before. Payables (Admin only) lists what is owed to each supplier and each outside laboratory, read from the supplier ledger and the laboratory statement so the figures cannot drift from theirs, with each row linking to where a payment is recorded. Each half shows only with its module on |
| D-156 | **The manufacture and expiry boxes on Opening stock and Purchases take a typed date, read as English (AD) the way packs print it; a month with no day is the first day for a manufacture date and the last day for an expiry** | Owner's request (C-026): "Nov 29" is 30 Nov 2029 on an expiry and 1 Nov 2029 on a manufacture date — the owner chose first-of-month for mfg when asked. English only, also chosen when asked: Nepali month names are not read. Accepted: `Nov 29`, `Nov 2029`, `11/29`, `11/2029`, `2029-11`, and full dates `30 Nov 2029`, `Nov 30 2029`, `30/11/2029`, `2029-11-30`; numbers alone are day/month/year. Refused, with a reason under the box, never guessed: a day with no year (`29 Nov`), a day the month lacks, a four-digit year from 2035 to 2100 (a Nepali year by habit — the calendar ends about March 2034 AD anyway). A refused entry puts the box back to the date it had, so the box always shows what will be saved. The calendar icon still opens the picker, and the result is BS text exactly as before (`lib/date-typing.ts`, `typeMonthAs` on `DatePickerBS`). Every other date box is unchanged |
| D-157 | **The medicine on Opening stock and Purchases is chosen from one box that is both a list and a search** | Owner's request: a dropdown of 938 names cannot be used. Click or ↓ opens the whole list (alphabetical, 300 drawn, "keep typing" beyond that); typing narrows it, ranked like the counter — brand starts-with, then a word in the brand, then the generic, then contains, then every typed word anywhere. Enter or a click chooses; leaving the box chooses only an exact name or a sole match. Text that matches nothing chosen **empties the medicine and turns the box red** rather than keeping the old one — with rows copied from the row above, keeping it would save the wrong medicine silently. Esc puts back what was there (`components/app/item-picker.tsx`, `lib/item-search.ts`) |
| D-158 | **On Opening stock, Add another medicine copies the whole row above — medicine, unit, batch, both dates, quantity and cost — and Save refuses two rows with the same medicine and batch** | Owner's request; "everything" chosen over "all but the medicine" when asked. The cursor lands in the new row's medicine box with the name selected, so typing replaces it. Because a copied row left unchanged would put one batch on the shelf twice, Save names both rows and refuses. A row counts as used once it has a medicine, batch or date (quantity and cost start filled, so they say nothing); a used row with no medicine is refused instead of being skipped silently, as the old form did. Messages number rows as the screen does ("Medicine 3"). Purchases' Add line still adds a blank line |
| D-159 | **Rows of the same medicine and batch in different units are one batch: the strips and the loose tablets left over are added together. This replaces D-158's refusal of a repeated batch** | Owner's correction (C-026): the point of copying a row with the same batch is to enter the remaining loose tablets after the full strips, and D-158 refused exactly that. `groupOpeningRows` (`lib/opening-batches.ts`) groups rows by medicine + batch number (case and end spaces ignored) on the server before anything is written: base quantities are summed, and the cost per base unit is the rows' total cost ÷ their total base units, so each row counts at what was typed for its own unit (one row gives exactly what `openingLineToBase` gave before). One `batches` row and one `opening` stock move per batch. Still refused, by the form and the server alike: the **same unit twice** in one batch (a copy left unchanged would double the count) and **different expiry or manufacture dates** within one batch. The toast says when rows were combined ("4 rows as 2 batches"). Only rows saved together are combined; a batch saved again on a later day becomes a second batch with the same number, as a second purchase of one batch already does |
| D-160 | **A one-off stock spreadsheet is read the way the owner wrote it: names and batch numbers exactly as on the box; an expiry with no day is the last day of the month** | Owner's instructions (C-027). "october 2029, 39" and "June, 2028, 22" are the last of that month; the trailing number was the owner's own spacing fix and is ignored. In a sheet Excel had re-typed, "27-Jul" was the owner's "Jul 27" and means July 2027 (confirmed by the owner's own 2 Nov entries of the same batches). Batch text keeps its case; only stray `<` `>` are dropped, as the owner did on screen ("<032" → "032"), and spelt-out batches ("Zero Two (02)") become their digits. A name that differs from the catalogue only in spelling goes into the existing item (J.B. OIL 50 ML for Johnson's Baby Oil 50ml); a name the catalogue does not have ("Vastlina Original") becomes a new item under that name, never a guess at another brand |
| D-161 | **Stock for a batch already on the shelf is added to it, not refused and not replaced** | Owner: "If previous was 4 and Excel lists another 4, make it 8." The batch's received and remaining both rise and an `opening` stock move records the addition; the existing expiry is kept when the sheet disagrees (Protek PK-850: kept Jun 2028 over the sheet's Jan 2028, owner's choice). Rows of one batch on one sheet are added together. A batch number that differs even by a digit is its own batch (owner: "typed as shown on the box") |
| D-162 | **No batch number is entered as "-"; no expiry is today + 4 years** | Owner's choice for tissue, floss, ear buds, aspirators and the like: the app requires both, and these products have neither. Today + 4 years mirrors the purchase default (D-153); a bill prints that month for them |
| D-163 | **An item's units are fixed only when nothing has ever used it; stock entered in a wrong unit is left as entered unless the owner says otherwise** | C-027: six items with Tablet/Strip/Box units that are bottles, jars, boxes or packets (GLYCERIN 110 GM, GLYCERINE 50 GM, BABYRUB VICKS, SUGAR FREE GOLD 300+10PELLETS, SENSODYNE TOOTH BRUSH 2+1, POCKET TISSUE) had no batch, sale, purchase, adjustment or price, so their units were replaced. CLOBEN-G already had stock entered in Box, so changing its units would have turned 1 box into 100 tubes; it was left, and the sheet's count added in Box like the owner's entry. The owner declined to correct the 100× entries (see Known issues) |
| D-164 | KAHC's pharmacy catalogue is the first install's item list without its prices, reorder levels or stock | The owner's instruction (2083-08-03): items and pack units only, reorder levels all 0. A price or a reorder level is a fact about one shop, not about a medicine. |

| D-165 | **Custom roles replace the four fixed ones (0022).** A role is a name plus permission keys (`lib/permissions.ts`); `admin` (everything, always) and `doctor` (own consultations only) are fixed ids; Front desk, Pharmacist, Lab technician, Pathologist and Accountant are editable starting points | Owner, 2083-08-03: several users with several access permissions. Permissions are read from the database on every request (`getRequestUser`, cached per render) — the sign-in cookie carries only the user id — so a role change or a switched-off account applies on the next click. |
| D-166 | **The PIN quick-switch is gone.** Username and password only; to change who is at a screen, sign out and back in. `users.pin_hash` and `users.can_edit_rate` dropped; changing a price at the counter is the `counter.change_rate` permission | Owner, 2083-08-03. |
| D-167 | **The product is ClinicNP whatever is switched on**, and there is a third module, Laboratory (`company.module_lab`, 0023). Patients belong to Clinic **or** Laboratory (`PATIENT_MODULES`, `requireAnyModule`) | Owner, 2083-08-03. Retires D-025's derived "Faarma". |
| D-168 | **The lab report opens from a short public link on the bill** (`/r/<10 characters>`, `lab-token.ts`), with no sign-in and no phone check, and only once at least one test is approved **and the bill owes nothing** | Owner, 2083-08-03. An explicit exception to Rules §1.13: the code is unguessable (57^10), printed only on the patient's own bill, rate-limited per address (`LAB_REPORT_VIEW`), never indexed, and every opening is logged in `lab_report_views` without names. The counter mints the code so an offline bill still prints its QR; the server keeps it if well-formed and unused. |
| D-169 | **A lab order is one per bill**, opened inside `ingestBill`'s transaction; profiles expand to one row per test, one sample per sample type, one result per test. Order status is always re-derived from samples and results (`deriveOrderStatus`) | Keeps the bill and the order landing together or not at all, and keeps a stored status from ever saying something untrue. |
| D-170 | **Lab tests and profiles own a row in `services`**; their price lives there. Ranges and flags are copied onto each value when entered, resolved for the patient's sex and age (`lab-flags.ts` overrides) | The counter, dues, returns and reports needed nothing new; a report always shows the range in force when it was validated. The earlier product stored sex/age ranges but never applied them. |
| D-171 | **Report letterhead and signatures are small data URLs in the database**, like `company.logo_url` | They print on every report, so they are not secrets, and the patient's public page needs no file route. Patient files still go only to the private store (Rules §1.13). |
| D-172 | **Libraries added: `qrcode`** (QR on bill and report; lazy-loaded at the counter), **`bwip-js`** (Code 128 on labels and reports), **`pagedjs`** (paginated report with letterhead, signatures and page numbers on every page; the plain table version shows if it fails) | Rules §3 asks for a line each. A QR encoder and a paginator are well over the "write it by hand" threshold. |
| D-173 | **Send-out tracking moved from `/lab` to `/sendout`** ("Sent out" in the menu, `lab.sendout`); in-house work is `/lab` (Lab module) | KAHC runs its own laboratory and also sends some samples out (owner, 2083-08-03). |
| D-174 | **The books are read from the documents, not posted into a second table.** `repos/ledger.ts` turns bills, returns, dues payments, purchases, returns, payments, stock out and opening stock into journal lines when a report asks; only what has no screen is a hand-entered voucher (0025) | They cannot drift from the bill, the Dues list or a supplier's page, the counter and `ingestBill` did not change (Rules §0.2), and Rules §2.11 holds: what a bill owes comes from `OWED_AT_SALE_SQL` here too. The cost is that a change to a posting rule changes the past, which is why `tests/accounting.integration.test.ts` pins every rule. |
| D-175 | **Vouchers are never edited or deleted.** Cancelling reverses on the cancel day and keeps the original; a cancelled bill is reversed on the day it was cancelled (`bills.cancelled_at`, set by `cancelBill`); a voided dues payment on the day it was voided | The day book for a closed day never changes after the fact. |
| D-176 | **Each party has one home.** Vouchers may name doctors and other parties only; patients settle on the Dues list, suppliers and laboratories on their own pages (openings excepted, and those openings also show on those pages via `repos/party-openings.ts`) | Two places to pay a supplier is two ledgers that disagree. |
| D-177 | **Aging from the bill date** (owner), 0–30 … over 120. Patients bill by bill from `lib/dues.ts`; everyone else oldest first | The owner chose bill date over due date. |
| D-178 | **Bank payments name a bank.** `supplier_payments.account_id` and `lab_partner_payments.account_id` (0025); without one they land on "Bank (account not chosen)" and Checks says so. QR collections sit in their own account until moved to the bank | Fonepay and similar wallets settle into the bank later; the books follow the money. |
| D-179 | **The lab partner balance counts refunds**, as the statement and Payables already did; `partnerBalancePaisa` (Settings → Outside laboratories) used to count gross | Three screens gave two answers. |
| D-180 | **A restore from a copy taken before 0025 keeps the chart of accounts** (`restoreAll`) | Such a copy has no accounts to put back, and an empty chart would break every voucher and payment. |
| D-181 | **The sign-in logo is its own image** (`company.brand_logo_url`, 0026; Settings → Company → Logo). The bill header (`logo_url`) is only printed. The logo keeps a clear background (PNG/WEBP, max 800px). With no logo, the sign-in screen shows the clinic name | Owner, 2083-08-04: a letterhead band and a logo are different things. |
| D-182 | **The lab is Billing → Sample collection → Result entry → Approval → Reports, nothing more.** The Dispatch tab and `recordDispatch` are gone; `lab.dispatch` retired (0028 takes it out of saved roles). "dispatched" results from before read as approved | Owner, 2083-08-04: "That's it." |
| D-183 | **Result entry lists a test only once its sample is collected** (or it needs none) — `READY_FOR_RESULTS` in lab-orders.ts, used by the queue and its badge | A test reaches Result entry after Sample collection, never before. |
| D-184 | **A test is sent to another laboratory from Result entry, per test** (`lab_sendouts`, result `sent_out`, 0027). It skips Approval, lands on Reports ("Vitamin D → City Lab"), is not printed on KAHC's report, and the patient's QR page neither shows nor waits for it. **Bring back** needs a reason; the row is kept with `cancelled_at` | One bill can have tests done here and tests sent out; the choice belongs to the test, not the bill. |
| D-185 | **Each outside laboratory has its own price list** (`lab_partner_prices`). A test sent there appears by itself with no price; setting it charges every unpriced send **dated the day the price is set**; a later price change applies to later sends only | The owner configures what each lab charges after the fact; a closed fiscal year must never move. |
| D-186 | **`SENDOUT_MOVES_SQL` is the one reading of what a send-out owes**: the charge on its charged date, the reversal of an undone charged send on the undo date. Statement, balance, Payables, Checks and the ledger (Dr Outside laboratory charges, Cr the laboratory) all read it. **A bill cancelled or refunded after its sample was sent keeps the charge** | The sample went; the other lab still bills. Same pattern as cancelled bills and vouchers (reversed on their day). |
| D-187 | **The counter-side send-out is retired**: no "Sent to an outside lab" or sample type on the Services form, no `/sendout` pages, `repos/lab.ts` and `lab.sendout` removed. Old `bill_service_lines.lab_partner_id` rows are still read by statements, Payables and the ledger | Two ways to send a test out would be mixed up (owner chose to retire it). |
| D-188 | **Outside labs (Settings) open to `lab.catalog` or `clinic.setup`, with Clinic or Lab on**; so do saving a lab and paying it. Tab renamed "Outside labs". `SettingsTab` takes a list of modules / permissions | Sending out is now a laboratory job; a lab-only install must reach it. |
| D-189 | **The dashboard and the day close count lab tests and profiles as "Laboratory"** (`IS_LAB_LINE`, repos/service-class.ts), not only old sent-out lines; "Samples to collect" counts `lab_samples` and links to Lab → Sample collection | They read the retired send-out and showed nothing for KAHC's own lab. |
| D-190 | **The lab catalogue comes from the bgp install, with no rates and no ranges** (owner: "more accurate"): 258 tests (two switched-off duplicates skipped), 17 profiles, 31 values; its 91 non-lab items became Clinic services in matching groups (new groups Dental, Physiotherapy; consultations need a doctor; F/P items under Follow-up); Histopathology made a lab department so it can be sent out. Spelling fixed (Bilirubin, Salmonella Typhi / Para-Typhi, Ceramic, Biophysical, Scrotum, Axilla, Anomaly) and Body Fluid - Sugar's copied code. Short codes that only repeated the name were cleared; code limits raised to 40 | The earlier nhp copy was incomplete. Codes equal to the name add nothing to search and broke the 20-character limit. |
| D-191 | **A lab test is edited on its own page** (`/lab/tests/new`, `/lab/tests/[id]`), not in a dialog: Test, Result, Billing, On the report; result type as buttons; choices as chips; values in aligned columns with a folding range. **`Dialog` now honours a caller's `max-w-*`** (it never did: Roles and Receive dues were squeezed too) and settings tabs match exactly (Outside labs no longer lit Laboratory) | Owner: the screen was "designed poorly with mismatched UI and layout". |
| D-192 | **Lab rates are Aster Path Labs' MRP list** (owner: "the price list of the tests performed at KAHC"; `import-templates/aster-price-list.xlsx`). Each KAHC test was matched to its Aster row by hand, never by fuzzy match; 672 Aster tests KAHC lacked were added (930 in all), with two new departments, Molecular & Genetics and Health Packages. Where Aster gives two prices for one test (PT/INR, plasma metanephrine, 24-hour microalbumin, 24-hour urine sodium) no price was set. USG Pelvis was not added (an ultrasound, not a lab test) | `aster-price-match.csv` lists every match, every addition and every gap. |
| D-193 | **The repo root holds only the app.** The imported item CSVs, the empty `tbd.md` and `.pitch-build/` are gone (its demo-data scripts wrote to whatever `TURSO_DATABASE_URL` pointed at, which here is KAHC's live database); the logo lives in `brand/`; a hand-out PDF for the clinic (`KAHC - *.pdf`, with passwords) is gitignored | Owner asked for the root to be tidied. |
| D-194 | **A sales bill's number is plain digits: 000001**, on the printed bill, the screens, the register, exports and the books ("Bill 000001"). No SI- prefix and no fiscal year in it: the date says the year (owner: "according to the laws"). Returns and purchases keep SR-/PI-. **The counter sends the bill first and prints it with the server's number** (waits up to 8 s); offline it prints "Slip …" and the numbered bill is reprinted from Bills. "(pending)" is gone from the print. Searching 000123 finds bill 123 | A printed tax invoice must carry its real sequential number; before this every counter print said "Slip … (pending)". |
| D-195 | **A lab-report QR points at `PUBLIC_APP_URL`** when it is set (KAHC: https://clinicnp-kahc.infobytesnepal.com), otherwise at the address the page was opened on | Opened on the *.vercel.app address, the QR printed that address. |
| D-196 | **Test packages** ("Whole Body Test") are `lab_test_groups` with `kind = 'package'`, holding profiles (`lab_test_group_profiles`) and tests, at their own price; never a package inside a package. Billed, each test inside opens once (0029, Lab → Packages) | Owner, 2083-08-06. As a kind of profile, every "is this a lab line?" check already counts it. |
| D-197 | **Transfer charge** (IPS / bank fee) is the clinic's own expense, Bank and wallet charges, recorded on the supplier or laboratory payment (`transfer_charge_paisa`) or as a line on a payment voucher; it never changes what is owed. A supplier payment may name its purchase bill. Bank and wallet charges and Miscellaneous expenses became system accounts (0030) | Owner: suppliers never put it on their bill. |
| D-198 | **Delivery** is paid to a courier, separately: a payment voucher (Miscellaneous expenses) that names the purchase (`vouchers.purchase_id`), recorded from Purchases → Add delivery; cancelled like any voucher | Owner chose "to the courier, separately"; the purchase bill itself is entered when the goods arrive and is never changed. |
| D-199 | **Pre-Booking** replaces the Doctors menu: the day's booked tests or services and doctors' consultations; Issue bill opens the counter with the booking; an advance can be taken on either kind, refunded on cancel / did not come, handed back as change when more than the bill (0031, Prebooking.md) | Owner, 2083-08-06, answers 1–4. |
| D-200 | **The counter shows its saved catalogue at once** and refreshes it in the background; with nothing saved yet the search says "Loading the list…" and fills in by itself. **Enter in Result entry** goes to the next result box, skipping remarks | Owner: the search "doesn't work on the first go"; Enter as well as Tab. |
| D-201 | **A test booking is always for a registered patient**: the Book tests dialog searches patients first (the same picker as a doctor's booking) and registers someone new from inside it; the booking keeps the patient's name and phone. Issue bill therefore opens the counter with the patient attached. A new patient is only registered once the booking is sure to save | Owner, 2083-08-06: "should search existing patient, if not then register from there … when issued a bill, the patient is already attached". |
| D-202 | **The printed lab report**: a low/high value and its H/L are heavy (800) and normal values regular (400), so they stand out in black and white. A test's *Note on the report* prints after the last test of its group, named; for tests billed in a package (`OrderResult.packageName`) all notes print together under **Notes** after the results, just before End of report and the signatures. Lines at 1.3 and tighter padding fit more tests per page at the same font size; the header-row underline is darker (25%) | Owner, 2083-08-06. |
| D-204 | **On-screen wording: no em dashes anywhere in the app, and plain professional labels.** An empty value shows "-"; a title takes a colon; a joined sentence is split with a full stop; an aside goes in brackets. Opening stock and purchases say **Quantity** (not "How many" or "Qty"); Pre-Booking says **Total** for today's price of the chosen tests (not "About"). The side menu is 288 px wide so "Pre-Booking" is not cut off. Kept on purpose: em dashes inside the invoice reader's regexes (`lib/invoice-read/parse.ts`, they match suppliers' printed text) and in code comments | Owner, 2083-08-07: "Remove every em dashes from the Software … 'How Many' … doesn't sound actual and professional"; "Why the 'About'? does it look professional?". New text must follow it too. |
| D-203 | **A purchase line is one line**, like Opening stock: Medicine, Batch number, Mfg date, Expiry date, Quantity + unit, (Free), Cost each, Price each, remove; sized by the form's own width (container queries), one line from 976 px (1,038 px with Free), folding onto two lines below that. Opening stock's one-line width came down to 1,008 px so it still fits a 1,366 px screen with the wider menu and a scrollbar. The bill-photo notes (printed name, amount check) print as a full-width line above the boxes | Owner, 2083-08-07: "one line = 1 item entry, not split across two lines". |
| D-205 | **The printed bill** (A4, counter and reprint): **Name** (not Patient), **Age / Gender**, one **Date / Time** row as `08-08-2083 / 4:00 PM` (BS day-month-year, 12-hour **Nepal time** whatever the server clock, `lib/print-format.ts`); totals **Sub Total, Discount** (always shown, "-" when none)**, Net Payable**, with the **amount in words** under it ("Rupees Four Thousand Only", lakh/crore); **Invoice Issued by** (the bill's user); a **package line lists its profiles, then its single tests**, one per line (a test also in one of its profiles is not listed again). The counter takes the list from `PosService.includes` (`packageIncludesByService`); the reprint from the lab order tests opened for that line, else the package as it is now. The bill screen shows the same labels and list | Owner, 2083-08-08. The reprint also gained the time and Age / Gender it never printed. |
| D-206 | **"Sex" is "Gender" on every screen and print** (patient forms, the counter, visit list, range editor, export header, validation message). The column, the values (m/f/o) and the code names stay `sex` | Owner, 2083-08-08: "Change Sex to Gender overall in the System". |
| D-207 | **The lab report header**: left **Lab ID No., Name, Gender, Referred by**, then Age, Patient No., Address (owner chose to keep those three); right **Invoice No., Sample Collected on** (first collected sample), **Sample Received on** (`lab_orders.received_at`, 0032: stamped by the first save in Result entry that has a value, draft or submit, never moved), **Report Released on** (latest approval). "Billed" and "Reported" are gone. All dates `08-08-2083 / 4:00 PM` | Owner, 2083-08-08. Orders from before 0032 read the first submit. |
| D-208 | **The lab report boxes each profile**: under the department bar, every profile is its own bordered table with its name as the heading row and the column headings inside; the department's single tests share one box. Note placement (D-202) is unchanged. **Signature images are 66 px tall** (was 44, owner asked for about 50% bigger) | Owner, 2083-08-08: "to separate Profiles / Departments, add the outer border to the table". |
| D-209 | **No choosing signatures at approval.** Approve is enabled at once; `approveOrder` with no list signs with every active signature in its set order (up to 3); with none set up it refuses and the page says where to add them | Owner, 2083-08-08: "the two signatures are selected by default". |
| D-210 | **Vitals: Height and BMI** (0033 `visits.height_cm`). BMI = weight / height², one decimal, shown **only for a patient 18 or older on the visit's day** (a child's BMI needs growth charts, Rules §2.3) and **never labelled** (no "overweight", no colour, Rules §2.6). With no height typed that day an adult's last recorded height is used (shown greyed in the Height box). Server refuses typing slips only (`VITAL_BOUNDS` in `lib/vitals.ts`: pulse 1–300, temp 25–45 °C, weight 0.3–400 kg, height 20–260 cm, SpO₂ 1–100) | Owner, 2083-08-09: "Implement adding of Height, calculate the BMI". Sugar was not asked for in the end and is not built. |
| D-211 | **Vitals are dated and listed on the patient's card.** `visits.vitals_at` (0033) is stamped when a vital value changes and cleared when all are emptied; the card's **Vitals** table (newest first, `vitalsTable`) shows each record's date and time and, under every value, its plain difference from the last time that value was recorded ("−2", "+10/+5" for BP) | Owner: "the vitals recorded today shall appear on /patients/…, and new vitals will show the improvement". A difference, not a verdict: Rules §2.6. |
| D-212 | **A Vitals button on Clinic → Today** (each open visit, for `patients.manage`): a dialog with the same vitals row, saved through `updateVisitAction` | Owner left it to judgement; the nurse should not have to open the whole visit. |
| D-213 | **Lab report header, five lines a side**: left Name, **Age / Gender** (one line, as on the bill), Referred by, Patient No., Address; right **Lab ID No.**, Invoice No., Sample Collected on, Sample Received on, Report Released on. Supersedes D-207's layout | Owner, 2083-08-09. |
| D-214 | **A lab test can be "None" (billed only)**: `lab_tests.result_type = 'none'` (no schema change; the column has no CHECK). It never opens on a lab order (no sample, no Result entry, no report), still bills, and is listed under its package on the bill; a bill with only such tests gets no report QR (`IS_LAB_TEST_SQL`). Switching a test to None takes its unapproved results off open orders (`dropOpenResultsOfTest`: results and their order tests cancelled, an emptied sample cancelled, order status worked out again, audit `lab_test.results_dropped`); approved results stay on their reports | Owner, 2083-08-09: "Some can just be None … doesn't appear on Results Entry but does appear on the Bill" (Ultrasound, ECG in the Whole Body Check Up). |
| D-215 | **Reports → Stock ledger** (`/reports/stock-ledger`, `reports.all`, Pharmacy): one medicine between two BS dates: opening stock on the first day, each kind of movement (opening stock entered, purchases, sale returns, cancelled bills, sales, purchase returns, stock out, count corrections), closing stock, then every movement with its reference and a running balance, in packs ("13 Strip + 5 Tablet"). Read from `stock_moves` alone; days are Nepal days | Owner, 2083-08-09: "on the initial date this much existed, then purchase of this much was added, now it shall be …". "Stock ledger" is the usual name for it in Nepal's accounting. |
| D-216 | **Two notes on every lab report**, set in Settings → Lab report (0034 `lab_settings.page_note`, `end_note`): **On every page** prints at the foot of each page under the signatures; **At the end of the report** prints once after the last result (and notes), before End of report | Owner, 2083-08-09. Typed by the lab, nothing seeded. |
| D-217 | **The lab report is laid out by the browser, not paged.js** (removed from package.json). The sheet is one table: its header (letterhead) and footer (signatures, page note, footer image) repeat on every printed page; "Page X of Y" is in the `@page` bottom margin box. The results boxes are blocks, not tables, with `break-after: avoid` on headings and `box-decoration-break: clone` so a split box is closed on both pages. The page is marked `.lab-print` so the app's print rule (which shows only a bill's `.print-area`) no longer blanks it | Owner, 2083-08-09: Print gave blank pages, and the preview repeated Haematology. Cause of the repeats: paged.js gave up placing content ("Unable to layout item") and laid page 1 out again; this was the "fix later" item from 2083-08-06. Cause of the blank print: the global print rule. On the last page the signatures follow the last result rather than sitting at the page bottom (browser behaviour). |
| D-218 | **The lab catalogue was emptied on the owner's request** (2083-08-09): every lab test (933), profile and package (18), their 951 services and the Laboratory service group are gone; departments (13), sample types (11), report settings and signatures kept. The owner adds tests, profiles and packages one by one. The first new test makes a fresh "Laboratory" service group by itself (`labServiceGroupId`). Supersedes the catalogue of D-190 / D-192 (the Aster rate files in import-templates are only a record now) | Owner: "Clear the Tests, Profiles and Packages everything … and the Laboratory group and its services. I will configure everything one by one myself." |
| D-219 | **The first catalogue after the clearing comes from the owner's photos of a report** (`test and profile details/`, 7 HEIC photos, kept out of git because they show a patient's results). 52 tests beside the owner's own Bilirubin (Total), 10 profiles (LFT, RFT, Bone and Joint Screening, Lipid Profile, TFT, Blood Sugar (Fasting and PP), Blood Grouping (ABO and Rh), CBC, Urine Routine Examination, Serology Test) and the package **Whole Body Checkup** (`wbc`, Rs 4000, Health Packages) holding all 10 profiles plus H. Pylori Antibody, RA Factor, Vitamin D and eGFR. Units, ranges and methods as printed (spelling corrected; `gm/dl` written `g/dL`, `C.L.I.A` written `CLIA`); sex ranges as Male/Female overrides; limits only where the photo gives one plain range (none for Vitamin D, which shows `Optimal: 30-50` with its grading table as the test's note). Every test and profile at Rs 0 (owner prices them later); the 11 urine lines are not billed on their own. Differential Leucocyte Count is one test with five values | Owner, 2083-08-09: "read and enter other tests and create their profiles … along with its method, reference range and units … all added to the package Whole Body Checkup (wbc), price 4000"; prices Rs 0 for now; everything in the photos goes in the package. |
| D-220 | **Calculated results and default results** (0035 `formula`, `decimals`, `default_value` on `lab_tests` and `lab_test_parameters`; `lib/lab-formula.ts`). A numeric test or value may carry a formula: numbers, + - * / ( ), and names in braces: another test's short code (`{hb}`), a sibling value of a test with several values (`{Neutrophils}`), or `{code.Value}`. Read by a small parser, never run as code; checked on save (names exist, not itself, no ring). Result entry fills the box as the inputs are typed (chains: MCV reads PCV reads Hb), rounded to the test's decimals (2 when not set); the box stays editable: typed over, it keeps the typed value; emptied, it goes back to the formula. The server stores what was sent (no recalculation on save). A box never saved starts with the default result. A choice named "Other" or "Others" opens a text box; what is typed there is the result. Set per test in Lab → Tests (Formula, Decimals, Default result) | Owner, 2083-08-09: "wire these yourselves and leave the ground open … the calculated field filled automatically as users type … and remain editable". Wired on live: TC/HDL `{chol} / {hdl}`, LDL/HDL `{ldl} / {hdl}`, VLDL `{tg} / 5` (1 decimal); PCV `{hb} * 3` (1); MCV `({pcv} * 10) / {rbc}`, MCH `({hb} * 10) / {rbc}`, MCHC `({hb} * 100) / {pcv}` (2); Eosinophils `100 - (N + L + M)` (0); Basophils a choice 0 / 1, default 0; RA Factor default Negative; urine Colour, Transparency, Reaction, Sugar, Protein, RBC, Cast, Crystal as choices with defaults; new **Stool Routine Examination** (Parasitology, Stool: Colour, Consistency, RBC Seen / Not Seen, Undigested Food Particles), not in the package. Checked against the photo's CBC and lipid values. |
| D-221 | **Follow-up from the patient's page** (0035 `prebookings.is_followup`): **Follow-up** on /patients/[id] asks date, time, an optional doctor and a note. With a doctor it books that doctor's consultation, reason "Follow-up[: note]", 15 minutes, through the same action as the doctor's day (double booking refused, doctor told). Without one it is a tests booking marked Follow-up with no tests yet; tests are added from Change, or a bill issued, when they come. Both show on Pre-Booking; the patient's page shows "Next follow-up" with a link to that day. A follow-up cannot be for a past day | Owner, 2083-08-09: "the user chooses their next follow-up date and that thing appears on Pre-Booking with no tests selected"; chose "doctor or no doctor". |
| D-222 | **One optional note per box, not per test** (`lib/lab-notes.ts`). Result entry no longer has a note under each test or a Remark column; after the last test of each profile, and of each department's tests billed on their own (the report's boxes), it has one optional **Note: <profile or department>**. It is kept as `technician_remarks` of one test of the box (the one already holding a note, else the last that can still be saved), so it saves, locks, versions and approves with that test; no new table. The report prints it once, bold "Note:", after the box's last test row (before the profile's standing notes); a test's note no longer prints under the test. Per-value remarks already saved are kept and still show on Approval; they never printed | Owner, 2083-08-09: "the remarks / note aren't required after each test. It is required after the end of department / test profile but … just optional. In the report as well … after the end of the profile, after its last test row." |
| D-223 | **The old "Whole Body Check-up" service is deleted** (group Other, Rs 0, from the 2083-08-05 clinic services; never billed or booked). The Laboratory package **Whole Body Checkup** (wbc) is the only one. Deleted by id with a guard that nothing points at it; audit `service.deleted` | Owner, 2083-08-09: "Remove Whole Body from Service or there will be two whole body. Keep the Package one." Backup `.backups/kahc-before-removing-whole-body-service-2026-11-25T14-09-12-208Z.json.gz`. |
| D-224 | **The report: Method is a column, text is black, a box is not split** (`report-sheet.tsx`). Method is a column after Reference range, on every row of the test (each value of a test with several values), shown when any test of the department has one; the line "Method: …" under each test is gone, so rows are tighter (the Whole Body sample went from 5 pages to 4). All report text is black (#000; was dark green and grey), the page number too. A profile box that does not fit on what is left of the page starts on the next page (`break-inside: avoid`); only a box longer than a whole page is split. The Unit cell has room on its right so a long unit does not run into the range | Owner, 2083-08-09, after the sample report: "Make method a column, and the texts overall look greyish, need it dark black … 'Method: Cell Counter' split on the 2nd page … if the test profile doesn't fit in the same page it shall begin from the next page." |
| D-225 | **Result entry is one box per profile**, and one per department for its tests billed on their own, under department headings, as on the report: a table of the tests, a row each (a test with several values: its name as a heading row, its values under it), each row with its status and a small Send to another lab button; Sent back, sent out and sample-not-collected show in the row. The box's optional note is at its foot. Smaller boxes (h-8) and tighter rows: the Whole Body order went from ~10,850 px to ~5,600 px | Owner, 2083-08-09: "one box per profile, similar to how it resembles on the report, so that the result entry screen isn't so much long". |
| D-226 | **The report's footer (signatures, page note, footer image) sits at the foot of every printed page, the last one too.** Printed, a copy fixed at the bottom of each page is drawn; the table footer stays as an invisible spacer of the same height so results never run under it. On screen it shows once after the results | Owner, 2083-08-09: "the footer must stay at the last of the page, even though it is a last page". |
| D-227 | **How a bill discount typed as a percentage becomes rupees is a setting** (0036 `company.percent_discount_method`, Settings → Company → "Bill discount in percent", its own card and save, audit `settings.percent_discount_method`). **of_subtotal** (default, as before): 10% of 4,000 = 400. **inclusive**: the net plus the percentage makes the sub total, x + 10% = 4,000, so net = round(4,000 ÷ 1.10) = 3,636.36 and discount 363.64. Only the counter's percentage changes (`resolveBillDiscount`, `counterTotals`); a discount typed in rupees, the server, the bill and the purchase form are unchanged (the bill still stores and prints the rupee discount). The counter's hint reads "x + 10% = रू 4,000.00" under the new method. If 0036 is not yet on a database the counter keeps the old method rather than failing | Owner, 2083-08-10: "the discount of 10% isn't applied on the sub total … x + 10% = 100 … make this configurable from settings, so the current functionality stays … don't change anything else". 0036 applied to live 2026-11-26 after backup `.backups/kahc-before-0036-2026-11-26T12-34-21-698Z.json.gz`; live is on of_subtotal until switched. Checked on a local copy: 400.00 vs 363.64 at the counter; the saved bill stored 36,364 paisa discount, total 3,636.36, printed with words. |
| D-228 | **A reference range printed as text can take several lines** (`range-editor.tsx`): the "Print as (optional)", "Reference, as printed" and gender/age "Print as" boxes are multi-line (Enter starts a new line; the box grows). The report, Result entry and Approval keep the line breaks. Storage, the save rules and the 200-character limit are unchanged; no migration. A result keeps the range copied when its values were saved, so a change shows on results saved after it | Owner, 2083-08-10: "the option 'Print as (optional)' sometimes the reference ranges are to be entered and typed, meaning have to be multiple line". Checked on a local copy: a three-line Vitamin D range saved with its line breaks and printed as three lines in the Reference range column. |
| D-229 | **Tests and profiles from the owner's report files** (`test_folder/`, 11 xlsx + 1 docx, not committed: other labs' reports with patients' names). New, all Rs 0, billed on their own: profile **Apolipoprotein A1 & B, Serum** (`apo`: Apo A1 `≥ 120`, Apo B five bands, Apo B/A1 Ratio `{apob} / {apoa1}` 2 decimals, Calculated) and **Iron Profile** (`iron`: Total Iron, Total Iron Binding Capacity, Ferritin, Transferrin Saturation, typed not worked out, as in the file); single GGT, Glucose Random, ESR, HbA1c, CRP Quantitative, Vitamin B12 (Cyanocobalamin), Tacrolimus, H. Pylori Stool Antigen (Rapid), VDRL, RA Factor Quantitative. **VDRL added to Serology Test** (so the Whole Body Checkup holds it). Triglyceride's note gains the NCEP ATP III table above the fasting line. Owner's choices: names Title Case, spelling fixed, units as the catalogue (mg/dL, µg/dL); range words Title Case, numbers / symbols / line breaks as printed; "< 7.0" fixed to "< 0.7"; B12 label and number joined with ": "; a gender range (ESR `M( 0-9),F( 0-20)`, GGT `M: 0 to 55 - F :0 to 38`) prints whole for everyone and flags by gender (override text = the whole line); banded ranges (Apo B, ratio, HbA1c, B12) print only, no L/H; plain ranges flag. Departments: Biochemistry (Apo, Iron, GGT, Glucose Random), Hematology (ESR), Immunology (HbA1c, CRP, B12, Tacrolimus), Serology (H. Pylori stool, VDRL, RA quantitative). The CBC in `ra factor quantitative.xlsx` (shifted ranges) was **not** used. **Notes print with their line breaks** (`report-sheet.tsx`, pre-line) and the test note limit is 2,000 (the Iron note is 1,044) | Owner, 2083-08-11: "include those in the system if not already, exactly as it is … multi-lined, add it exactly how it is"; each choice above answered in this session. Backup `.backups/kahc-before-lab-tests-from-files-2026-11-27T12-55-07-585Z.json.gz`. |
| D-230 | **Basic accounting: six tabs, plain words** (prod-docs/Accounting.md). Tabs Summary, Entries, Daily list, Who owes, Profit and loss, Account heads; Aging, Trial balance, Balance sheet, Checks hidden (pages kept, open by address). Entry types Expense, Money received, Cash ↔ bank, Adjustment, Starting balances; Description for Narration; person or company for party; Assets / Liabilities / Capital → What the clinic owns / What the clinic owes / Owner's money. Debit / Credit in plain words per screen (`accountSides`, `partySides`, `MIXED_SIDES`, `plainBalance`, `partyBalance` in `lib/accounts-view.ts`, tested in `accounts-view.test.ts`). The Summary's tiles open Who owes. "Daily record" was proposed but **"record" is banned on screens** (Rules §1, `permissions.test.ts`), so the tab is **Daily list**. Excel downloads keep Debit / Credit. Account names stored in the chart (e.g. "Other parties (receivable)", "Opening balances (to be moved)") are data and unchanged; they can be renamed under Account heads | Owner, 2083-08-11: "Add simple words for Accounting, the terms basic user understands … remove the Extra / added sections … It's a Basic Accounting"; chose 6 sections, hide not delete, Journal and Opening kept renamed, and the plain columns. |
| D-231 | **Rates and tests from the owner's `Frequent Test List.xlsx`** (98 rows; live data only). Rates only on what was there: 8 profiles (LFT 800, KFT = Renal Function Test 800, TFT 1,000, Blood Grouping 100, Urine RME 100, Stool RME 100, Iron Profile 2,500, CBC 500), 36 tests, ECG service 200; their department / specimen / method left as they were even where the file differs (TFT, ESR, Blood Grouping). "H.PYLORI Ag" = H. Pylori Stool Antigen (Rapid); "Iron" = Total Iron. New: specimen **Citrated Plasma** (for PT); profile **Bilirubin (Total, Direct & Indirect)** (`bil`, the three existing tests, 300); **41 tests** with rate, specimen, department, method, unit and **no reference range**, names Title Case and spelling fixed, short codes from the file (lower case; duplicates made distinct: crpql, afbstain / afbculture). Several values: TORCH 10 (10 text), Dengue (3 Positive / Negative), Widal (4 text), PT (Test, Control in seconds, INR). AMH Ready in 24 h (file: next day); others blank. File mistakes corrected at the owner's choice: AFB Stain Microbiology / Microscopy, Urine C/S Urine / Microbiology / Culture, ACR and PCR Urine, Anti-dsDNA Immunology / CLIA. Anti-CCP Rs 200 as in the file (owner). **Ultrasound:** the 24 old services (none billed or booked) deleted; the file's 11 added as "Ultrasound of …" (usg01–usg11, 1,200 / 2,500), Doctor required as the old Abdomen & Pelvis was. Still Rs 0: Lipid, Blood Sugar (F and PP), Bone and Joint, Serology Test, Apo A1 & B profiles; CBC's parts, bilirubin parts, BUN, eGFR, VLDL, ratios, TIBC, Tf saturation, ABO, Rh, Tacrolimus | Owner, 2083-08-13: "Enter rates for the tests that are already in the software … new: no reference range and their units … Ultrasound & ECG go on services"; "For Ultrasound, add what is in the Excel file, delete the old, not only hide". Backup `.backups/kahc-before-frequent-test-list-2026-11-29T08-05-14-245Z.json.gz`. |
| D-232 | **Namo Om Aarogya Healthcare (NOA) is a third install, started from KAHC's tree and setup** (2083-08-13). Same services, rates, lab catalogue, medicines, roles and settings; **KAHC's 7 doctors, its 2 lab signatures and supplier Tara Medicine Distributors are copied too** (owner: "all belong to both Namo Om Aarogya & KAHC"). Doctors come **without logins** (`user_id` NULL): logins are per install. Never copied: company identity (name, address, phone, PAN, DDA), the bill letterhead, sign-in logo and lab report header/footer images, logins, patients and every transaction, the audit log, backups, push devices. The chart of accounts is not copied: the migrations make it, and KAHC's matched them exactly | Owner, 2083-08-13: "all the Services & the Rate and Everything will be same … I will add New Turso Keys & Blob token". |
| D-233 | **KAHC was read exactly once, by `SELECT` only**, into `.backups/kahc-readonly-copy-for-noa-2026-11-29T10-44-31-747Z.json.gz` (gitignored: it holds KAHC's one patient and its audit log). Everything after works from that file; `.env.local` no longer holds any KAHC value. **This repo must never point at KAHC's database or Blob store again** (Rules §0.4) | Owner: "I don't want you to touch the Turso and Prod things related to this Project [KAHC]". |
| D-234 | **`pnpm db:import-setup --from <copy> [--yes]`** loads one install's setup into a freshly bootstrapped one, in one write batch: dry run without `--yes`; refuses if the target has any medicines, services, lab tests, doctors or suppliers, or a column the source has that the target lacks; service groups replace the seeded ten; roles and lab settings are upserted; one `setup_imported` audit entry. Takes an app backup file too, so a later install can start from a Settings → Backup download | Re-usable for the next fork; the rehearsal on a scratch DB read back every field identical. |
| D-235 | **The referring doctor is picked on the bill** (0037: `bills.referred_by_doctor_id`, `bills.referred_by` = the name that day, '' = Self). From **Settings → Doctors**, list only, on **every** bill (owner's choices). The counter's "Ref. By" box under the patient bar (`components/pos/referred-by.tsx`) starts at Self, rides the outbox (`referredByDoctorId`), and comes back with a held bill. `ingestBill` reads the name; a doctor it cannot find reads as Self rather than stranding a queued bill. The lab order's `referred_by` is now the bill's (**no longer the patient's "Referred by"**); the report prints Self for empty. Bill: "Ref. By" under Date / Time; the Doctor column is gone from the printed services (the line's doctor is still kept for shares, the doctor-wise report, the on-screen bill and the counter's line). Print header alignment fixed: `th.a4-r` now right-aligns | Owner, 2083-08-14: "tests are referred by the doctor … printed at the bill top below Date and Time … in reports … if not chosen it appears as self … the doctor on the bill table under Doctor column, remove that." |
| D-236 | **NOA fresh start, 2083-08-14** (owner: "those were demo, the actual things begin tomorrow"). Deleted by row id in one write batch, after re-checking live against the backup: 5 patients, 6 bills (6 service lines), 6 visits, 5 lab orders (176 tests and results, 16 samples, 8 sample events, 10 values, versions and approvals), 3 pre-bookings (2 items), 8 audit entries about them, 6 rate-limit counters, the one nightly backup row **and its stored file** (a copy of the demo). Numbers back to 1 (bill, visit, patient, lab order, sample, advance receipt). **Kept (owner):** all setup and its 6 audit entries: company details, letterhead and sign-in logo, lab report header/footer/settings, the Whole Body Checkup edits, Ultrasound of Abdomen & Pelvis off as a lab test, the admin login, catalogue, services, doctors, roles. Backup first: `.backups/noa-before-fresh-start-2026-11-30T13-29-25-904Z.json.gz` (73 tables, 22,170 rows). `PRAGMA foreign_key_check` clean | Counter devices still hold demo patients in their offline copy until they sign out and back in. |
| D-237 | **A package's order on the bill is set by hand** (Lab → Packages → Order on the bill, ↑ / ↓). Profiles and single tests share one `sort_order` sequence (`packageSortOrder` in `repos/lab-catalog.ts`; `LabProfile.contents`); `packageContentsByService` merges both by it (tie: profile first), so the counter print and the reprint follow it. No migration: packages saved before keep profiles-then-tests. A test inside a chosen profile shows in the list marked "in <profile>, not listed on its own" | Owner, 2083-08-14: "the order is mismatched for the profiles and tests … so that we can adjust the order". |
| D-238 | **A note under the signatures on the last page only** (0038 `lab_settings.last_page_note`; Settings → Lab report → "Last page, under the signatures", up to 1,000 characters). The browser repeats the report's foot identically on every page and cannot tell the last one, so with the note set `ReportSheet` adds a second foot after the table (signatures, every-page note, this note, footer image), white and above the repeating foot; `LastPagePlacer` (`components/lab/report-last-page.tsx`) lays the body into page-high CSS columns (same break rules as print) to find how much of the last page is used, and sets the spacer (`--report-last-spacer`) and a negative top margin of one foot height so the copy ends at the bottom of the last page, covering the ordinary foot there. If the note does not fit under what is there, the copy starts a page of its own. On screen the copy replaces the ordinary foot. Empty note: the report is exactly as before | Owner, 2083-08-15: "one more text box that prints text after the signature line on the last page only … a Disclaimer"; chose this over using the existing end note (above the signatures). The every-page box they also asked for already existed (0034). |
| D-239 | **NOA opening stock from `MEDICINE STOCK_NOAH.xlsx` (stock as on 01-12-2026) + 3 lines the owner sent in chat (Simen Plus, Arjuna Bark, Mix Satu 400 gm); today's demo records cleared, 2083-08-15.** One write batch on live: 75 batches with reason `opening` (no supplier, no purchase) across 70 items, Rs 168,708.74 at MRP (equal to the sheet's own value column + the chat lines). **Owner's answers:** cost **0** (the sheet has MRP only, so valuation at cost reads Rs 0 until purchases come in); MRP = the selling price of the counted unit, every other unit in proportion (per-tablet rounded to the paisa); **strip size as in the sheet** (existing items corrected: Nemox 500 / Rovista 10 / Rosurex 10 / Naprosyn 500 / Bifilac ×15, Gat 1000 ×6, Ifol XT ×6, Infect-V ×8; their unknown Box dropped); "CAP" items' loose unit named Capsule; **Thyronorm 100/75/50/12.5 and Thyronics 25/75 by the Pot only**; **PANTAFAST and PANTAFAST DSR are two items named exactly so** ("Panta Fast" and "PANTA FAST-DSR" renamed); Wormex 400 sold by the tablet only; NIVARAK OIL 60 ML, ALKALISER 100 ML (bottle) and 30 others created with the sheet's units. Expiry = last day of the month; "APRIL 238" read as April 2028. Demo cleared: 3 patients, 2 bills, 2 visits, 2 lab orders (116 tests / results, 10 samples, 5 events), 1 cancelled booking with its advance and refund, 5 audit entries, 15 rate-limit counters; numbers back to 1. **Kept:** the 4 users, setup, the nightly backup of 2026-11-30 (no patients in it). Backup first: `.backups/noa-before-opening-stock-2026-12-01T12-11-12-525Z.json.gz` (72 tables, 22,008 rows), restored into a scratch DB and rehearsed there; `PRAGMA foreign_key_check` clean | Owner: "Record that Opening Stock … clear [the demo patients], clear sales & purchases. The users I created they are actual so keep it." Thyronics batch numbers are as Excel stored them (`11.208`, `20.08`); check against the pots. |
| D-240 | **NOA's bills round to the nearest rupee** (2083-08-15): `company.rounding_on` set to 1 on live (Settings → Company → "Round grand total to nearest rupee"), audit `settings.rounding`. The rule was already built: `roundToRupee` (`Math.round`, under 50 paisa down, 50 and over up) at the counter (`billTotals`) and again when the server saves the bill (`repos/bills.ts`); the difference posts to `sys:round_off` (Rounding). Tests pin the owner's examples: 3,636.49 → 3,636, 3,479.60 → 3,480, 1,000.50 → 1,001 | Owner: "Round off if the decimal is below 0.50 … 3636.49 makes it 3636 and above that … 3479.60 makes it 3480." Bills saved before keep their paisa. |
| D-241 | **A result typed without its leading zero gets one** (2083-08-16): `tidyNumberText` (`lib/lab-flags.ts`) turns ".4" into "0.4" and "-.5" into "-0.5"; anything else comes back as typed (trimmed), so "<0.1", ">.5", "4." and text results are untouched. Applied in `saveResults` before `value_text` is stored (so the version snapshot has it too), in result entry when the value box is left, and when shown in `ReportSheet` and the approval panel, so results saved before print "0.4" without rewriting them. The number read for flags was already right (`numericValue` accepts ".4") | Owner: "the users only press .4, .5 on Bilirubin direct tests … it shall appear automatically as 0.4". |
| D-242 | **Day close: cash in hand opens on the day before's closing, read from the books' Cash account (`sys:cash`), and the page takes any From / To dates** (2083-08-16). `cashBook` (`repos/ledger.ts`): opening = everything on Cash before the first day; each kind of movement (counter cash, dues paid back, advances, returns, cancelled bills, supplier / lab payments, Accounts entries by type); a day-by-day table for a range, each day opening on the last one's closing. A past day's closing never moves: a bill cancelled later comes out on the day it was cancelled, as the books have it. `daySummary` takes a range (`fromIso`, `toIso = fromIso`). Quick choices Today / Yesterday / This week / This month / This fiscal year, nothing after today; the year selector is hidden here (the dates cover it), old `?preset=` / `?fy=` links still work. The old "Expected cash in drawer" is now "Net cash from the counter"; the drawer figure is the closing balance. Cash only, not QR / wallet | Owner: "the Closing Balance of Previous Days shall be the Opening Balance of the Another Day … this tab shall get its desired date range / date selector." |
| D-243 | **Lab orders on bills already made follow the catalogue while results are still to be entered** (2083-08-16). `syncOpenOrdersToCatalogue` (`repos/lab-orders.ts`) re-expands each open order's bill lines with the same planner the bill uses (`planTests`, shared with `openLabOrderForBill`): a test added to a profile / package goes on (on the order's sample of its type, collected or not; a new sample when the order has none); a test taken out comes off **only if nothing was typed** (pending), otherwise kept; renamed tests / profiles, department and report order follow. Approved and sent-out results, and orders with nothing open, are never touched. Runs after every test, profile and package save (scoped to orders that bill it) and from the **Update bills waiting for results** button on Lab → Profiles and Lab → Tests; audited as `lab_orders.catalogue_followed`. Units, ranges, values and methods needed nothing: Result entry already reads them from the catalogue. Lines refunded in full are skipped | Owner: "I have updated few tests and profiles, for already issued bills and pending results entry, make it with the updated one." |
| D-244 | **A main bank stands in for QR / wallet and "Bank (account not chosen)"; the Accounts Summary shows only Cash balance and Bank balance** (2083-08-17, 0039). `company.main_bank_account_id`, chosen under Account heads (`MainBankPicker`, `setMainBank`: an active Cash and bank account other than cash, QR and unassigned). `JOURNAL_SQL` now wraps `JOURNAL_RAW_SQL` and maps `sys:qr` and `sys:bank_unassigned` to it for every line, so it applies to all past entries (owner: the bank stood at 0 before these entries, so they are real). Expenses entered from the bank already came out of it. Pickers (`listMoneyAccounts`, new entry) hide the two once set. Summary: Cash balance tile (`sys:cash`) and a Bank balance tile totalling every other Cash and bank account with each listed; the Owed / Owes / Profit tiles and Taxes are gone from it (their tabs remain). Cleared = as before | Owner: "The Amount Received via QR is Added to the Bank Account … Siddhartha Bank … Expenses paid through Bank is deducted from that bank"; "the /accounts Summary Tab will cover the Bank Balance and the Cash Balance only." |
| D-245 | **Lab report, 2083-08-17:** department name centred on its band; a test's method on one line at 11 px (box 12.5 px; `white-space: nowrap`, the grid column widens to fit, no clipping); "Patient No." reads **Cust. No.**; "Sample Received on" reads **Results Entered On** (same value: `received_at`, the first save in Result entry with a value). **Where the signatures print** (0040, `lab_settings.signatures_last_page_only`, Settings → Lab report): every page (default, as before: image, name, designation) or the last page only, where the signatures leave the repeating foot and join the last page's foot that `report-last-page.tsx` places (it now measures every `.report-last-extra`, not just the note). All of it is read when a report is drawn, so existing reports follow. Also: Day close's By payment method shows QR money as **Bank** (it goes into the main bank, D-244); the Main bank box moved below the account list | Owner: "Department Name - Central Alignment … Methodology … must fit in one line … decrease by around 1-1.5 px … Patient Id … rename it to Cust. No."; "Signature shall be printed in every page … or … only on the last page … configurable from Settings"; "'Sample Received on' … rename it to 'Results Entered On'"; "apply for currently recorded patients and results as well." |
| D-246 | **A test's "Note on the report" prints right after the closed box of its profile, outside the border, named; for a profile billed in a package too** (2083-08-17). Replaces the 2083-08-06 rule that gathered a package's notes under **Notes** at the end of the report (that block is removed). A test billed in a package without a profile: after its box. A test billed on its own: unchanged, right under it inside the box. Drawn at print time, so existing reports follow (`report-sheet.tsx`, `data-notes-after`) | Owner: "The Notes that are on the TSH should appear after the Thyroid Function Test (TFT) table is done … Make it for currently existing reports as well." |
| D-247 | **"Page X of Y" on a lab report prints about 3 cm above the paper's edge** (2083-08-17). `@page` bottom margin 37 mm (was 7), the `@bottom-center` box with `padding-bottom: 30mm`, so the number keeps a 7 mm strip at the top of the margin; the repeating foot (signatures, page note, footer image) moves up with it and each page holds 30 mm less. Constants in `lib/report-page.ts`, shared with `report-last-page.tsx` (`PAGE_CONTENT_MM` 260). Measured in Chromium print to PDF: the number's bottom went from 1.6 mm to 31.8 mm above the edge | Owner, from a printed report: "Page x of x … is at the very last, leave some margin on the bottom so it gets pushed up a bit, by around 3 cm." |
| D-248 | **A test ADDED to a profile or package also goes onto orders whose results are all approved** (amended the same day: first within 7 days, then, at the owner's word "overall on the report that is already made", every order however old) (`ADD_TO_APPROVED_DAYS`, `syncOpenOrdersToCatalogue`, 2083-08-17). It waits in Result entry (on the order's collected sample when there is one) and the report has it once approved; the order reads result pending meanwhile. Approved results are still never renamed or taken off, and older reports are left alone so a catalogue change never reopens months of them. Amends D-243 | Owner: "I have added RA Factor to Bone and Joint, for already results entered report, this effect doesn't take place?" Live check: RA Factor had reached Whole Body Checkup orders #1, #5, #6, #7 (results open) but not #4 (48 approved) |
| D-249 | **The lab report cuts itself into A4 pages; "Page X of Y" prints right under the signatures; the page has no margin of its own** (2083-08-17, `report-pages.tsx`, `lib/report-page.ts`). Replaces the browser-repeated table foot + `@page` margin page number (and D-247's 30 mm lift, dropped). Each page: header band, a viewport on column k of the results laid into page-high columns (`column-count:1`, `column-fill:auto`, pitch 210 mm), a spacer, the foot (signatures every page or last only, page number, page note, last-page note on the last, footer band). Measured from a hidden copy after images and fonts load; 2 mm slack per page; a last foot that does not fit under the results gets its own page. Print waits until cut; the measuring copy is `display:none` in print. The old `ReportSheet` stays as the first-paint fallback. **Checked in Chromium print to PDF** (esbuild-bundled `ReportPrintView`, 7 scenarios incl. near-full pages): PDF pages = drawn pages, labels right, signatures once per page or last only, number under signatures and above the page note, nothing in the foot, every result printed | Owner: "On last page there seems to be two same signatures. I did this while margins set to none. The page x of x … should appear on the row right after the signature ends … discard the bottom margin thing." |
| D-250 | **An approved (or sent-out) result moves to the profile table the catalogue now puts it in; its name and value stay as approved** (2083-08-17, `syncOpenOrdersToCatalogue`: `group_id`, `group_name`, `sort_order`, `department_id` on `lab_order_tests`, never `test_name` or the values) | Owner: "Need it on … Patient No. 8. Still not updated." Live check: patient 8 = lab #4 (invoice 7), RA Factor approved as a single test of the Whole Body Checkup package (billed before it was moved into Bone and Joint Screening); D-248 had nothing to add (the test was there) and left approved rows where they were |
| D-251 | **Signature images are cropped to their ink when a report is drawn** (`lib/signature-trim.ts`, in `ReportPrintView` before the pages are measured): ink = opaque pixels with luminance < 200, 3% border, only when it takes off more than 5% of a side; JPEG stays JPEG. Stored images untouched; old and new reports alike. Measured in Chromium print to PDF with NOA's two real signatures: Prakash Mahatara's ink 9.3 → 15.7 mm, Rupesh Yadav's 15.3 → 15.5 mm (the photo of Prakash's was 47% white paper) | Owner: "Increase the signature size of Prakash Mahatara, it appears smaller than Rupesh." |
| D-252 | **A profile has its own "Note on the report"** (0041, `lab_test_groups.description`; Lab → Profiles form). Printed once, named, right after the profile's closed table, before its tests' notes (D-246). `getOrder` reads it live from the catalogue by `lab_order_tests.group_id` (`OrderResult.groupNote`), so reports already made show it. `saveProfile` keeps the note when none is sent (packages' saves). Also: the dashboard tile "From the shelf" reads **Pharmacy Sales** | Owner: "Similar to the notes on tests that appear outside of the test profile, configure the notes on profiles as well"; "'From the shelf' … rename it … 'Pharmacy Sales'." |
| D-253 | **A calculated lab value has no zeros at the end of its decimals** (2083-08-17): `formatCalculated` rounds to the test's decimals, then `dropTrailingZeros` (0.80 → 0.8, 3.00 → 3, 2.50 → 2.5; 0.08 and 10.04 unchanged; -0 → 0). The decimals setting is now the most shown. Values already saved as "0.80" print and show on approval as "0.8" (`shownCalculated`: only where the field has a formula). Typed values are never touched ("7.0" stays) | Owner: "0.80, only 0.8 is required … if it's 0.08, then leave it as it is." |
| D-254 | **A bill is kept or cancelled whole; no more sales returns** (2083-08-19): the Sales return / Refund button, `/bills/[id]/return` and `createSaleReturnAction` are gone (`createSaleReturn` stays in the repo for old data and tests). **Cancel bill = as if it never happened**: keeps its number, stays in the register marked Cancelled; every medicine back to its own batch; what was paid at the counter goes back out of the cash / bank (the books reverse the bill, 0025), and **payments made later against its dues are undone in the same transaction** (`voided_at`, non-advance; advances still go back to the pre-booking), so cash, bank and the patient's account all net to zero. Reversal dated the day of cancelling: the money was in the drawer until then, closed days stay as counted. A bill that already has a sales return refuses to cancel (`BillCancelProblem`), so nothing goes back twice. NOA had 3 cancelled bills, 0 returns, when this landed | Owner: "Remove Sales Return Button. The cancel bill will refund the Amount (meaning this bill never happend) - the invoice number will be used up tho but the cash / bank transaction didn't happen …, and the stock if it's medicine it shall be like it never got decuted." |
| D-255 | **The lab ticks which pick-list answers print bold** (0042, `bold_options` on `lab_tests` and `lab_test_parameters`; `lib/lab-bold.ts`; Lab → Tests, "Bold on the report" under Default result). Several at once; Positive / Negative too; "Others" ticked = anything typed under it. Read live by `getOrder`, so old reports follow. A save that sends none keeps what is ticked. Set on live: Stool RBC (Seen, Few Seen), Undigested Food Particles (Few Seen); the +, ++, +++ and Others ticks are the lab's. Also on the report header: the right-hand lines start at the middle of the page, "Sample Collected On", "Report Released On" | Owner: "The terms that are few seen / seen shall be bold … add a section under tests … just like default values they can select." |
| D-256 | **The Stock ledger takes several medicines** (up to 40, `lib/ledger-limits.ts`; repeated `item` in the address): an overview of all of them, then each one's ledger. One medicine looks as before | Owner: "the User can Choose to view Stock Ledger for Multiple Medicinal Items" |
| D-257 | **Medicines with no stock that NOA never billed are switched off on live** (5,708 of category Medicine; 72 stay on; the ids are in `.backups/noa-items-switched-off-2026-12-07T06-16-01-623Z.json`). Consumable (207) and Other (812) left on: the owner said medicinal items, and was asked. A switched-off item is not offered on Purchases, Opening stock or the counter until it is ticked Active again on Items → Edit | Owner: "Medicinal items that have 0 Stock and isn't billed yet … Turn it off temperorily." |
| D-258 | **Consumable (207) and Other (812) items switched off on live too**: none had stock, a bill or a purchase. Only the 72 medicines in use stay on (ids in `.backups/noa-items-switched-off-2026-12-07T06-5*.json`) | Owner, asked after D-257: "For Pharmacy turn off items that aren't in stock and that aren't yet billed, cause only the remaining ones are what they require" |
| D-259 | **An expense can be on credit**, in the same Expense entry: a payment voucher whose one credit line is the supplier (`isCreditBill`). The expense counts on the bill date; cash or bank goes down only when it is paid on the supplier's page. Bill no. required; the same supplier's number is refused twice in a fiscal year | Owner: paid bills work, credit not possible, "for both in same section"; "Yes, add On credit to the Expense screen. It is only deducted from the Cash / Bank whenever it is paid" |
| D-260 | **The Address box suggests as it is typed** (`lib/places.ts`, `clinic/address-input.tsx`): 275 main places of Kathmandu, Lalitpur and Bhaktapur, plus every address already saved on a patient, most used first. Nothing new is stored: an address typed once is offered next time because it is on a patient. It only suggests; what is typed is what is saved. Register / Edit patient and the bookings' "register someone new"; the counter's register box has no Address and was left so | Owner: typing "Bal" should list Balkhu, Balkumari…; "Do only for main cities / places of Kathmandu, Bhaktapur and Lalitpur"; a new one is "created as new, so next time they only type few" |
| D-261 | **Age comes before Gender** wherever a patient is registered or edited (patient form, bookings, the counter) | Owner: "after name the gender comes, then the age, Make it Age then Gender" |
| D-262 | **The counter's register box asks for the Address too, optional** (amends D-260): suggestions as everywhere else; registered offline, it is sent later with the rest | Owner: "Add the Address field in New bill too, keep it optional not madatory" |
| D-263 | **The lab report's header lines up in columns**: on each side the labels, then the colons under one another, then the values (`HeaderLines`, report-sheet.tsx). Same wording, font and height, so pages break where they did; only a name, doctor or address too long for its column (about 6 cm) wraps sooner, under its own value. Reports are drawn when opened, so old ones follow | Owner: the header "looks untidy", with a picture of the aligned layout; existing reports too |
| D-264 | **The report header's right side ends at the right margin** (amends D-263 and the 2083-08-21 start at the centre): as wide as its longest line, its lines still starting together; the left side takes the rest, so long names wrap later | Owner: "the right there's space on the right, can it be fixed too?" |
| D-265 | **"Always show the decimals", ticked per test or value** (0043 `fixed_decimals` on `lab_tests` and `lab_test_parameters`; Lab → Tests, under Formula / Decimals, numbers only). Ticked: zeros are added up to the Decimals (empty = 2), worked out (`formatCalculated(v, d, true)`: 2 → "2.0") or typed (`keptValue` / `padDecimals`: on leaving the box, again when the server saves, and when shown, so results saved before read "2.0" too, approved reports included). A typed value with more decimals is never cut (2.25 stays), "<0.1" and words untouched. **Unticked tests are exactly as before** (D-253 for worked-out values; typed values as typed), so VLDL, TC/HDL, PCV and Uric Acid, already at Decimals 1, do not change. A page opened before 0043 sends no tick and keeps what is saved | Owner, 2083-08-26: LDL/HDL Ratio at Decimals 1 "doesn't show the decimal … if the calculated value or the user types 2 then it shall appear as 2.0"; Triglyceride the same, typed. Asked whether every test should pad: "only for selected ones, not all … for all the existing ones, keep as it is"; the owner ticks the tests themselves (Triglyceride also needs its Decimals set to 1). Typed with more decimals: "leave it as typed". |
| D-266 | **Pre-Booking numbers its rows and totals the day**: an S.N. column on both lists (tests and consultations), and under "Tests and services booked" "Total patients booked for today: N" (another day: its date in words). N counts Waiting and Billed; Cancelled and Did not come are left out and named beside it when there are any | Owner, 2083-08-26: "Add a Serial Number beside that list and add a Total Patient Booked for Today … so they don't need to count each row"; chose "tests list, minus closed". |
| D-267 | **"Cash + QR" is a fourth way to pay at the counter** (0044 `bills.split_qr_paisa`): a bill paid in full, part in cash and part by QR. Two boxes; a box not typed in shows the rest, and two typed amounts must equal the bill or it is not saved. The QR part goes to the main bank and the rest to Cash in hand, in the books and on the day close. Stored as `cash` with the QR part beside it (the CHECK does not move, as D-130); `split` exists only on screen and in the queue (`methodShown`). Part cash, part QR and part owing stays on Dues | Owner, 2083-09-01: patients pay partly in cash and partly by QR; the clinic put the QR part on dues and cleared it at once, and the bill still read Dues. Name chosen over "Part Both" / "PCPB": it says what it is in the words already on the buttons |
*(Add D-036+ as they happen. Assumptions use the `ASSUMPTION:` prefix.)*

---

## SESSION LOG  *(append only — newest at the bottom)*

### Template
```
### C-___  ·  [BS date]  ·  Phase [N]
Built: …(files/features, 2–4 bullets)
Decisions/assumptions: D-___ …(or "none")
Schema changes: …(migration file, or "none")
Broke/fixed: …
Verified: …(which acceptance boxes from Phases.md now pass)
Not built (requested, out of scope): …(or "none")
Next: …(the single most important next step)
```

### Inherited session log (Faarma v1) — index only; **paste the full original entries here and keep them**
- **S-001** · 2083-03-30 · Phase 1 — Next 15 + TS strict + Tailwind v4, tokens/fonts, `0001_init.sql` (21 tables + FEFO index), `lib/bs.ts` + `lib/money.ts` (+22 tests), Auth.js v5 (password + PIN), UI kit, layouts, settings/users, dashboard.
- **S-002** · 2083-03-30 · Phase 2 (+security) — lockout (`0002`), `lib/units.ts` (+13 tests), repos for items/suppliers/batches/purchases/catalog, all Phase-2 screens, `/api/catalog`; 7-part integration acceptance.
- **S-003** · 2083-03-30 · Phase 3 — the POS: `fefo.ts`, `invoice-number.ts`, `bill-calc.ts`, `ingestBill` (idempotent, authoritative FEFO), outbox/held/catalog cache, POS components, thermal + A5 print. `0003`.
- **S-004** · 2083-04-01 · Phase 4 — bill register + detail, sale returns, dashboard (recharts), reports hub + 8 reports, xlsx export, audit screen.
- **S-005** · 2083-04-01 · Phase 5 — CBMS queue + cron, backup/restore (`0004`), PWA via serwist, Nepali label toggle, cron auth, README.
- **S-006** · 2083-04-01 — Rebrand AushadhiPOS → Faarma, PWA icons, cursor/perf fixes, self-contained User Guide (Playwright capture + build scripts).
- **S-007** · 2083-04-01 — UX round 2: required purchase batch/mfg/expiry, collapsible sidebar, progressive disclosure, POS "Back to app", CSP, visual unit picker v1.
- **S-008** · 2083-04-01 — Hard block on overselling across client, server and route (409), outbox surfaces the reason. D-019.
- **S-009** · 2083-04-02 — Pictorial unit picker driven by item `shape` (`0005`), inline POS Unit panel, SVG unit art. D-020/021/022. 68 tests green.

### C-001  ·  2083-05-12  ·  Phase 1 (milestone 1 of 4 — rename)
Built: repo established + git baseline; **rename to ClinicNP** — package `clinicnp` v2.0.0, metadata/title template, `manifest.json`, README, guide scripts, backup filename (`clinicnp-backup-*`), xlsx creator, sidebar preference key; `lib/app-name.ts` (derived name + description, 6 tests); typographic `Wordmark`/`AppMark` replacing the raster Faarma art; IndexedDB `faarma` → `clinicnp` with a verified carry-over; Design.md tokens — Faarma orange **retired**, navy `--color-clinic-*` scale added.
Decisions/assumptions: D-036, D-037, D-038, D-039, D-040 (assumption).
Schema changes: none yet (`0006`/`0007` are milestones 2 and 4).
Broke/fixed: nothing broke. Counter bundle *improved* 140 kB → 135 kB by dropping `next/image` from the POS tree.
Verified: `pnpm build` clean; **74 tests green** (68 inherited + 6 new); browser confirms `<title>` = ClinicNP and the only IndexedDB is `clinicnp`; login, dashboard and counter all read ClinicNP. Vocabulary sweep clean outside `db/migrations/` (D-040).
Not built (requested, out of scope): none.
Next: milestone 2 — `0006_modules_fy.sql`, `lib/modules.ts`, Settings → Modules, and the `requireModule('pharmacy')` retrofit.

### C-002  ·  2083-05-13  ·  Phase 1 (milestones 2-4 + CBMS removal) — PHASE COMPLETE
Built: **CBMS removed** entirely (D-041). **Module system** — `0006_modules_fy.sql`, `lib/modules.ts`, Settings → Modules, retrofit onto 18 pages + 7 actions, nav grouping, derived name/title. **Fiscal years** — status + close-year wizard + selector + closed-year banner + `ClosedFiscalYearError` on every write path; Accountant role wired through. **Stock out** — `0007_stock_out.sql` (stock_moves rebuild), `lib/repos/adjustments.ts`, reason-tile entry screen, register with value-by-reason, detail + 80mm note, xlsx export, and the Expired list re-routed through the one path. **Rate limiting** in our own DB.
Decisions/assumptions: D-041 … D-047.
Schema changes: `0006_modules_fy.sql`, `0007_stock_out.sql` — both applied to the new hosted Turso after a dry run on a scratch copy.
Broke/fixed: **found and fixed a real pharmacy bug (D-046)** — sale returns restored stock to the wrong batch ~44% of the time because allocation order was recovered by ULID sort. This had been mis-recorded as "flaky test isolation" since v1. Also fixed: `createPurchase` briefly lost its fresh-install bootstrap; the seed created a fiscal year with no status.
Verified: 106 tests green, 8 consecutive clean runs (the suite is no longer flaky). Build clean. Browser-verified against the live DB: all 15 pharmacy routes 200 → 404 → 200 on the module toggle; a pharmacy-only install titles itself "Faarma"; a 1-strip supplier return took stock 30 → 20, credited the supplier, wrote the purchase return and a reason-carrying ledger row, and logged the audit entry.
Not built (requested, out of scope): none. Deferred to their scheduled phases: dashboard module-adaptive layout (Phase 4), refunds of closed-year bills into the open year (Phase 4).
Next: Phase 2 — patients, visits and files.

### C-003  ·  2083-05-13  ·  Phase 2 — PHASE COMPLETE
Built: `0008_clinic_core.sql` (patients, visits, attachments + `bills.patient_id/visit_id/kind`). `lib/age.ts` (+18 tests) and `lib/patient-no.ts`. Repos for patients (transactional lifetime numbering, idempotent on the client id, search, duplicate detection, Admin merge), visits (per-year numbering, today's list, cancel-with-reason) and attachments (soft delete + 30-day sweep). `lib/files.ts` + `lib/file-store.ts`. `/api/files/upload`, `/api/files/[id]`, `/api/cron/files-gc`. Screens: patients list, register, patient card with the navy header and visit timeline, edit, merge, Today, visits list, visit detail with vitals, files pending. OPD slip. Clinic nav group.
Decisions/assumptions: D-048 … D-052.
Schema changes: `0008_clinic_core.sql`, applied to the hosted Turso after a scratch dry run.
Broke/fixed: fixed a leap-day bug in the age roll-forward before it shipped (D-051). Hit — and fixed — a build break from importing a runtime value out of a `server-only` repo into a client component (D-050).
Verified: **144 tests green over three consecutive runs**; build clean. Browser-verified against the live DB: registration in 856 ms, duplicate warning inline, visit started, PDF + photo uploaded, **file URL 401 logged out / 200 with `nosniff` signed in, zero storage keys in the page source**, and with the clinic module off all eight clinic routes plus the file route return 404 (200 again when switched back on). Verification data was then removed from the database.
Not built (requested, out of scope): none. Lab results, reference ranges and sample workflow remain out of scope (Rules §2.2) and nothing in this phase approaches them — ClinicNP stores the file it receives and does not read it.
Next: Phase 3 — services, doctors, lab partners, and clinic billing on the shared counter.

### C-004  ·  2083-05-21  ·  Phase 3 — PHASE COMPLETE
Built: `0009_services.sql` and `0010_consultation_groups.sql`. `lib/clinic-calc.ts` (follow-up rule, doctor share, +23 tests). `lib/bill-calc.ts` widened to take service lines and return one set of totals, with per-service VAT and a proportionally shared bill discount — the v1 tests are untouched and still pass, which is the proof the medicine path did not move. Repos for services, doctors and lab partners. Settings → Services / Doctors / Lab partners, all module-gated. Counter: unified search with F3 scoping, the navy patient bar on `P` with inline registration, service line rows with doctor and laboratory pickers, the follow-up notice and its magenta override. `/api/bills` ingest widened; `/api/followup`, `/api/patients`, `/api/patients/search` added. Invoice service block on thermal and A5, plus the lab dispatch slip. Clinic vocabulary in `lib/strings.ts` with Nepali variants. Sample clinic catalog in the seed, every rate flagged as a sample.
Decisions/assumptions: D-053 … D-058.
Schema changes: `0009_services.sql`, `0010_consultation_groups.sql`, both dry-run on a scratch file DB before the hosted Turso.
Broke/fixed: **the outbox dropped service lines and the patient in transit** — a mixed bill left the counter complete and arrived as a medicine-only sale, silently. Found only because the browser check read the saved row back instead of trusting the screen. Fixed and guarded by `tests/outbox.test.ts`. Also removed two NUL bytes a heredoc had left inside `patients.ts`, where a "match nothing" sentinel was meant; it is `NULL` now. Also caught and fixed a nonsense per-line VAT expression and a partner cost that would have double-counted against quantity.
Verified: **211 tests green.** Counter bundle 144 kB against the v1 ceiling of 140 kB — +2.9%, well inside the 15% allowance. Browser-verified against the live database: one search box returning both kinds with tags, F3 narrowing, a service bill refused without a patient, a mixed bill saving as `kind = mixed` with the visit opened and doctor shares of Rs 200 and Rs 240 from snapshotted terms, the follow-up notice in plain words with an override offered, the dispatch slip naming the laboratory, and — offline — an instant search, a provisional slip, nothing in the database, then exactly one bill and one stock movement on reconnect. With the clinic module off every clinic route 404s and a queued service bill is refused 409. Verification data was then removed.
Not built (requested, out of scope): none. Lab **results** remain out of scope (Rules §2.2) — ClinicNP records that a test was sent and what it cost, and stores the file that comes back without reading it.
Next: Phase 4 — clinic back office, ledgers, reports, dashboard.

### C-005  ·  2083-05-21  ·  Phase 4 — PHASE COMPLETE
Built: refunds widened to service lines (nothing returns to stock) and to closed-year bills (recorded in the open year, referencing the original invoice). `lib/repos/clinic-reports.ts`: service revenue, doctor payouts, laboratory ledger with running balance and per-partner statement, patient visit register, new-versus-returning, diagnostics utilisation, and the real "files pending" that retires the Phase 2 stand-in (D-052). Six report screens plus laboratory payment entry, all fiscal-year aware and all exporting to .xlsx. Bill register gained a kind filter and the patient number; bill detail shows both line blocks. Dashboard split four ways with patients seen, registrations, files pending, top services and a two-series trend. Day close gained the four-way split. Audit log gained the whole new vocabulary in plain words. Every clinic screen, report card and export is module-gated.
Decisions/assumptions: D-059 … D-063.
Schema changes: none — Phase 4 is all reads on what Phase 3 laid down, plus `sale_return_service_lines` which 0009 already created.
Broke/fixed: the dashboard trend was drawing a medicine series gross of refunds directly beneath a tile that was net of them — Rs 509 against Rs 9 (D-061). Found by looking at the rendered chart, not by a test. Also found at 390px that the menu still took 232px, leaving 158px of usable screen: a real failure of the owner-on-phone acceptance box, and one my first overflow check passed because the layout scrolls inside a container.
Verified: **227 tests green**, including 16 Phase 4 integration tests where every figure is checked against a hand calculation written into the test — a mixed bill refunded across both kinds, ten consultations at 40%, twelve tests and two payments, and the day-close split reconciling to net sales. Browser-verified against the live database: the register, both bill blocks, a service refund with zero stock movements, all six reports, a laboratory payment moving the balance, five real .xlsx files, and — with the clinic off — no clinic panels, no clinic report cards, and 404 on every clinic report and export. Verified at 390px on dashboard, day close, patient search, laboratory statements, doctor payouts and bill detail. Verification data was then removed.
Not built (requested, out of scope): none. Lab **results** remain out of scope (Rules §2.2).
Next: Phase 5 — resilience, offline registration, and the install.

### C-006  ·  2083-05-21  ·  Phase 5 — PHASE COMPLETE, PROJECT COMPLETE
Built: `offline/patient-outbox.ts` with provisional numbers and an inline patient snapshot on the bill, so the two queues can land in either order. The counter's recent-patients slice, searched locally when the connection is down and said so on screen. "Possible duplicate patients" for post-sync review. One retry loop over both queues, a status chip that counts them together, and a stuck-queue notice after three failures. Backups extended to every table with a file manifest and an after-restore file check; the restore wording now says what a restore actually does. Service worker: nothing that writes is cached, no patient file is cached, and a navigation with no connection lands on a precached offline notice. Recovery from a deploy landing mid-shift. `db/bootstrap.ts` for an empty production start. `scripts/audit.mjs` (module guards, contrast, empty states) and `scripts/a11y.mjs`. `Go-live-checklist.md` and `Deploy.md`. User Guide regenerated with 48 screenshots and three clinic chapters.
Decisions/assumptions: D-064 … D-072.
Schema changes: none. Phase 5 is resilience and packaging on top of what 0006–0010 laid down.
Broke/fixed: the offline fallback did not work — serwist precaches the script that renders a page, not the page, so there was nothing to fall back to and no network to fetch it with; the offline notice is an explicit precache entry now. `db:bootstrap` hashed passwords with sha256 while the app verifies salted scrypt, which would have produced an Admin who could not sign in on the clinic's first morning. `lib/bs.ts` could not be used from any script at all (D-071). The counter's register-a-patient form had no ids, so its labels were not attached to its inputs. Guide chapters collided at six. My first concurrency test fired two write transactions at one SQLite file, which tests the driver's lock rather than the product and left the file locked for the four tests after it.
Verified: **247 tests green**, typecheck clean, sweep clean, audit clean, accessibility clean across seven screens with the rules proven against a page of deliberate faults. Counter bundle 146 kB against the v1 baseline of 140 kB — +4.3%, inside the 15% allowance. Patient search over 2,000 records: worst case 6.8 ms against a 100 ms budget. Verified in a production build on a tablet-sized profile: the service worker installs, the counter opens with no connection, a patient is registered under a provisional number, a mixed bill is billed and printed, nothing reaches the database, and on reconnect there is exactly one patient and one bill, correctly attached.
Not built (requested, out of scope): **CBMS** — the owner dropped it; the dead `cbms_queue` table remains only because 0004 is applied and migrations are append-only, and it is written down in `NOT_BACKED_UP` so nobody wonders. Lab results, reference ranges, sample workflow, EMR, appointments and SMS remain out of scope (Rules §2.2) and nothing was built near them.
Could not be done here: installing as a PWA on a physical Android tablet, and the Vercel deployment itself, both of which need the owner's hardware and account. The behaviour underneath each was verified in a real browser against a production build.
Next: the install. See "Next up" at the top.

### C-007  ·  2083-05-22  ·  Deployment unblocked, and the bug that green tests missed
Vercel refused the deployment. Not a build error — the build completed, then was rejected at `Deploying outputs...` with "Vulnerable version of Next.js detected". `next` 15.1.6 → **15.5.25** (stayed on 15.x; 16 is a major and this was not the week), and `next-auth` beta.25 → **beta.32**, which brings `@auth/core` to 0.41.3 and patches "configuration errors can cause auth checks to fail open". There is no stable Auth.js v5; `latest` is still 4.24.15.

**The company profile could never be saved.** `saveCompany` built an INSERT with fourteen columns, fifteen values and thirteen arguments. It threw `SQLITE_ERROR: 15 values for 14 columns` in the driver every time, the action caught it, and the owner saw "Something went wrong. Please try again." while trying to put the clinic's own name into the software. 247 tests were green because **no test ever called it** (D-074). Fixed, covered by `tests/company.integration.test.ts` (proven to fail without the fix), and the whole class is now mechanical (D-073): 66 INSERTs checked for column/value arity, with a comma splitter that respects quoted strings so `'Kalimati, Kathmandu'` counts as one value.

The `sw.js` "no-response" line reported alongside it was an **aborted RSC link prefetch** — cosmetic, and not why the save failed. Verified after the fix in a browser on a production build with the service worker active: saves, says Saved, survives a reload, zero console errors.

Also corrected: `Deploy.md` told the next person to run `pnpm audit`, which pnpm's own built-in shadows — that line never ran `scripts/audit.mjs` once.

Verified: **250 tests green**, typecheck clean, sweep clean, audit clean, counter bundle 146 kB → **143 kB** on the newer shared chunks. Middleware bypass CVE-2025-29927 confirmed never exploitable here — every page sits under a layout calling `requireUser()` and all 14 API routes guard themselves — checked by sending the bypass header and getting the same redirect to /login as an anonymous request.

### Requested at the first install, not yet built  ·  2083-05-22
The owner walked through how the clinic actually runs. What was asked for, and what is already there:

**Already built, no work needed.** Tests and their rates go in **Settings → Services**, each one carrying its group, rate, whether it is sent to an outside lab (with the partner and what they charge), whether a report is expected back, and whether a doctor is required. **Service groups are fully editable** — create, rename, delete — through `settings/catalog-actions.ts`. Ten are seeded.

**Real work, not yet started.**
1. **Department on a visit is free text.** `visits.department` is a plain string typed by hand; it must become a choice from the service groups (D-075). Until then two spellings of "Ultrasound" are two departments in every report.
2. **The outside-lab workflow has one step, not three.** `bill_service_lines.dispatched_at` and the dispatch slip exist. **Sample collected** and **Report received** do not, and neither does report-received closing that test's part of the visit (D-076).
3. **Opening stock cannot be recorded.** Batches are created only by a purchase. `createBatchWithStock` in `batches.ts:57` takes exactly the right shape — batch number, expiry, cost, quantity, and a **nullable `purchaseId`** — and has **no callers at all**. The count-correction adjustment cannot stand in: `StockOutLineInput` requires an existing `batchId`, so it can only top up a batch that is already there. Today the shelf has to be entered as a fake purchase, which invents a supplier and a payable (D-077).
4. **Lab bill on A4, top half only**, so one sheet carries two bills. `company.print_format` is `thermal | a5` today, and A5 is exactly half of A4 — this may be a stock-and-margins question rather than a new format.
5. **Reports out of the Pharmacy module.** Only four are gated on pharmacy — valuation, expiry, moving, profit. The rest already are not, so this is mostly where they sit in the navigation.
6. **Items and rates** — the owner said items "don't have a rate thing in them, just the units". Rates live on `item_units.selling_rate_paisa`, one per unit. Whether that is the complaint or the requirement is **not yet clear and was not guessed at**.

Still out of scope and not drifted into: lab **results**, reference ranges, EMR, appointments, SMS (Rules §2.2). Recording that a report came back is not recording what it said (D-076).

### C-008  ·  2083-05-23  ·  Racks made real: the map now points at something
The rack map shipped in C-007 could be drawn and could store nothing. There was no way to put a medicine on a shelf, the counter never read `company.rack_display`, and `setItemCellAction` had no callers — a floor plan with an empty floor. The owner asked the right question: what is the use of racks at billing, and how are they linked to the medicines? They were not linked at all.

Researched how other systems do it before building. Marg ERP and Gofrugal both keep stock rack-wise for exactly this purpose — "identify which item is kept in which rack **at the time of billing**" — and both also offer rack-wise stock and expiry reports, which turned out to be the more durable use. Western retail (Lightspeed) stores Aisle/Bay/Shelf/Bin as a text code. **Nobody draws a picture**, because their users are trained staff for whom `A-3-2` is faster to read than a map. The first install's counter staff are not, which is why the picture stays — but the text form had to work too, and now does.

Built: **`cell-picker.tsx`**, the one "where is it kept" control, adapting to whether racks exist (D-078). **`shelf-inspector.tsx`** on Settings → Racks — click a shelf, see what is on it, put things on it, take them off; this is the bulk path, because a shop opening with two hundred items will not visit two hundred edit screens. **The counter** now honours all three `rack_display` modes: off, the shelf written out beside every result, or the map with the cell lit beside the results list. **`/reports/shelf`** — the shop in the order you walk it, with the unshelved last where they read as work remaining, plus an .xlsx export that doubles as a stock-take sheet. **The expiry report** gained a Shelf column and a "Shelf by shelf" ordering, so clearing near-expiry stock is one walk instead of six. `db:seed` now draws two sample racks with the demo medicines on them, because a training database that shows an empty floor plan teaches that the feature does not work.

Decisions/assumptions: D-078 … D-082.
Schema changes: **none.** `0011` and `0012` already created `racks` and the three `items` columns; this session filled them in. **Production needs a deploy, not a migration.**
Broke/fixed: two accessibility defects on the rack page, both from C-007 and both invisible until `scripts/a11y.mjs` was pointed at that screen — the edit and remove buttons were icon-only and announced as "button", and the rack map used 10px and 9px type. The a11y script now covers `/settings/racks` and `/reports/shelf` permanently. Also learned the hard way that `items.rack_id` carries a real enforced foreign key: racks cannot be deleted until the items on them let go, which is why `deleteRack` nulls the cells inside its batch and why `db/reset.ts` lists `items` before `racks`.
Verified: **263 tests green** (13 new in `tests/racks.integration.test.ts`), typecheck clean, sweep clean, audit clean at 76 routes and 69 INSERTs, accessibility clean across 9 screens. The catalog-version tests were mutation-checked — reverting racks out of the version string fails exactly those two and nothing else. Browser-verified against a throwaway seeded file database, 35 checks: the inspector opening on a clicked shelf, an item moved between shelves and the move read back out of the database, all three display modes at the counter (map lit, text only, silent), both reports, the .xlsx download, and — with every rack deleted — the free-text note taking over on both the item form and the counter, with the shelf list saying so instead of drawing an empty table.
Not built (requested, out of scope): the put-away direction (a delivery arriving and the software saying where each item goes) was identified in the research as a real third use and deliberately left out — the first install has not asked for it.
Still open from C-007: department as a pick-list (D-075), sample-collected / report-received (D-076), the opening-stock screen (D-077), A4 top-half printing, reports out of the pharmacy module, and the item-master import. **`print_format = 'a4_half'` is still selectable in Settings and still prints thermal** — the setting landed in C-007 and the template did not.
Next: the owner's call. The A4 template is the smallest real gap; the item import is the largest win before go-live.

### C-009  ·  2083-05-23  ·  The item master stops knowing where things are
The owner read C-008 and pushed back on the part that mattered: "linking the rack thing on the item isn't something I expected — the item is supposed to go public." They are right, and the reason is sharper than "it feels wrong". `items` describes a **product**: Vicks VapoRub comes in a jar, and that is true in every pharmacy in Nepal. Which shelf it sits on is true in exactly one shop. With location on `items`, a shared Nepali catalogue could never be imported — or refreshed later — without trampling what each shop had arranged. C-008 built the right feature on the wrong table.

`0013_furniture_and_locations.sql` moves it. `item_locations` is keyed by item, owned by the installation, and carries the free-text note as well; `items.rack`, `rack_id`, `rack_row` and `rack_col` are **dropped**, so the item master now holds nothing about where anything is (D-083). One location per item today, but a table rather than columns precisely so that "Vicks by the counter and on the back rack" needs one index dropped rather than a schema redesign. No table rebuild was needed — libSQL accepts ALTER … DROP COLUMN, verified against copies of real data before the migration file was written.

Also asked for and built: **racks, shelves and desks** (D-085). One `kind` column, no behaviour attached, no CHECK (D-086). The map draws a desk squared off and a shelf as a thin plank so the plan reads without a legend, and picking a kind reshapes the defaults (a shelf is 1x6, a desk 2x4) only while the name and size still look untouched. And **Stock → Shelves**, the tab the owner asked for: click a shelf, type a name, it is placed, and the search box keeps focus for the next one. Underneath is the list of everything with no place — the honest measure of how far the job has got — with an inline note field for things genuinely kept loose. Settings → Racks became **Settings → Shop layout** and now only draws the room (D-087).

Decisions/assumptions: D-083 … D-087.
Schema changes: **`0013_furniture_and_locations.sql`** — the first migration since 0012, and the first here to drop columns. Dry-run twice against copies of real data (one with cells populated, one with only notes): both carried everything into `item_locations`, both left zero dangling foreign keys.
Broke/fixed: the counter's `PosRack` had no `kind`, so a desk would have drawn as a rack — caught by the catalog-snapshot test, not by looking. `catalogVersion()` had to gain `item_locations`: since 0013 moving a medicine writes only to that table and no longer touches `items.updated_at`, so without it a counter would have kept pointing at the old shelf for as long as its cache lasted. `db/reset.ts` and `backup.ts` both needed the new table in the right order — it points at **both** racks and items.
Verified: **271 tests green** (21 in the rack suite, rewritten around the new model, including one that reads `pragma_table_info('items')` and fails the day somebody puts a location column back). Typecheck, sweep and audit clean at 71 INSERTs; accessibility clean across 10 screens. Counter bundle 145 to **144 kB**. Browser-verified on a fresh 0013 database, **38 checks**: a shelf added through the kind picker and read back out of the database, an item moved between shelves, taken off, and given a written note instead, the item form proven to no longer mention location at all, an item edited without disturbing where it is kept, and the counter still lighting the right cell with the desk drawn beside it.
Not built: the two questions the owner asked — see below. Nothing was half-built toward either.
Next: the item-master import, which this migration was the precondition for.

### Answered at the first install, 2083-05-23 — and still true
**"Can I update stock other than by a purchase?" — No.** `createBatchWithStock` in `batches.ts` takes exactly the right shape, including a nullable `purchaseId`, and has **no callers outside tests** — correcting an earlier note in C-007 that said no callers at all. It also hardcodes `reason = 'purchase'`, so an opening-stock screen needs either a new `'opening'` reason (stock_moves.reason carries a CHECK, so that means a table rebuild) or an accepted lie in the ledger. Recommend the rebuild: opening stock and a purchase are different facts and the day-book should not claim otherwise. Until then the shelf can only be entered as a fake purchase, which invents a supplier and a payable (D-077).

**"Any Excel file at installation, or do we create items one by one?" — One by one, today.** There is **no import path anywhere in the codebase**: `exceljs` appears in exactly one file, `api/export/[report]/route.ts`, and only to write. Items, suppliers and purchases are all hand-entered. For an install with a few hundred medicines that is not acceptable, and it is the largest remaining win before go-live. 0013 was the precondition — an importer can now create missing items and touch neither location, rate nor stock.

### C-010  ·  2083-05-23  ·  The outage I was told about, and the guard that ends it
Production answered **"Application error: a server-side exception has occurred"** with digest 3923158810 on every screen that touched the new table. The cause was the one written down in C-009 as the order not to use: the code from 14012f3 shipped while the database was still at **0012**, so everything reading `item_locations` hit a table that did not exist. I had put that order in `Deploy.md` and then left the migration to somebody else, which is how a documented hazard becomes an outage.

Fixed: backed up production first (38 tables, 91 rows, read back and verified identical), rebuilt a **local replica from that backup** and dry-ran 0013 against the real data — both items carried their cell and their note, every row count unchanged, all four columns gone, `racks.kind` present, zero dangling foreign keys — then ran `pnpm db:migrate` and verified. Production is at 0013 with all 91 rows intact and both medicines still standing on Rack 1 and Rack 2.

Verified afterwards on the live site, signed in, **13 checks**: the dashboard, item list, stock, the new Stock → Shelves, Settings → Shop layout, the shelf list, the expiry report and the counter all load, Rack 1 is still drawn, the medicine still shows against its rack, and there is no 5xx anywhere.

Then the part that matters more than the fix. `db/check.ts` runs at the top of `pnpm build`, and Vercel runs `pnpm build`, so **a deploy can no longer get ahead of the schema** (D-089). It names the database and the missing files when it refuses. It is deliberately hard to trip by accident: it stops a build only when it can positively read `_migrations` and find a file on disk missing from it, and skips with a printed line on anything else — no database configured, no network, no `_migrations` table. Tested in all three states: refuses against a database held at 0012, passes against production, skips against an unreachable host.

Decisions/assumptions: D-088, D-089.
Schema changes: none of its own — this session applied 0013 to production, which C-009 wrote.
Broke/fixed: `db/check.ts` first shipped with its own `.env` parser and failed `tsc` under strict indexing; it now uses `process.loadEnvFile`, the same loader as `db/migrate.ts`, so both are guaranteed to look at the same database.
Verified: 271 tests green, typecheck, audit at 71 INSERTs and sweep all clean, build green with the check in front of it, counter bundle 144 kB.
Still live and still wrong: **`admin` / `admin123` signs in as Owner on the public URL.** I used it again to verify these pages. Flagged in C-008 and unchanged since.
Next: the item-master import.


### C-011  ·  2083-05-25  ·  A real catalogue, one bill, the laboratory queue, and the room

Four things the owner asked for, in the order they were asked.

**211 real medicines, no prices.** `import-templates/pharmacy-items.STARTER.csv` is a working Nepali clinic-pharmacy catalogue — generic names, pack structure, manufacturer where it is known, the five narcotics flagged. Every price column is empty and stays empty: brand names are public, what a shop charges is not, and there is no source for it that is not a guess (D-092). `pnpm db:import-items <file> [--commit]` loads it, shows before it writes, and only ever creates (D-093). That opened a hazard inside the same change — an unpriced medicine billing Rs 0 — so the counter now refuses one and says why, and Items to Set prices lists every unpriced medicine on one screen with a box per unit and one save. The write behind it touches `selling_rate_paisa` and `updated_at` and nothing else, and refuses a bigger pack priced at or below a smaller one.

**One bill, on A4, with the shop's letterhead across the top** (D-090, D-091). The three-format setting is gone. The header is uploaded in Settings to Company, resized in the browser, and stored with the company profile so it prints from any machine with the internet down.

**The laboratory queue** (D-094 to D-097). Billed, then To collect, To send, Awaiting report, Report in, Given out — each a click, each stamped with the time it happened, each undoable. Grouped by bill rather than listed by test, because a patient billed for three tests is one person sitting down once and one needle. Files-pending and the visit's file uploader are gone; `services.sample_type` replaces `keeps_file` and is what the collection screen groups by.

**The shop as a room** (D-098 to D-101). The old screen was a list of racks with arrow buttons nudging them around a chessboard. It is now a floor plan measured in centimetres: drag to move, handles to resize, R to turn, arrow keys to nudge, Alt to ignore the 5 cm grid, undo and redo, zoom and pan, and a properties panel. Racks, shelves, desks, counters, fridges and doors. Overlap, and anything standing outside the room, are drawn as warnings rather than refused. The counter and Stock to Shelves draw the same picture from the same data, so somebody who arranged the room recognises it instantly.

Decisions/assumptions: D-090 to D-101.

Schema changes: **0016** (the lab pipeline: four timestamps and a note on `bill_service_lines`) and **0017** (rebuild `racks` onto centimetres, drop `UNIQUE (pos_x, pos_y)`, add the room's size to `company`). Both applied to production by me (D-088), each after a backup and a dry run against a replica built from the real data. 0017's replica was seeded with four pieces of furniture and two placed medicines, because an empty rebuild proves nothing about whether the conversion carries them; it does — 0 became 0, 1 became 110, 2 became 220, -1 became -110, each kind got its own footprint, and both medicines were still on their shelves afterwards with zero dangling foreign keys.

Broke/fixed: my first stage conditions read `to_collect` as merely "not collected", which put a line stamped as dispatched-but-never-collected — exactly what the old bill-save behaviour produced — on two worklists at once, so clicking it on either said somebody else had moved it. The ladder now excludes every rung above it explicitly, and a test asserts the five stages partition the work exactly.

Verified: 325 tests green across 28 files; typecheck, audit at 73 INSERTs and sweep all clean; build green with the five `/lab` routes at 119 kB, the floor planner at 113 kB and the counter at 145 kB.

Still live and still wrong: **`admin` / `admin123` signs in as Owner on the public URL.** Flagged in C-008, C-009 and C-010.


### C-012  ·  2083-05-25  ·  Going live: the catalogue doubled, the bill trimmed, the test data gone

The owner opened Items and found it empty. **I had run the importer against a scratch database, seen "Created 211 medicines", and reported them as loaded — production had none.** Verifying against the thing I actually changed, rather than against a convenient copy of it, is the whole lesson.

Loaded for real, then extended: **478 products**, 907 units, 358 Medicine / 66 Consumable / 54 Other, ten controlled. The second batch fills what a Nepali counter is actually asked for and the first pass skipped — more antibiotics and strengths, the cardiac and diabetes range, paediatric syrups and drops, dermatology, eye and ear drops, neurology and psychiatry, injectables and IV fluids, orthotics and surgical disposables, Ayurvedic lines (Liv 52, Cystone, Chyawanprash, Zandu, Honitus), infant formula, and the front-of-shop FMCG a pharmacy lives on. Every price column still empty (D-092).

Bill trimmed to what the owner asked for (D-102, D-103) and checked the way it actually prints — a bill saved through the real counter on a scratch database, screenshotted under print media, with a letterhead image in place.

Production cleared with the new `--keep-setup` (D-104): 63 rows gone — six test bills, two visits, one patient, the audit log, a backup record and the rate limits — and patient numbering restarted at 1. Kept: 478 items, 907 units, five pieces of furniture the owner placed at 06:21 that morning, two services, two service groups, the outside laboratory, both logins, the company row and the fiscal year. Zero dangling foreign keys afterwards.

Decisions/assumptions: D-102, D-103, D-104.
Schema changes: none.
Broke/fixed: `db/seed.ts` still wrote `racks.pos_x` / `pos_y`, which 0017 removed — so `pnpm db:seed` threw on any fresh install. Found only because the bill demo needed a seeded database. Fixed to write centimetres.
Verified: 325 tests, typecheck, audit, sweep, build, accessibility clean across 14 screens; the importer re-run as a no-op; the printed bill inspected as an image.
Still live: **`admin` / `admin123`.** The owner has said they will change it themselves.

### C-013  ·  2083-05-25  ·  The front door, the vocabulary, and the handover

The owner's last session before handing the project to a new conversation, so this entry is written to be read cold.

**It started with one screenshot.** The settings screen still showed `PAN: —` above the invoice preview, days after the bill stopped printing PAN. The bill was right; the preview was not, because the preview is drawn by hand rather than by rendering `invoice-a4.tsx` — which needs a whole saved bill to render at all. Fixed, and the reason it drifted is now a comment on it and D-106. The same drift had reached `Go-live-checklist.md`, which still told the installer to check the PAN on the invoice and to watch the edge of 80 mm paper.

**Then the wider version of that complaint.** The owner asked, in effect, for the whole product to be read for sentences that talk like a programmer — naming "Stored in Turso's database" and the bill-preview caption as the kind of thing they never want to see. Every string and every JSX paragraph in `src/` was extracted and read (a first pass missed multi-line JSX, which is exactly where the caption they objected to was living). The voice was already good; four things were genuinely wrong:

- the bill-preview caption (D-113),
- the pricing screen explaining why it exists rather than what to do,
- `storageDescription()` describing a storage misconfiguration to a shopkeeper,
- and the real one: **`stuck-queue.tsx` printed `lastError` verbatim**, so a dropped connection put `TypeError: Failed to fetch` on a counter screen and a server fault put `HTTP 500` there (D-107).

`pnpm sweep` now also refuses vendor names and build vocabulary and says which kind it found (D-112); Rules §1 gained 1a, 1b and 1c.

**The sign-in screen was rebuilt** (D-108 to D-110, D-114). Two halves: the software on the left in sage with the white mark, a headline, five features with icons, and — the only place in the product that says it — `by Infobytes Nepal Pvt. Ltd.` with both support numbers. The clinic's own letterhead sits above the fields on the right, so somebody at a shared machine sees whose system this is before typing into it. Only `company.name` and `company.logoUrl` cross to the browser; both are printed on every bill that leaves the shop. `lib/vendor.ts` is the one home for the maker's name and numbers. Documented as Design.md §9.

**The icons are finally real.** The owner supplied `logo-main.png`, `logo-white.png` and a new `favicon.png`; `public/icons/*.png` had been placeholder Faarma artwork since the rename, listed as a go-live blocker in three previous sessions. `scripts/make-icons.mjs` now derives the 192, 512, maskable and Apple touch icons from the favicon (D-111). That blocker is closed.

Decisions/assumptions: D-106 to D-114.
Schema changes: none. Production untouched all session — read once to confirm the company row, never written.
Broke/fixed: `tests/first-price.integration.test.ts` did not typecheck (a libSQL `execute({ sql })` with no `args`) — it was committed that way last session and my "typecheck clean" claim for C-012 was wrong. The new login test caught a real defect before anyone saw it: at five features the both-modules install silently dropped "Keeps working offline", the most distinctive claim on the screen (D-110). A `pnpm build` run while `pnpm dev` was live failed mid-prerender on `/stock/opening` with a webpack-runtime error naming an innocent page — they share `.next`; now written into Deploy.md.
Verified: 343 tests across 30 files, typecheck, `run audit`, sweep, and a clean `pnpm build` (`/billing` 145 kB, `/login` 128 kB) with no dev server running. Accessibility clean across **15** screens — the sign-in screen is now audited too, before signing in, which it never was. The login screen was screenshotted at 1440, 900 and 390 px wide and read back for the vendor name and both numbers.
Docs: `Memory.md` CURRENT STATE rewritten from production rather than from memory · Rules §1a/1b/1c · Design §9 · Architecture file tree · Deploy (brand artwork, the dev/build clash, the extended sweep) · Go-live-checklist (a standing "where the clinic actually stands" table, §6 rewritten around the admin login, a new §6a for the sign-in screen, print-format line deleted).

**The User Guide had two things in it that should not have been.** It published `admin / admin123` and `bikash / staff123` to the owner in print — twice, once on the welcome card and once in the login section — and its cover was still ruled in the retired Faarma orange `#e87e28`, which Design.md has said never returns since the rename. Both fixed, the accent is now magenta-600, the cover carries the real `logo-main.png` (the `.cover img` CSS rule had been sitting there unused since the guide was written), the welcome card no longer describes ClinicNP as pharmacy-only, and `01-login.png` was re-captured. Rebuilt: 6.5 MB, `node scripts/build-guide.mjs`. **Only that one screenshot was re-captured** — the rest were taken against seeded demo data and re-running the whole capture against production, which now has no bills or patients, would replace a guide full of worked examples with a guide full of empty screens.

**For whoever picks this up next.** The software is ready to trade; everything left needs the clinic in the room. In order: replace `admin`/`admin123` and create real accounts; services, rates and doctors; prices for the 478 medicines (or let the counter set them as they sell, D-105); opening stock with batches and expiry. Two small ones the owner owns: `company.pan_no` is empty, and the invoice footer says `ClincNP` — missing an `i` — on every bill.

Still live: **`admin` / `admin123`.** The owner has said, more than once, that they will change it themselves and that it is not mine to chase. Do not re-raise it unprompted. Do not write it down anywhere as though it were fixed.

### C-014  ·  2083-05-26  ·  Booked consultations, a doctor who can sign in, and an alert that reaches a phone

The owner asked for four things in one message: a Clinic tab for a doctor's booked consultations, a way to configure doctors like laboratories are configured, a Doctor login that sees only their own list on a phone, and an alert — on the phone and by email — the moment a consultation is booked.

**The first thing to say is that this contradicted a standing rule.** Rules §2.4 read "no appointments, no scheduling, no SMS, no patient portal, no telemedicine in v2". It was written to stop the product drifting into a hospital information system, and it was right to be there. The owner asked for this specifically and it is a diary, not a scheduling engine — the first install was keeping it on paper on one desk, which is exactly the failure the software exists to end. Built, and §2.4 rewritten so it says what is now in and what is still firmly out (D-115). Nothing else on that list moved: no SMS, no patient portal, no patient-facing booking, no recurring bookings, no queue numbers, no calendar sync.

**Doctors were already half there.** `doctors`, `lib/repos/doctors.ts`, Settings → Doctors and the doctor-share reports have existed since Phase 3. This session gave a doctor an email, a link to a sign-in, and two alert switches, rather than building a second doctor.

**A booking is not a visit** (D-116). `appointments` is its own table; `visit_id` is set only when somebody actually walks in. Writing a visit at booking time would put people who never came into the day's counts, the doctor's share and every clinic report. Time of day is `HH:MM` text beside `date_ad` and `date_bs` (D-117) — a clinic books "Thursday at 2" in local time and always will.

**Back to back is not a clash** (D-118). The overlap test is strict on both ends, so 2:00 for fifteen minutes and 2:15 are two consecutive patients. Getting that backwards would have the software refuse the way every clinic in the country runs its afternoon. A cancelled booking gives its slot back but stays on the day with its reason (D-119) — "nobody booked" and "somebody unbooked them" must not look the same.

**The booking is saved first and the doctor is told afterwards** (D-120). `lib/notify.ts` throws at nobody: every attempt is written to `alerts_sent` as sent, failed or off, and the front desk is told in one plain line what actually reached the doctor. A mail service having a bad afternoon is not a reason to ask a patient to ring back. Booking with nothing configured at all was run end to end and reports `push off / email off` with the consultation saved.

**The doctor's phone is its own route tree** (`/my`, D-123), not a narrowed back office: one column, thumb-height controls, a bar at the bottom, and their own details with the two alert switches, an on/off for this phone, and a test button. The test button is not a nicety (D-125) — turning alerts on succeeds on every phone including the ones where nothing will ever arrive, and without it the first anybody learns is the morning a patient is waiting.

Decisions/assumptions: D-115 to D-125.
Schema changes: **`0018_consultations.sql`** — `users` rebuilt again for the `doctor` role (third time; the CHECK is still the reason), `doctors` gains `email`, `user_id`, `notify_push`, `notify_email`, plus new `appointments`, `push_devices` and `alerts_sent`. Applied; `foreign_key_check` clean; `users`/`doctors`/`patients` row counts unchanged. **Production has run it.**
New dependency: **`web-push`** and its types (D-121). Alert delivery is RFC 8291 encryption plus a signed token per delivery service — well past the ~50 lines Rules §3 says to hand-roll. Email needed nothing: `lib/email.ts` is one `fetch` at Resend.
Broke/fixed: nothing existing broke. Three things the click-through caught that reading would not have: the clinic module defaults **off** on a fresh company row, so a scratch install 404s every clinic route until it is switched on; `counters` uses `next_value`, not `value`; and a doctor signing in was pushed to `/dashboard` by the login form and only then turned around by the layout — one wasted hop and a flash of somebody else's screen. `/` is now the front door and routes by role, and `manifest.json` starts there too, so an installed app opens on the right screen for whoever holds the phone.
Verified: **374 tests across 33 files**, up from 343 — 31 new in three files: `appointment-types` for the clock arithmetic, `consultations.integration` for idempotency, clashes, cancellation, moving and one doctor not seeing another's list, and `phone-alerts` which encrypts a real browser key and proves the failure is the connection rather than the crypto. Typecheck, sweep, and a clean `pnpm build`. Clicked through the running build against a throwaway database at 1440px as the owner and at 390px as the doctor: the board, a doctor's day, the booking dialog with patient search, a booking that landed, Settings → Doctors, the doctor's list and their details — and the four screens a doctor must not reach, each of which turned them around. `alerts_sent` was also checked with nothing configured, which is how the first install will first see it.
**Not configured yet, and this is the part that needs the owner.** `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` are in `.env.local` for local work only — the live site needs its own pair, generated once with `pnpm alert-keys` and **never changed** (D-122). Email needs `RESEND_API_KEY` and `MAIL_FROM` on a domain Resend has been shown to own. Until each is set the screens say so plainly and bookings still save.
**A note for testing alerts:** the app's offline layer is switched off under `pnpm dev`, so there is nothing installed in the browser to receive an alert. Alerts can only be tested against `pnpm build && pnpm start`, or the deployed site.
Still live: **`admin` / `admin123`.** Untouched, unmentioned to the owner, and not fixed.

### C-015  ·  2083-06-05  ·  Dues and part payments, a rupees-or-percent discount, and a backup that was never kept

The owner asked for three things: bills sold on dues or part payment (medicine and services alike), the patient's details on such a bill as a service bill has them, and a place to track who owes what by name and clear it when the money comes in. Mid-session they added: the bill discount should take rupees **or** a percentage; and — looking at Settings → Backup — where are the "Automatic" backups kept?

**Dues** (D-126 … D-134, D-136). The counter's methods are now Cash · QR · **Dues**; Dues takes *Paying now* (Cash or QR) and shows *Left on dues*, and needs a patient attached exactly as a service does (a typed name on a pharmacy-only install). `lib/dues.ts` is the arithmetic — split at sale, balance, return split, oldest-first allocation, grouping by person — and `lib/repos/dues.ts` the SQL, with `OWED_AT_SALE_SQL` as the one reading of what a bill left owing. A new **Dues** item in the sidebar lists people who owe, biggest first, opening to their bills; *Receive payment* clears the oldest bill first and shows the split before saving; *Paid back* lists payments, which the owner can undo. It reaches the bill page (still owed, payments, receive for this bill), the register (*Owes X* / *Dues cleared*), the patient card, the dashboard, returns (debt first, then cash), the printed bill (*Paid*, *Balance due*) and the day close (money actually taken, left on dues, dues paid back, expected cash). The old whole-bill "Mark paid" and `credit-bills.tsx` are gone; `/bills/credit` redirects.

**Discount** (D-135). A `रू | %` switch on the bill discount in `lib/discount.ts` (`counterTotals`, shared by the pane and the save). Found and fixed on the way: the discount and tendered boxes kept the previous bill's figures after a save while the total silently ignored them.

**Backups — found, not fixed.** The nightly cron and the close-year "backup first" both record a size and keep no file (Known issues). The owner asked only where they are stored, so this is written down and put to them rather than changed.

Schema: **`0019_dues.sql`** (additive). Rehearsed on a replica rebuilt from a full read-only export of production with the real runner: guard refused → 10 statements, row counts unchanged → guard clean; every real trading day's day close identical afterwards. **Not applied to production** — the tool's permission check blocked it; the owner runs it (Deploy.md, "0019 dues"). Backup of production at `backups/prod-before-0019-2026-09-21T12-19-26Z.json`, and `backups/prod-*.json` is now gitignored.
Broke/fixed: planning the production run exposed that pre-0019 code could still write a credit bill with `due_paisa = 0` after the migration, which would read as paid (D-129) — fixed on the read side and tested. `getBillDetail` never joined `patients`, so the bill page never showed a patient number; now it does. The Dues table pushed a phone's screen sideways and wrapped patient numbers; it stacks on a phone now.
Verified: **436 tests across 36 files**, up from 374 (62 new: 61 in `dues.test.ts`, `dues.integration.test.ts` and `discount.test.ts`, one in `outbox.test.ts`), mutation-checked by breaking the return split (5 fail). Typecheck, `run audit` (80 INSERTs), accessibility clean across **16** screens (`/dues` added), sweep clean in `src/`. A real browser against a production build on a seeded scratch database: 50 checks for dues (counter, patient required, dues list, oldest-first split, over-payment refused, toasts, bill page, register, patient card, return split, undo, day close, dashboard, old address, 390 px) and 10 for the discount.
Docs: PRD §4C (new) and the roles table · Architecture §2.5, §3.2–3.3, file tree, §5.7 (new) · Rules §2.10–2.11 · Design sidebar + payment pane + Dues screen · Phases "After Phase 5" with acceptance boxes · Go-live checklist (status, printing, the backup warning, first day) · Deploy "0019 dues". **User Guide** rebuilt (8.0 MB): a new *Dues* chapter and *Selling on dues* / *discount* sections from five new screenshots (`49`–`53`, captured from the seeded sample database, never production), "Credit" wording gone, and the sentence "ClinicNP also backs up nightly on its own" — false — replaced with what is true. Also: a bill of services alone no longer draws an empty medicine table on its bill page.
Not built (requested, out of scope): none. Offered, not built: `रू | %` on the per-line discount boxes; a fix for backups.
Also found: `.env.local` now points at production (see Environment), and the outbox drops the inline patient snapshot (Known issues). Neither changed.
Next: owner runs 0019 on production, commits the rest and deploys; then decide where backups may be kept.

### C-016  ·  2083-06-06  ·  Nepali or English date boxes, an optional manufacture date, backups that are kept, and reading an invoice photo (explored)

The owner asked for: (1) the manufacture date on a purchase made optional; (2) Nepali/English calendars in Opening stock, switchable from Settings — scope chosen when asked: **every date box** — then, mid-session, a small toggle inside the popup too, with the Settings choice as the calendar a box opens in and shows; (3) yes to building the backup store offered in C-015; (4) the feasibility of photographing a supplier invoice and filling the purchase from it — explore only.

**Date boxes** (D-137, `0020`). `lib/calendar-view.ts` lays out either grid and converts English picks back to BS; `DatePickerBS` keeps its BS-text contract and gains the नेपाली | English switch, year jumps, Clear (for optional dates), Escape / click-outside, and a left shift so it stays whole on a phone. The setting is on Settings → Company, read by the `(app)` layout on its own query and handed down by `DateCalendarProvider`. **Mfg date** optional (D-139): validator, form label, and a mfg-after-expiry check on both sides. **Backups** (D-138, D-140): `lib/backups.ts` + `lib/backup-keys.ts`; the nightly cron, Back up now and the year close keep gzipped copies in the private store (`file-store.ts` now also recognises a Vercel-connected `BLOB_STORE_ID`); Settings → Backup says whether backups are on and lists each kept copy with Download (`/api/backup/kept/[id]`, streamed); the year close requires a real backup.
Schema: **`0020_date_calendar.sql`** (one column). Rehearsed with 0019 on a replica of a fresh read-only export of production (42 tables, 3,132 rows): guard refused → 0019 (10 statements) and 0020 (1) with `@verify` counts unchanged → guard clean at 20; every table count and every company field matched; `date_calendar = 'bs'`. **Not applied to production** (permission check; the owner runs it).
Broke/fixed: the first build put the purchase form's "optional" hint under the Mfg box, lifting it out of line with Expiry — seen in the guide screenshot, moved into the label. The wider popup ran 8 px off a 390 px screen — now shifts left. A test that deleted backup rows before their files left copies in `.filestore/` — fixed, and the leftovers removed.
Verified: **468 tests across 40 files** (32 new: `calendar-view` 12 — every day 2020–2034 round-trips — `backup-keys` 7, `backups-kept.integration` 5, `purchase-validator` 5, `company.integration` +3). Typecheck, `run audit`, sweep clean in `src/`, `next build`, accessibility clean across 16 screens, and 33 browser checks on a production build over a seeded scratch database (both calendars, the setting, year jumps, Clear, mfg refused/optional, 390 px, backup-off banner, year close refused then allowed after a download, the download a whole archive).
Docs: PRD §4A.1 step 2, §4D (new), §8.7 · Architecture §2.6–2.7, 0020, tree, §5.8–5.9 (new) · Rules §1.14–1.15 · Design date box + backup status · Phases (three new blocks) · Go-live (status, §0, §7) · Deploy (storage variables, private store steps, cron, "0019 and 0020 together"). **User Guide** rebuilt (8.6 MB): new *Picking a date — Nepali or English*; purchases, company and backup sections rewritten; screenshots `10`, `23`, `26` retaken and `54` added, from the seeded sample database.
**Explored, not built — invoice photo → purchase entry.** Feasible. Recommended shape: photo (phone camera or upload) → server route → Claude Sonnet 5 vision with a structured-output JSON schema (supplier, PAN, invoice no., date as printed, VAT, lines with name/batch/mfg/expiry/qty/free/rate/discount/amount, totals) → **our own code** parses dates, checks each line's arithmetic and the total, matches supplier by PAN and items against the catalogue (remembering a supplier's printed name → item once confirmed) → pre-fills the existing purchase form beside the photo, with doubtful cells marked; the person checks and saves through the unchanged `createPurchaseAction`. About US$0.02–0.05 a page at $2/$10 per million tokens. Needs `ANTHROPIC_API_KEY` + `@anthropic-ai/sdk`, the private store if photos are to be kept, and 10–20 real invoices to tune on. Alternatives weighed: Google Document AI / Azure invoice models (~$0.01/page, generic fields — weak on batch, expiry, free quantity), Mistral OCR (text only, still needs a model to structure it), Tesseract.js (poor on phone photos of tables). PRD §8.7.
Not built (requested, out of scope): none. Also noted: date of birth stays a typed English date (D-137).
Next: owner runs 0019 + 0020, commits, pushes, and connects a private Blob store; then check a *Nightly* backup downloads and restores.

### C-017  ·  2083-06-06  ·  Batch number and expiry on every medicine bill

The owner: "on billing the pharmacy items (medicines) — has the Batch No. and the Expiry Date printed itself on the bill too. It is mandatory."

Found: the A4 bill already had *Batch* and *Expiry* columns, filled at the counter from the FEFO preview and on a reprint from `bill_line_batches`, and the server records a batch for every medicine line or refuses the sale — so a saved medicine line always had a batch. What was not guaranteed: a batch the counter could not find would have printed "—", and a medicine from two batches printed "A, B" / "date, date" in one run of text. Production has never billed a medicine (`bill_lines` = 0), and all 24 of its batches carry a number and an expiry (read-only check).
Built (D-141): `lib/print-batches.ts` (`batchesForPrint`, `expiryForPrint`), shared by the counter and the reprint; the counter refuses to save a medicine line whose batch number or expiry it cannot print, naming the medicine; the bill prints each batch on its own line in both cells, in mono, unwrapped, under *Batch no.* and *Expiry*. `vitest.config.ts` now compiles JSX with the automatic runtime, as Next does, so a test can render the bill.
Verified: **476 tests across 41 files** (8 new in `tests/print-batches.test.tsx`, two of which render the bill to HTML), typecheck. **Printed bill checked in a real browser** (9 checks, seeded scratch database; `next dev` on :3150, because `next build` died out of memory twice while another project's build and server held the machine's last gigabyte): a medicine-only bill and a mixed bill print *Batch no.* and *Expiry* with the batch the stock records say goes first, and the reprint from the bill page prints the same batch and expiry.
Docs: PRD §4B.5 table + §4D.4 · Design §6 (the A4 bill described; thermal kept for reference) · Rules §1.16 · Phases · Go-live §5 · User Guide (making a sale).
Also: production now has 0019 and 0020 (the owner ran them); backups still have no kept copy.

### C-018  ·  2083-06-06  ·  Expiry as MM/YYYY on the bill; a free way to read an invoice photo (explored, checked)

The owner: the expiry printed on a bill should be the English month and year only — 30 December 2026 as `12/2026`. Claude is ruled out for reading invoice photos on cost; find a completely free alternative, explore, ask, run checks — do not build yet. And: the User Guide need not be rebuilt every session; update the other prod-docs as needed.

Built (D-142): `expiryForPrint` returns `MM/YYYY` from the stored AD date; `PrintBatchLine.expiryBs` renamed `expiry`. The counter print and the reprint share it. Tests updated (the owner's own example is one of them).
Docs: PRD §4D.4 · Design §6 · Rules §1.16 · Phases. The User Guide was **not** rebuilt (owner's instruction) — its text names the batch and expiry without a format, so nothing in it is now wrong.
Verified: 476 tests, typecheck, and a real browser print on a seeded scratch database (`next dev`): the counter and the reprint print `02/2028` for a batch stored as 2028-02-04 and `11/2026` for 2026-11-06, and agree.

**Invoice photo → purchase entry, free — explored and checked, not built.** A made-up distributor tax invoice (12 lines; batch numbers built to trip OCR — 0/O, 1/I, 5/S; expiry as MM/YY; free quantities) was rendered as a clean scan, a phone photo (2° tilt, 7° lean, blur, uneven light, JPEG) and a rough photo (5°, 14°, more blur, lower resolution), and scored against its answer key — exact batch / expiry / rate / amount per row, and whether each row's values stayed on one line:

| Engine | Clean scan | Phone photo | Rough photo | Same photos, straightened by hand | Straightened by the free OpenCV step |
|---|---|---|---|---|---|
| **PaddleOCR** (PP-OCRv6 tiny, `ppu-paddle-ocr`, MIT) | 11/12 batches, 12/12 expiry·rate·amount, 11 rows whole | table **not found** | table not found | phone 11–12/12 everything; rough 9–11/12 | phone 10/12 batches, 12/12 expiry·rate, 8 rows whole; rough 9/12, 4 rows |
| Tesseract.js (auto layout) | 10/12, 9 rows whole | 2/12, 0 expiries | 1/12 | 2–3/12 | — |

Read: PaddleOCR reads a flat printed invoice almost perfectly in 1–3 s on this PC's CPU; **tilt defeats every engine**, so a scanner step (find the paper, warp it flat; `ppu-ocv`/OpenCV.js, free) is mandatory, and the crude warp used here stretched the page — a proper one keeps the aspect ratio and lets the person drag the four corners. Tesseract is ruled out for photos. The one misread that nothing can fix alone is 0/O and 1/I inside batch numbers (`MF0I1830` → `MF011830`): the review screen must show the batch cells for an eye check. Numbers misread as letters ("o" for 0) are fixable because the column is known to be numeric. Free cloud tiers were weighed and kept as a fallback only: Gemini's free tier (reads structure directly, but free-tier inputs may be used by Google and limits can change), Azure Document Intelligence F0 (500 pages a month, 2 pages per document, needs an Azure account). The test harness is in the session scratchpad (`ocr-check/`), not the repo.
Questions put to the owner (answers decide the build): how their suppliers' invoices are printed (laser / dot-matrix / handwritten), which device takes the photo and which enters the purchase, whether on-device-only is required or a free cloud fallback is acceptable, multi-page invoices, keeping the photo with the purchase, and 5–10 real photos from different suppliers.

### C-019  ·  2083-06-07  ·  The supplier's discount after the total, and ten real invoices put through the free reader

The owner: no photo kept with the purchase; photos come from a phone and are uploaded; ten real supplier bills are in `bill_photos_example/`; some suppliers give the discount after the total — "add that feature too to make sure the bill is exactly reflected as in the paper"; and what has to be configured for PaddleOCR.

Built (D-143, `0021`): `purchases.bill_discount_paisa` and `rounding_paisa`; `purchaseTotals` now reads in the supplier's order (lines → line discounts → discount on the bill → VAT on what is left → rounding → net total) and caps the discount at what is left; purchase entry grew a `रू | %` *Discount on the bill* box and a *Rounding* box under a "from the supplier's bill" caption; the VAT summary subtracts both discounts and the purchase register adds them into its one column.
Verified: 485 tests across 42 files (9 new in `tests/purchase-bill-discount.test.ts`, pinned to figures off the owner's own invoices), typecheck, `run audit` (SQL arity — the INSERT grew two columns), and a browser run against a seeded scratch database entering the real Remedies invoice: stored subtotal 1,190.40, discount 63.66, rounding 0.26, **net total 1,127.00 — the paper's own figure**; percent mode showed 10% of 1,190.40 = 119.04. Migration rehearsed on a replica of that day's production (43 tables, 3,170 rows): guard refused → 2 statements, counts unchanged → guard clean at 21; production's one purchase came back with both columns at 0.

**The ten real invoices, measured (D-144 for the photo).** Three are **handwritten** (Heal Enterprises ×2, Agama Traders), five **dot-matrix** (Remedies, Surya ×2, K.B. ×2), two **laser** (Navya Jyoti, the same invoice twice). Formats vary wildly: batch and expiry columns exist on the dot-matrix bills (`EXP.DATE` as `2028/02`) and are **absent** from the Navya Jyoti laser bill; free goods appear as `- do -` continuation rows; every one ends with a discount after the total, most with a rounding line. All ten photos arrived through WhatsApp at ~800 px wide — about a quarter of a phone's own resolution.
Scored with an answer key read by eye, counting a row only when one OCR line actually holds its values together (`scratchpad/ocr-check/run-real2.mjs`): **printed bills — 31/33 rows recovered (94%); within those, qty 97%, rate 97%, amount 84%, expiry 74%, batch 65%. Invoice number 57%, total 86%, the discount line 100%, net total 86%.** Handwritten bills return nothing usable. Best settings of those tried: PP-OCRv6 **tiny** with the image upscaled ×2, `per-line`; the small and medium models were **worse** and medium took 15 s a photo; contrast equalisation traded expiry accuracy (−15 pts) for batch accuracy (+7) and row assembly (+10); hard thresholding destroyed the dot-matrix text completely (0%).
Not built: the reader itself. Still open before building — whether photos can be sent at full resolution rather than through WhatsApp, and how the three handwritten suppliers should be handled.

### C-020  ·  2083-06-08  ·  The invoice reader, built

The owner: *"the bills only fill the fields in the purchase entry then user tallys / rechecks with the actual paper then can choose to amend if not exactly reflected then only makes a purchase entry"*, high-resolution photos will be uploaded in the real system, suppliers with no batch or expiry column are left empty, handwritten bills are filled only where readable, and — the question that shaped the screen — what happens to a medicine that is not in the software.

Built (D-145 to D-147): `src/lib/invoice-read/` in four parts, only one of which needs a browser — `ocr.ts` (straighten, scale, PaddleOCR), and the pure `parse.ts`, `match.ts`, `draft.ts`. *Fill from a photo* sits at the top of Purchases → New purchase. No migration, no new table, nothing stored.
What the parser does with a real bill: hinges each row on its expiry column, falls back to the quantity when the expiry is missing or drifted onto its own line, reassembles a batch printed with a space in it, folds a `- do -` FREE row into bonus quantity on the row above, carries the name down a `- do -` row that is a second batch, and reads the closing figures separately (`TOTAL`, `LESS DISCOUNT`, `ROUNDING` including `-0.31`, `NET TOTAL`, and `Net Amount` / `Grand Total` for suppliers who word it differently). Expiry is read as `2028/02`, `06/28` or `12/2026` and dated to the end of that month, which is what makes it print back as `MM/YYYY` (D-142). Matching folds both sides onto one alphabet (O→0, B→8, S→5, I/L→1) so `S0LAY` finds `SOLAY`, and refuses a match it cannot separate from the runner-up, which is what stops `RAB` becoming `RAB 20` rather than `RAB 40`.
Two dead ends worth remembering. `looksLikeMoney` first missed `2754.26` — four integer digits with no thousands mark — which silently lost a bill's net total. And an expiry may be separated by `/` or `-` but never by `.`, or every rate on the page (`8.55`) reads as a date in the 2050s.

**Verified.** 504 tests across 43 files (19 new in `tests/invoice-read.test.ts`, pinned to the OCR text the owner's own bills actually produced, misreadings included), typecheck, `run audit`, sweep, and a production build. In a browser against a seeded scratch database, 22 checks: a flat invoice photo filled **12 of its 12 rows** with batch, quantity, cost and expiry; the same invoice photographed **at an angle** filled 1 of 12 before straightening and **12 of 12** after it; a rough photo said plainly that it read nothing; every line showed the supplier's own wording; the lines were set against the bill's net total; and `purchases` was untouched throughout — the reader writes nothing.

**Not done, deliberately.** A purchase line still requires a batch number and an expiry, so a supplier who prints neither (Navya Jyoti) means typing both off the pack; whether to relax that for Consumable and Other items is the owner's call and was left alone on a live system. Nothing remembers a supplier's wording between bills yet, so a name matched by hand this month is matched by hand again next month — that is the next worthwhile piece and needs a table of its own.

**Gone from the repo.** `bill_photos_example/` was removed by the owner mid-session (it was untracked, so there is nothing to restore); the browser checks now run against the generated invoices in the scratchpad. The measured accuracy on the ten real bills stands in C-019 above, taken from the OCR text those photos produced.

### C-021  ·  2083-06-08  ·  1,080 more medicines for the catalogue

The owner: the shop keeps meeting products the software does not have, 938-odd
is not enough, take it past 2,000 — real products only, nothing invented to pad
the table, and nothing repeated.

Built: `import-templates/pharmacy-items.EXTRA.csv`, **1,080 rows**, in the same
shape the existing importer reads, so nothing in the software changed. Deduped
against a **read-only list of production's own 939 brand names** and against
the 932-row starter, by a key that ignores case, spacing and punctuation — 290
of the names written were already held and were dropped rather than imported
twice. Prices are all blank, as the starter's are: an unpriced item is created
unsellable, which is the honest state for a catalogue that arrives before a
price list. `controlled` is set from the molecule rather than by hand, so the
benzodiazepines, zolpidem, tramadol, pethidine and phenobarbitone come in as
`Yes` and force a patient's name onto the bill.

Coverage: 927 medicines, 56 consumables, 97 other — the second and third brand
of what a counter runs out of first, molecules by name and strength the way a
prescription and a generic range are billed, the paediatric syrups and drops,
the surgical and dressing shelf, rapid test kits, and the ayurvedic and
over-the-counter shelf.

Verified on a scratch database built from `0021`: starter imported (932), then
this file — **1,080 read, 0 rejected, 0 collisions, 1,080 created, 2,012
items, no duplicate brand name, 29 controlled**. Units land as intended
(Tablet → Strip ×10 → Box ×100; one Vial, Tube or Piece for the rest).
Production is at 939, so the same run there lands at **2,019**.

Two things the owner has to accept as guesses, both flagged in the import
README: **strip size is 10** unless the pack is not a strip, and a
**manufacturer is left blank** wherever it was not certain rather than filled
in with something plausible. The reliable way to match exactly what the first install's own
distributors sell is still to import a supplier's price list through the same
importer.

### C-022  ·  2083-06-09  ·  A search box on Items, and the catalogue past 5,000

Three things the owner asked for at once: a search box on Items; an explanation
of why the Items tab showed ~1,180 when C-021 had claimed 2,019; and 5,000 real
pharmacy products, weighted away from the surgical shelf. Also a standing
instruction: **run the migrations and imports myself from now on**, leaving only
`git add`, commit and push to the owner.

**Why the count was short.** The importer wrote one statement at a time — for
1,080 products that is about 3,200 round trips to Turso, and the run was cut off
after 221 of them. Nothing was corrupt, because it only ever creates; it had
simply not finished. `db/import-items.ts` now writes in batches of 50 in a
single transaction each, which is one round trip per batch and makes a medicine
impossible to create without its units. Re-running is still the way to finish an
import that stopped, and that is how production was brought to 2,019.

**The search box** (`src/components/app/items-table.tsx`). The Items page used
to render every row; at 5,000 products that is a page nobody can open or type
into. It is now a client list with a box in front of it that matches brand,
generic and maker, ignoring case, spaces and punctuation, and it draws at most
200 rows at a time and says so. `useDeferredValue` keeps typing smooth. The page
itself stays a server component and passes a plain stock list, because a Map
does not survive the trip to the browser. One trap worth remembering: importing
`isUnpriced` from the items repo pulled `server-only` into the client bundle and
broke the build — the client uses `hasNoPrice` from `lib/units` instead.

**The catalogue** (`import-templates/pharmacy-items.EXTRA2.csv`, 3,181 rows).
Built from compact lists expanded by a script, so a brand family is one line and
the strengths it is really sold in are enumerated by hand rather than generated.
Deduped against a read-only export of production's own names. Production now
holds **5,200 items** — 4,218 medicines, 778 other, 204 consumables — with no
duplicate name, no item missing its units, and 82 controlled.

**Verified.** Dry run then commit on a scratch database built from `0021`
(5,193 items, 0 duplicates, 0 orphans), then the same file on production;
typecheck, 504 tests, audit, a production build, and 14 browser checks against a
5,195-item catalogue: the page opens in 3.4s, draws 200 rows, "telma" narrows to
8, "telmisartan" finds 49 including brands whose names do not contain it, and
typing a whole word takes 1.3s.

**Still the honest gap.** These are real products to the best of my knowledge of
the Indian and Nepali market, not the first install's distributors' actual range. A price
list from Remedies, Surya, K.B. or Navya Jyoti run through the same importer
would be their names, their pack sizes and their spellings — and would match the
invoice reader first time.

### C-023  ·  2083-06-09  ·  A real pharmacy's own item list

The owner sent `items_ref.xlsx` — a stock report out of the software another
Kathmandu pharmacy runs — with one instruction: read the **Prodname column
only**, add what is missing, repeat nothing. The stock, batch numbers, purchase
dates and amounts in that file are that shop's, not the first install's, and none of them
were read.

The sheet is a batch-level stock report, not an item list: 4,970 rows where
`Sn` marks what each row is — 1 a supplier heading, 3 a product's batch, 4 and 5
subtotals. Taking `Prodname` from the `Sn = 3` rows and collapsing the repeats
gave **1,571 distinct products**.

**Two passes of dedupe, because one was not enough.** The exact key (upper case,
punctuation stripped) caught only 52 — that pharmacy writes `PANTOP-40MG` where
the catalogue says `Pantop 40`. A looser key that drops the words for the form
(TAB, CAP, TABLET…) and a bare `MG` after a number caught **72 more**, every one
of them checked by eye and genuine. `ML` and `GM` are deliberately *not*
dropped: 40 ml and 40 mg of the same brand are two different products. 124
dropped, **1,446 created**.

Shapes are read off the product's own name, since no other column was read —
`INJ.` is a vial, `SUSP.` a bottle, `CREAM` a tube, `SUPPOSITORIES` a piece, a
volume in millilitres pours, and everything else is a tablet in strips of 10.
`controlled` is matched on **stems, not whole words**, which is what the sheet
needs: it writes `CLONAZ-0.5MG`, not `Clonazepam`, and the first attempt with
whole-word matching flagged nothing at all.

Production now holds **6,646 items** — 5,664 medicines, 778 other, 204
consumables — no duplicate name, no item missing its units, 84 controlled, and
the 24 batches, 11 bills and 1 purchase untouched. Rehearsed first on a scratch
database built from `0021` with all four catalogue files in order (6,639 items,
0 rejected, 0 duplicates, 0 orphans).

**Left on the table:** the sheet's `Unit` column (TAB, SYP, TUBE…) would set
every pack shape exactly rather than by guessing from the name. It was not read
because the instruction was Prodname only; it is one flag away if the owner
wants it.

### C-024  ·  2083-06-19  ·  Counter shortcuts, purchase prices and payments, the Sohan bill

**Shortcuts.** F2 only worked on the counter, and there it only moved the
cursor. Now F2 opens the counter from any back-office screen and, on the
counter, holds the bill on screen and starts a fresh one (D-148). Every key on
the sheet was pressed in a browser and the sheet rewritten to list exactly what
works, grouped by where the cursor is. Fixed on the way, all real:
**F9 pressed twice, or Enter held in the amount box, could save the same bill
twice** — the saving flag is state, and both presses read it before React
re-rendered; a ref now guards it. **Resuming a held bill dropped its services
and patient and overwrote the bill on screen** (D-149). **Typing a quantity
appended to the 1 already there** (5 became 15); the box now selects itself
and can be empty while a number goes in. **Clicking a line's rate box jumped
the cursor to its quantity.** **With QR chosen, Enter on the empty search went
nowhere**; it lands on Save. Added: F4 for Attach patient (P still works
outside a box that takes words, and never inside the search, where it is the P
of Paracetamol), Esc to clear the search, Enter/Esc in a quantity back to the
search, ↑/↓ between lines, Del moving the cursor to the line left, 1–9 and Esc
in the held tray, `?` from the empty search, and the browser asking before a
reload throws away a bill on screen.

**Purchase entry.** A *Selling price/unit* box on every line, pre-filled with
the item's current price for the pack bought, with the margin under it (D-150,
D-151). A *Paid to the supplier now* block — On credit / Part paid / Paid in
full, by cash, bank or cheque — that becomes a supplier payment saved with the
purchase (D-152); the supplier ledger now shows a payment's note. New lines
start with an expiry four years on (D-153). No migration: production stays on
21.

**Why the Sohan bill read nothing.** The reader itself was fine on the copy the
owner sent (13 of 13). Two things broke it on a real phone photo: a full-size
photo was never scaled down and lost rows, and a photo on its side read nothing
at all (D-154). Then the parser, against this supplier's layout, got several of
its 13 rows wrong: a row wrapped onto two lines lost CALIN LOTION; `FREE` read
as `EREE` / `2.EREE` turned free rows into paid ones priced at the MRP; one
free row was charged Rs 40.84 (the `7.51%` column), which folding into bonus
would have lost; a crooked row put ANOMYCETIN's name on the line above; packs
printed against the name (`CODOPAR TAB 10 TAB`); `NEI TOTAL`; and a total
printed on the line beside its label. All fixed narrowly; the bill now reads
row for row as printed and its 13 lines come to its own TOTAL (6,318.89) and,
after discount and rounding, its NET TOTAL (6,054.00) from both the small and
the full-size photo. The Sohan text is pinned in `tests/invoice-read.test.ts`
beside the other three suppliers, whose expectations did not change.

**Verified:** typecheck clean; 45 files / 523 tests, which include the new
`tests/purchase-entry.test.ts` and `tests/purchase-payments.integration.test.ts`;
audit clean; sweep clean for every changed file (its 7 findings are in
`.kilo/worktrees/` and `.pitch-build/`, untouched). Production build against a
scratch DB, then in Chromium: purchase entry 21/21 (photo → 13 lines and
"matches the net total", nothing saved by the photo; margin 15.3% → below cost →
16.7%; Rs 300 of Rs 1,000 paid by bank recorded with its purchase number, Rs 700
owing on the supplier page; Clavam re-priced 20 / 120 / 600; logged; the
untouched expiry saved four years on) and the counter 27/27 (every key above,
and three runs leaving exactly three bills).

### C-025  ·  2083-06-19  ·  Two-column side menu, and Payables

Built to the owner's picture (D-155). `nav.tsx` puts every group after
Dashboard / New bill into a two-column grid with the last group under a rule;
`sidebar.tsx` goes from 232 to 264 px open. New **Payables** page
(`/payables`, Admin): totals owed in all, to suppliers and to laboratories,
then a row per supplier and per laboratory with anything owing, linking to the
supplier ledger and the laboratory statement. Read-only, no schema change.

**Verified:** typecheck, audit (the page is guarded by `getModules`), sweep
clean for changed files; 523 tests. Built against a scratch DB and checked in
Chromium at 1440 and 1280 wide: no label truncated, the menu does not
overflow, exactly one item active on /payables, /suppliers and /bills, the
folded menu unchanged, and Payables showing Rs 700 owed to the one supplier
with a part-paid purchase and the laboratory section's empty state.

### C-026  ·  2083-07-15  ·  Opening stock: typed dates, a searchable medicine box, rows that copy

Owner asked for three things on `/stock/opening` (and, when asked, the first
two on Purchases too): dates typed as the pack prints them (D-156), a medicine
box that searches as well as drops down (D-157), and Add another medicine
copying the row above (D-158). The row was relaid: labels only, no hints
underneath, so the boxes sit level. Then, at the owner's ask, **one line per
row** wherever the form has 1,038 px (a Tailwind container query on the rows,
so folding the menu counts): fixed columns measured in Plex 14 px to hold the
longest date and unit, medicine taking the rest — a 1366 screen with the menu
open fits; 1280 with it open folds to two lines. Design.md has the widths.
Row keys are now stable on both forms. Then the owner's correction (D-159):
the strips and loose tablets of one batch are two rows saved as **one batch**,
quantities added — D-158's same-batch refusal now applies only to the same
unit twice, or different dates. No migration, nothing run on production.
Verified in Chromium: 10 strips + 7 tablets + 1 box of B-1 saved as one batch
of 167 at 500 paisa a tablet with one stock move; B-2 kept apart; an unchanged
copy and a date mismatch refused; 48 files / 552 tests; `pnpm build`.

**Verified:** typecheck; 47 files / 543 tests (new `tests/date-typing.test.ts`,
`tests/item-search.test.ts`); audit clean; sweep clean bar `.pitch-build/`;
a11y clean on Opening stock; `pnpm build`. Chromium against a scratch DB with
952 items, 43 checks: search, copy, Esc, both refusals, a bad date reverting,
form fitting at 1440/1280/1024/768/390, and three rows saved with the typed
dates read back (2024-11-01, 2029-11-30, 2030-11-30, 2028-03-15). 42 passed;
the 43rd read a toast still on screen from an earlier step — the save it
checks was confirmed from the database instead. The one-line layout: 48 more
checks at 1920/1536/1440/1366 and 1280 (menu open and folded), 1024/768/390,
all passing — one line exactly where expected, no date, unit or amount cut
off (a Baishakh date and a 12,34,500.00 line value), labels unwrapped,
nothing outside the form; the 43-check walk-through re-run on it.

### C-027  ·  2083-07-18  ·  Two stock sheets into production

The owner's `to-import-once/` (the clinic's stock and item record workbook,
73 rows; MED INFO.xlsx, 46 rows) loaded as opening stock (D-160 – D-163).
119 rows → 98 new batches, 14 top-ups of batches entered on 2 Nov, 50 new
items (units chosen per product, unpriced: the counter asks on first sale),
6 unit fixes, 1 empty row skipped. No code or schema change. Done with
one-off scripts in the session scratchpad, not committed: a full export in
the backup format, a replica rebuilt from it, and an importer that re-checks
everything inside one transaction and refuses a second run.

**Verified:** rehearsed on the replica (dry run, commit, refused re-run, app
opened on it: Stock list, counter search, Opening stock box). On production:
dry run identical, commit, then an independent read-back against the
pre-import copy — all 112 stock lines exact, 289 batch ledgers balance,
every prior batch, item and unit unchanged except the 14 top-ups and 6 fixes.
`to-import-once/` deleted on the owner's request.

### C-028  ·  2083-08-03  ·  A second install: Koshi Aarogya Healthcare

The tree was copied from the first install to start **Koshi Aarogya Healthcare
Pvt. Ltd.** (Itahari). Old git history and remote removed; `git init` on `main`,
no commits, no remote (the owner connects one). Removed the first install's
data from the folder: its production backups (patient details), `.filestore`,
`local.db`, test databases, a scratch script and build caches. `node_modules`
had been copied with broken links — reinstalled; `pnpm-workspace.yaml`'s
`allowBuilds` placeholders set (esbuild, sharp yes; protobufjs no).
New Turso database (`kahc-…`), confirmed empty, 21 migrations applied. New
`AUTH_SECRET`, `CRON_SECRET`, VAPID pair. Pharmacy catalogue loaded from the
owner's CSV exports with a one-off scratchpad script: 6,768 items / 14,346
units, no prices, reorder levels 0, one exact duplicate merged, refuses a
second run (D-164). The old clinic name replaced throughout: KAHC where it is
sample or test data, neutral wording where a comment records something that
happened at the first install (so no comment now claims KAHC did it).
Rules §0.3/§0.4/§2.2, PRD and Phases updated for three modules and the Lab.
**Verified:** read back from the KAHC database; typecheck; tests (below).

### C-029  ·  2083-08-03  ·  Roles and permissions; sign-in by password only; the Lab switch

0022 adds `roles` and rebuilds `users` (`role_id`, no `pin_hash`/`role`/`can_edit_rate`);
0023 adds `company.module_lab`. `lib/session.ts` is now permission-based
(`requirePermission` / `assertPermission` / `can` / `getRequestUser` / `homeFor`);
every former `requireAdmin`/`canBill`/`canBook`/`role === …` check (≈150 sites)
maps to a named permission. Settings tabs, the menu and the year bar follow
permissions; Settings → Roles edits them; `/no-access` is where a refused page
lands. Backup carries `roles`; `db:reset` never deletes it. `db:bootstrap`
takes `--lab` and no `--pin`. D-165 – D-167.
**Verified:** typecheck; 49 files / 562 tests (new `tests/permissions.test.ts`);
sweep clean bar `.pitch-build/`; Chromium on a scratch DB, 22 checks (Admin and a
Lab technician: menus, refused pages land on /no-access, `/api/bills` 403,
custom role saved, own account cannot be switched off). 0022/0023 applied to KAHC.
**Next:** lab roles still hold `dashboard.view`, which shows takings — change
their defaults when the lab pages exist.

### C-030  ·  2083-08-03  ·  The Laboratory module

Built from the earlier laboratory product's tabs, in ClinicNP's own style, raw
SQL, one database: 0024 (catalogue, orders, samples, results, versions,
approvals, dispatches, views, signatures, report settings). Bill → order in
`ingestBill`; cancel and full refund cancel the tests. Pages: Lab → Sample
collection (labels), Result entry (live flags against the patient's range),
Approval (comments, up to 3 signatures, send back), Reports (paged A4 print),
Dispatch, order detail (reopen, referred by, urgency, link views), Tests,
Profiles; Settings → Laboratory, Lab report. Counter mints the report code and
prints the QR; bill reprint carries it; `/r/<code>` is public (D-168), fits a
phone. Lab roles start on their queues, not the dashboard. Patients follow
Clinic or Lab. Bill detail, patients, visits, stock pages now check permissions
(some only checked sign-in). Reference folder deleted. D-168 – D-173.
**Verified:** typecheck; 50 files / 573 tests (new `tests/lab.integration.test.ts`,
11 tests); `pnpm build`; Chromium on a scratch DB, 29 checks end to end
(set-up screens, bill through `/api/bills`, label barcode, female range and
L flag, link closed before approval, approval with signature, paged report
"Page 1 of 1", patient link without sign-in, hand-over, every lab page 200).
Found and fixed on the way: paged.js crashing when two layouts overlapped;
"Collected" meaning both a filter and a button; the signature upload saying
"header". 0024 applied to KAHC.

### C-031  ·  2083-08-03  ·  Accounting

Bootstrapped KAHC (owner: Admin `admin` / `admin123` for testing; PAN left as a
placeholder). Built full double-entry accounts (prod-docs/Accounting.md):
0025 (accounts with fixed `sys:` ids, other parties, vouchers, voucher lines,
bank on supplier/lab payments, `bills.cancelled_at`, Accountant gets
`accounts.*`). `repos/ledger.ts` reads every document as journal lines;
`repos/ledger-reports.ts` builds trial balance, P&L by part, balance sheet,
aging and checks; `repos/accounts.ts` keeps the chart, parties and vouchers;
`lib/accounting.ts` holds the voucher rules and aging (pure). Screens under
`/accounts` (Overview, Vouchers, Day book, Parties, Aging, Trial balance,
Profit and loss, Balance sheet, Chart of accounts, Checks, ledgers,
statements), printable, Excel export at `/api/accounts-export/*`. Supplier and
laboratory payment forms ask which bank. Supplier ledger, lab statement and
Payables include openings. Backup and reset know the new tables. D-174 – D-180.
**Verified:** typecheck; 52 files / 594 tests (new `tests/accounting.test.ts`,
14, and `tests/accounting.integration.test.ts`, 7 — every document balances,
the book balances, control accounts equal the Dues list, supplier page,
laboratory balance and shelf value); sweep (only the old .pitch-build lines);
`pnpm build`; Chromium on a scratch DB, 35 checks: every Accounts page 200,
bank and party added, payment numbered and cancelled, transfer, opening with
its balancing line, supplier page shows the opening, bank picker, aging both
ways, P&L by part, balance sheet and trial balance agree, Excel download, phone
width. Found and fixed on the way: "The clinic owes" tile showed a minus.
0025 applied to KAHC.

### C-032  ·  2083-08-05  ·  Sign-in logo, the bgp catalogue, sending tests out from Result entry, the test editor

The sign-in screen got its own logo (`company.brand_logo_url`, 0026; Settings →
Company → Logo), apart from the bill header; KAHC's logo saved. Lab
departments and sample types, then the whole catalogue, copied read-only from
the old installs (nhp first, then replaced from bgp; D-190). The lab flow was
cut to Billing → Sample collection → Result entry → Approval → Reports, with
"Send to another lab" per test in Result entry, per-laboratory price lists and
the books reading one SQL fragment (0027, 0028; D-182 – D-189). The old
counter-side send-out and Dispatch were removed. Lab → Tests was rebuilt as a
list plus a page per test (D-191). `labServiceGroupId` adopts the seeded
`grp_lab` instead of making a second "Laboratory" group.
**Verified:** typecheck; `tests/lab-sendout.integration.test.ts` (8: collection
gate, send, refuse twice, price fills the charge, books = statement = page =
Checks, mixed bill approves, undo reverses on its day, cancelled bill keeps the
charge) and the full suite; Chromium on a scratch DB, 28 checks (no Dispatch,
no old menu, empty before collection, collect, send from the test and the
toolbar, bring back, sugar approved, Reports shows "Vitamin D → City Reference
Lab" and prints only once approved, "1 without a price", price saved and
charged, owed 1,500, statement, Checks, dashboard, phone width on three
screens). 0026 – 0028 applied to KAHC.

### C-033  ·  2083-08-05  ·  Aster rates, four doctors, Blob, a tidy root

Data and housekeeping; no app code changed. Rates from Aster Path Labs' list
set on 222 tests and profiles; 672 missing tests added (D-192). Four doctors
added with Doctor-role logins (Dr. Prabhat B. Pande, Dr. Arun K. Yadav,
Dr. Baidyanath Pradhan, Dr. Ashish Kumar Panthi), no share set. The Blob store
checked: private, and a real nightly backup (`/api/cron/backup`) written and
read back. Root tidied (D-193). A phone-install guide with the doctors'
logins was made for the clinic (gitignored).
**Verified:** dry run of the import on a scratch DB, then the live counts
(930 tests, 52 unpriced); each doctor signed in on a phone-size browser and
landed on their consultations; backup 401 without the cron secret, 200 and
kept with it.

### C-034  ·  2083-08-05  ·  Plain bill numbers, the QR address, a fresh start

The owner's test bill (with its lab order, visit and patient) was deleted and
every counter reset to 1, so KAHC's first real bill is 000001 (owner chose
this). Bill numbers became plain digits and the counter prints only once the
server has numbered the bill (D-194). The report QR follows `PUBLIC_APP_URL`
(D-195). **Verified:** typecheck, the full suite (`tests/public-origin.test.ts`
new), and Chromium on a scratch DB: a lab bill at the counter printed
"000002" with no "(pending)" and a QR on the clinic's address; the register
listed plain numbers; searching 000001 found bill 1.

### C-035  ·  2083-08-06  ·  Packages, transfer and delivery charges, Pre-Booking

Test packages (D-196); transfer charges on payments and delivery for purchases
(D-197, D-198); Pre-Booking with advances (D-199, Prebooking.md); the counter's
first-search fix and Enter in Result entry (D-200). 0029 – 0031 applied to KAHC.
Test bookings are always for a registered patient, picked or registered in the
booking dialog, so Issue bill attaches them at the counter (D-201).
**Verified:** typecheck; the full suite, with `lab-packages`, `payment-charges`
and `prebooking` integration tests new (advance used, handed back, bill
cancelled and refunded, billed once, dues refuse to undo it, books and day close
agree); Chromium on a scratch DB, 27 checks (search typed before the list
arrived, Pre-Booking menu, book, advance and its receipt, Issue bill → counter
banner, advance and To pay, printed bill, Billed with its bill, consultation
advance and close with refund, day close, Enter skips remarks, package, supplier
payment with transfer charge for a bill, delivery voucher, voucher transfer
charge).

### C-036  ·  2083-08-07  ·  Wording, the report layout, one-line purchases, and live production

Em dashes removed from every screen, Quantity on stock forms, a wider menu,
Total on Pre-Booking (D-204). The printed report: heavy low/high values, notes
after the group or at the end for a package, tighter lines (D-202). A purchase
line on one line like Opening stock (D-203). A general ClinicNP user manual
(24 pages, root, gitignored; no KAHC name or logo).
**Live clearing (owner's answers, one by one):** 161 test rows deleted from
KAHC by row id in one transaction: the owner's 2 test patients with their
3 bills, dues, lab orders, visits, appointments, pre-bookings and advance;
test purchases TST1, TST10 and sdf1 with their stock, 2 supplier payments and
the delivery voucher; 13 audit entries about them. Kept (counts read back
equal): items, units, lab tests, profiles, packages, services and rates,
doctors, logins, supplier Tara Medicine Distributors (real), report settings,
signatures, accounts, the 9 setup audit entries, nightly backups, push devices.
Onabet-SD Lotion 30ml back to Not priced; every number restarts at 1. A full
copy of all 72 tables was taken first: `.backups/kahc-before-clearing-test-data-2026-11-23T07-07-41-291Z.json.gz`
(gitignored, patient data). Method (one-off script, not kept in the repo):
list the test records by hand, follow every foreign key from them to collect
child rows, stop if any count differs from what was checked, save the list in
a dry run, re-check it at apply, delete child-first in one `db.batch(..., "write")`.
From here the database is live (Current state).
**Verified:** typecheck; the full suite, 624 tests, with `report-notes` and
`prebooking-patient` new; after the clearing, no rows left in the cleared
tables and the setup counts unchanged.

### C-037  ·  2083-08-08  ·  The bill and report wording, boxed profiles, approval without choosing

The bill (D-205), Gender everywhere (D-206), the report header with the
sample and release dates (D-207, 0032 `lab_orders.received_at`), a box per
profile and bigger signatures (D-208), approval without choosing signatures
(D-209). New `lib/print-format.ts` (Nepal-time dates, amount in words).
**Live clearing (owner's answers):** everything entered on 2083-08-08 was
dummy except the setup. 274 rows deleted by row id in one write batch: the 4
patients (Rijan Paudel, Shiwam Paudel, Roshan Mangal Joshi, Debendra Bdr
Ghimire) with their 4 bills, visits, lab orders (92 tests, 10 samples, values,
approvals, report views), the pre-booking and its item, a dues payment; the
login debendra.ghimire and its 2 failed-sign-in rows; Rack 1; 12 audit entries
about them. Bill, visit, patient, lab order and sample numbers back to 1.
Kept (owner): Dr. Sudhakar Jha, the Ultrasound (A+P) service, the WHOLE BODY
CHECK UP package, the Ultrasound and Electrocardiogram tests, and their audit
entries. Backup first: `.backups/kahc-before-clearing-2083-08-08-2026-11-24T12-06-54-098Z.json.gz`
(72 tables, 23,686 rows, counts read back). Method as C-036 (dry run saved,
re-checked at apply, every row created that day, child-first).
0032 was applied to KAHC the next day, 2083-08-09, once the owner allowed it
(the agent's first run had been refused by the permission check).
**Verified:** typecheck; full suite with `bill-report-format` new and the
package, lab and print tests extended; `pnpm build` on a scratch DB with 0032;
the bill and report rendered and checked in Chromium; after the clearing, the
cleared tables empty, `PRAGMA foreign_key_check` clean, kept counts unchanged.

### C-038  ·  2083-08-09  ·  Height and BMI, vitals by date, Stock ledger, billed-only tests

Height and BMI on the vitals row (D-210, 0033), vitals dated and listed on the
patient's card with the change from last time (D-211), a Vitals button on
Today (D-212), the report header five lines a side with Age / Gender together
and Lab ID No. on the right (D-213), "None" (billed only) lab tests (D-214),
Reports → Stock ledger (D-215). New `lib/vitals.ts`, `repos/stock-ledger.ts`.
Read-only check of live: order 1 holds Ultrasound and ECG as drafts, order 2
has them approved; once the lab sets those two tests to None, order 1's drafts
leave Result entry and order 2's report is unchanged.
0033 applied to KAHC after a full backup (owner allowed it); committed, the owner pushes.
**Verified:** typecheck; full suite with `vitals`, `vitals.integration`,
`stock-ledger.integration` new and the package and report tests extended;
`pnpm build`; Chromium on a scratch DB: Vitals dialog (save, a 7000 pulse
refused, last height used for BMI), the card's vitals table with changes, the
visit page, the Stock ledger (opening 12 Strip, purchase at 11:50 PM on its
Nepal day, closing 13 Strip + 5 Tablet), the test editor's None.

### C-039  ·  2083-08-09  ·  Report notes, the report printed by the browser, an empty lab catalogue

Two notes on every report (D-216, 0034). Print gave blank pages and the
preview repeated its first page: reproduced on a local copy of the live
database built from the backup (order 2, 5 pages with page 1 three times),
traced to the app's print rule and to paged.js giving up on a page; paged.js
removed and the report laid out by the browser (D-217).
**Live (owner's answers):** today's dummy patient DEBENDRA BDR GHIMIRE with
bills 000001 and 000002, the visit, both lab orders (82 tests, values,
approvals, samples) and 2 audit entries deleted; then the whole lab catalogue
(933 tests, 18 profiles and packages, parameters, items, their 951 services,
the Laboratory group) in the same write batch. Kept: departments, sample
types, settings, signatures, the 11 other service groups and their 92
services. All numbers back to 1. Backups before each step:
`.backups/kahc-before-clearing-lab-catalogue-2026-11-25T10-09-06-045Z.json.gz`,
`.backups/kahc-before-0034-2026-11-25T10-11-07-921Z.json.gz`. 0034 applied.
**Verified:** typecheck; full suite (report tests now check the blocks, the
end note once and the page note in the repeating footer); the local copy
printed to PDF: 4 pages, no repeat, "Page X of 4", page note on every page,
end note once on the last, Parasitology kept with its box; after the
clearing `PRAGMA foreign_key_check` clean and kept counts unchanged.

### C-040  ·  2083-08-09  ·  Tests, profiles and the Whole Body Checkup from the owner's photos

The owner photographed another lab's report (7 HEIC photos in
`test and profile details/`, not committed: a patient's results) and asked for
every test on it with its unit, range and method, the profiles, and a package
Whole Body Checkup (wbc, Rs 4000) holding everything (D-219). Entered through
the app's own `saveTest` / `saveProfile` (with audit entries under admin) by a
temporary vitest file, first on a local copy of live rebuilt from the backup,
where billing the package opened all 53 tests under their profiles, then on
live. **Live:** backup before,
`.backups/kahc-before-wbc-catalogue-2026-11-25T10-35-36-250Z.json.gz`; after,
53 tests, 5 parameters, 10 profiles, 1 package, 64 lab services (11 urine
lines not billed alone), 63 audit entries, `PRAGMA foreign_key_check` clean.
**Open:** the eGFR photo is cut off below ">= 90 : Normal", so only that line
is entered; prices for the tests and profiles; "Please correlate with clinical
conditions" can go in Settings → Lab report → At the end of the report.

### C-041  ·  2083-08-09  ·  Calculated results, default results, follow-up booking

Formula, decimals and default result on tests and their values (D-220, 0035):
`lib/lab-formula.ts` (parser, `recalculate` over an order), the test editor's
new fields, Result entry filling calculated boxes and the "Other" text box,
`checkFormulas` on save. Follow-up from the patient's page (D-221).
**Live (owner's go-ahead):** backups
`.backups/kahc-before-0035-2026-11-25T13-40-14-652Z.json.gz` and
`.backups/kahc-before-0035-2026-11-25T13-51-31-008Z.json.gz`; 0035 applied;
the owner's formulas and choices set through `saveTest` by a temporary vitest
file (copy first, then live; audit entries under admin), Stool Routine
Examination added (4 tests, Rs 0). After: 57 tests, 12 groups,
`PRAGMA foreign_key_check` clean.
**Verified:** typecheck; full suite (new `lab-formula.test.ts` with the photo's
CBC, `lab-formula.integration.test.ts`); on a local copy of live in Chromium:
defaults in the boxes, Hb 11.7 / RBC 5.61 gave PCV 35.1, MCV 62.57, MCH 20.86,
MCHC 33.33; N 64 / L 28 / M 6 gave Eosinophils 2; lipid gave VLDL 23.6,
TC/HDL 3.9, LDL/HDL 2.1 (as on the photo); a typed-over PCV stayed and MCV
followed it; emptied, PCV came back from Hb; Colour → Other → typed text
survived a draft save and reload; follow-up with and without a doctor showed
on Pre-Booking, with "Next follow-up" on the patient's page.
**Not done (not asked):** Bilirubin (Indirect) as `{bilitot} - {bilidir}`; eGFR
still typed (its formula needs age and gender: a ready-made choice later).

### C-042  ·  2083-08-09  ·  One note per profile, the duplicate Whole Body service

Result entry: the per-test note and the Remark column replaced by one optional
note after each profile / department box (D-222, `lib/lab-notes.ts`); the
report prints it after the box's last row. **Live:** the unused "Whole Body
Check-up" service (Other) deleted after a backup (D-223); the package stays.
**Verified:** typecheck; full suite (new `lab-notes.test.ts`, a report test for
the box note); on the local copy in Chromium: 14 note boxes on the Whole Body
order (one per profile or department), none per test, no Remark column; a
Lipid note saved on its last test (LDL/HDL Ratio) and came back after a
reload; the printed report showed "Note: …" once after LDL/HDL Ratio, and the
urine note after Crystal.


### C-043  ·  2083-08-11  ·  Tests and profiles from the owner's report files

17 tests, 2 profiles, VDRL into Serology Test and the NCEP table on the lipid
note, from `test_folder/` (D-229). Already there and left as they were: Lipid
Profile, Glucose Fasting / PP, RA Factor, Anti-HCV, HIV, HBsAg, CBC. Entered
through `saveTest` / `saveProfile` with audit entries under admin by a
temporary vitest file (deleted): a backup, a local copy rebuilt from it where
both bills were printed and checked in Chromium (bands on their lines, the
gender line whole, ESR H for a man and not a woman, GGT H for a woman, VDRL
under Serology Test in the package, notes on their lines), then live with a
fresh backup first. **Live:** tests 59 → 76, profiles 14, services +19,
audit +21, `PRAGMA foreign_key_check` clean. Code: notes keep line breaks on
the report, note limit 2,000, a report test for it.
**Verified:** typecheck; full suite 677; every field read back from live.

### C-044  ·  2083-08-11  ·  Accounts in plain words, six tabs

Basic accounting (D-230): tab strip cut to six, four tabs hidden; every label,
column, button, message and permission description in the Accounts section
reworded; balances without Dr / Cr; Summary tiles open Who owes. Also answered
the owner's "where do I record tea at a restaurant" (Entries → Expense, Paid
from Cash, Paid for Miscellaneous expenses or a new head such as "Staff
welfare and refreshments"). New `tests/accounts-view.test.ts`.
**Verified:** typecheck; full suite 682; on a local copy of live (deleted
after) in Chromium with one tea expense: Summary, Expense form, the entry
(In / Out), cash book (Money in / Money out, −300.00), Miscellaneous expenses
(Spent / Taken back), Who owes, Profit and loss ("Loss"), Account heads.
Not committed.

### C-045  ·  2083-08-13  ·  Frequent Test List: rates and new tests

The owner's `Frequent Test List.xlsx` (root, untracked) entered on live (D-231)
through `saveTest` / `saveProfile` / `createService` / `saveSampleType`, with
audit entries under admin, by a temporary vitest file (deleted): a backup, a
local copy rebuilt from it where the load ran and every row was read back,
then live with a fresh backup first. **Live:** tests 76 → 117, profiles 14 →
15, services 181 → 210 (24 old ultrasounds out, 11 in), specimens 11 → 12,
audit +122, `PRAGMA foreign_key_check` clean; live read back identical to the
copy; listTests / getTest / listProfiles read every row. No code change.

### C-046  ·  2083-08-13  ·  A third install: Namo Om Aarogya Healthcare

The KAHC tree, copied to `clinicnp-noa`, made ready for **Namo Om Aarogya
Healthcare Pvt. Ltd.** (owner). Remote `origin` (GitHub `clinicnp-KAHC`)
removed, then git history restarted (owner chose a fresh history; one first
commit, no remote). `node_modules` links were broken by the copy (as at C-028):
reinstalled from the lockfile. KAHC read once with `SELECT` only into a local
copy (73 tables, 22,001 rows; D-233); `.env.local` rewritten with new
`AUTH_SECRET`, `CRON_SECRET`, VAPID pair and `PUBLIC_APP_URL`
`https://clinicnp-noa.infobytesnepal.com`, Turso and Blob left empty for the
owner's new keys. New `db/import-setup.ts` (D-234), what it carries (D-232).
Removed from this folder only (all still in `clinicnp-kahc`): 15 KAHC backups,
the KAHC logo, the KAHC phone-setup PDF, 836 leftover test databases, build
caches. README, Rules §0.4, PRD, Deploy, Design, Phases, Lab, Go-live and the
tests now name NOA where they mean this install; KAHC history kept.
**Verified:** scratch DB: 36 migrations, bootstrap, dry run, load; every row
and field read back identical to the KAHC copy, `PRAGMA foreign_key_check`
clean, a second run refused; typecheck and the full suite (see Current state).
**Next:** NOA's keys; migrate, bootstrap, `db:import-setup --yes` on NOA; NOA's
bill letterhead, sign-in logo and report header (owner is supplying them).

### C-047  ·  2083-08-13  ·  NOA's database: migrated, bootstrapped, setup loaded

The owner's new Turso database (`clinicnp-noa-…`, confirmed empty first):
`pnpm db:migrate` (36), `db:bootstrap` with Pharmacy + Clinic + Lab, name
"Namo Om Aarogya Healthcare Pvt. Ltd.", PAN placeholder `000000000`, Admin
`admin` / `admin123` (owner: they configure company details, bill header, lab
report header/footer and logo themselves), then `db:import-setup` dry run and
`--yes`. `db:bootstrap` did not read `.env.local` (stopped with "not set"):
given the loader migrate uses. Remote `origin` = GitHub
`ShiwamPaudel/clinicnp-noa`, pushed at the owner's request.
**Verified:** every row and field of the 15 loaded tables read back identical
to the KAHC copy; `PRAGMA foreign_key_check` clean; one user, no patients, no
bills; `db:check` up to date (36).

### C-048  ·  2083-08-14  ·  Referring doctor on the bill; no Doctor column

Ref. By picked at the counter from Settings → Doctors, printed under Date /
Time and as the report's "Referred by", Self when none (D-235, 0037). Doctor
column off the printed services; print headers right-aligned where numbers
are. **0037 applied to NOA** after a backup
(`.backups/noa-before-0037-2026-11-30T06-11-53-232Z.json.gz`; NOA had 5 bills
by then, the owner's own; row counts matched). Not applied to KAHC: the owner
runs the same change there from a prompt.
**Verified:** typecheck; full suite 690 (new `referred-by.integration.test.ts`:
kept on bill and order, Self, unknown doctor = Self, rename keeps the name,
idempotent; bill print and report Self tests; outbox field test); Chromium on
a scratch copy: Self + 7 doctors offered, lab bill with a doctor printed
"Ref. By Dr. Sameen Khatiwada", no Doctor column, counter back to Self, bill
page and lab order show the doctor, print headers aligned.

### C-049  ·  2083-08-14  ·  NOA fresh start; package order on the bill

**Live (owner's answers):** NOA's demo records cleared and the numbers reset
(D-236); setup kept. Backup first, live re-checked against it before the one
write batch, read back empty and `PRAGMA foreign_key_check` clean; the demo
nightly backup's file deleted from the store (list empty afterwards).
**Code:** package order set by hand (D-237): `packageSortOrder`,
`LabProfile.contents`, merged ordering in `packageContentsByService`, "Order on
the bill" with ↑ / ↓ in `components/lab/package-manager.tsx`. No migration.
**Verified:** typecheck; full suite 692 (package order through save, counter
list and reprint; `packageSortOrder` unit test); Chromium on a scratch copy:
Whole Body Checkup's 16 entries listed in saved order, Electrocardiogram moved
to the top and saved, the package list showed the new order.

### C-050  ·  2083-08-15  ·  A disclaimer under the signatures on the last page

Third report note (D-238, 0038). **0038 applied to NOA** after a backup
(`.backups/noa-before-0038-2026-12-01T06-10-45-608Z.json.gz`). KAHC prompts
written for the package order (D-237) and this note; not applied to KAHC here.
**Verified:** typecheck; full suite 695 (report sheet: the note once, after the
signatures and the every-page note, only in the last-page foot; empty = no
change; settings round trip); Chromium PDF on a scratch copy with both KAHC
signatures: a 1-test report (1 page) and the Whole Body package (54 tests, 4
pages): pages 1-3 end with signatures and the every-page note, the last page
has signatures, every-page note, then the disclaimer at the bottom, the
ordinary foot fully covered.

### C-051  ·  2083-08-15  ·  NOA's opening stock; today's demo cleared

**Live, data only (D-239):** the owner's `MEDICINE STOCK_NOAH.xlsx` (72 lines)
plus 3 lines from chat recorded as opening stock: 75 batches, 70 items (32
created, 18 amended, 20 priced), cost 0, MRP as the selling price. Today's demo
patients, bills, visits, lab orders and booking deleted, numbers back to 1;
the 4 users kept. Owner chose: cost 0, the sheet's strip sizes, pots only for
Thyronorm / Thyronics, PANTAFAST and PANTAFAST DSR as two named items.
**Verified:** backup restored into a scratch DB (22,008 rows) and the one write
batch rehearsed there; live re-checked against the backup before writing;
read back: demo tables empty, counters 1, every batch's quantity, expiry and
rate as the sheet, Rs 168,708.74 at MRP = the sheet's total, foreign keys
clean; the app's own `stockValuation` / `itemStockMap` / `itemHistory` read 70
items in stock, history "opening". Counter devices hold the demo patients in
their offline copy until they sign out and back in.

### C-052  ·  2083-08-15  ·  Reference text up to 1,000 characters

The owner could not save a note longer than 200 characters on a test. The
only 200 limit in the lab is the reference text, the multi-line box printed in
the report's reference column ("Print as" on a numeric value, "Reference, as
printed" otherwise), which clinics use for notes. `rangeSchema.refText` in
`app/(app)/lab/actions.ts` now allows 1,000 with a plain message; it covers a
test and each of its values. `ref_text` is unbounded TEXT, so no migration. The
age / sex "Print as" of an override stays at 120.
**Verified:** typecheck; full suite 695.

### C-053  ·  2083-08-15  ·  Bills round to the nearest rupee

The owner asked for totals rounded at 50 paisa. Already built and off on NOA,
so switched on in live (D-240), with an audit entry; nothing else changed.
`tests/bill-calc.test.ts` now pins the owner's examples and both sides of 50
paisa. **Verified:** typecheck; full suite 699; live read back `rounding_on = 1`.
Counters pick it up when the billing screen is reloaded.

### C-054  ·  2083-08-16  ·  ".4" becomes "0.4"

The lab types Bilirubin Direct as ".4" and the report printed ".4". Now saved,
shown at result entry (on leaving the box), on the approval panel and on the
report as "0.4" (D-241); old results print "0.4" too. KAHC prompt written for
the same change; not applied to KAHC here.
**Verified:** typecheck; full suite 715 (`tests/lab-number-text.test.ts`: the
tidy and what it leaves alone; `lab.integration`: ".4" saved reads "0.4").

### C-055  ·  2083-08-16  ·  Day close: opening and closing cash, any dates

Day close now shows Cash in hand: opening balance (the day before's closing),
each kind of cash movement, closing balance; a range adds a day-by-day table
(D-242). From / To date pickers with quick choices replace the presets.
**Verified:** typecheck; full suite 719 (`tests/day-close-cash.integration.test.ts`:
the chain, a later cancellation leaving yesterday's closing alone, agreement
with the Cash account, the range summary). Not browser-checked.

### C-056  ·  2083-08-16  ·  Open lab orders follow catalogue edits

The owner changed tests and profiles and wanted bills already made, still
waiting for results, to take the change (D-243). Built the sync, the save
hooks and a button. Reading live NOA to see the actual differences was
blocked by the tool's permission guard, so nothing was applied to live: the
owner presses the button after deploying. Owner allowed a push this time.
**Verified:** typecheck; full suite 721 (`tests/lab-catalogue-follow.integration.test.ts`).
`run audit` and `sweep` fail on files untouched here, exactly as before.

### C-057  ·  2083-08-17  ·  Main bank; Summary shows Cash and Bank only

QR money and bank payments with no bank chosen now read as the main bank
(Siddhartha Bank for NOA, once chosen), on every day (D-244). The Accounts
Summary shows the cash balance and the bank balance only. Migration 0039 is
additive and not applied to NOA here (no access to live); the owner runs it
before deploying. Owner allowed commit and push this time.
**Verified:** typecheck; full suite 722 (`accounting.integration`: the main
bank takes QR, pays unassigned bank payments, book still balances, pickers,
clearing). `run audit` / `sweep` unchanged from before (pre-existing).

### C-058  ·  2083-08-17  ·  Lab report wording, signatures where chosen

Centred department band, one-line smaller method, Cust. No., Results Entered
On, and a setting for signatures on every page or the last page only (D-245).
Day close shows QR money as Bank; Main bank box moved under the account list.
0040 applied to NOA after a backup; read back: setting 0 (every page), 2
active signatures. Owner allowed migrations, commit and push for this work.
**Verified:** typecheck; full suite 727 (`report-notes.test.tsx`: both
placements, with and without a last-page note, nobody signing; the wording
and layout; `lab.integration`: the setting saves and reads back). Print
placement on paper was not checked in a browser.

### C-059  ·  2083-08-17  ·  Test notes after their profile's box

NOA's TFT was billed in the Whole Body Checkup package, so TSH's note went to
the Notes block at the end. Now every profile's notes print right after its
closed table (D-246). Render-only, so existing reports follow; no migration.
**Verified:** typecheck; full suite 728 (`report-notes.test.tsx`: package and
own-billed profile, outside the box, solo test in a package, own-billed test
under its row, no end block, each note once). Not checked on paper.

### C-060  ·  2083-08-17  ·  Page number lifted 3 cm

"Page X of Y" prints 30 mm higher on lab reports (D-247); the page's
content area is 30 mm shorter and the last-page placement uses the same
figure. **Verified:** typecheck; full suite 729 (`report-page.test.tsx`);
Chromium print to PDF measured with PyMuPDF (1.6 mm → 31.8 mm above the edge).

### C-061  ·  2083-08-17  ·  Added tests reach this week's approved reports

RA Factor (added to Bone and Joint Screening) had reached every open Whole Body
Checkup order but not #4, which was fully approved (D-243 left those alone).
Now added tests reach approved orders from the last 7 days (D-248). Running
the sync on live from here was refused by the permission guard; the owner
presses the button after deploying. **Verified:** typecheck; full suite 730
(`lab-catalogue-follow`: 8 days old untouched, today's takes the test on its
collected sample, approved results never removed).

### C-062  ·  2083-08-17  ·  The report cuts its own pages; added tests reach every report

With Margins: None the last page printed two signature rows (the last foot is
painted over the repeating one at a height worked out from the page margin)
and the margin page number vanished. The report now draws whole A4 pages
itself, with "Page X of Y" under the signatures (D-249). RA Factor: the
7-day limit on adding to approved reports is gone (D-248). **Verified:**
typecheck; full suite 737; Chromium print-to-PDF harness (scratchpad, not in
the repo), 7 scenarios all clean, pages looked at as images.

### C-063  ·  2083-08-17  ·  Approved results follow their profile

"Report No. 8" was patient no. 8: lab #4, all 48 approved, RA Factor among
them but billed as a single test of the package, so it printed in its own
table. Approved results now move into the profile the catalogue puts them in
(D-250). Live writes from here are refused by the permission guard (twice
today), so the owner applies it with the button after deploying.
**Verified:** typecheck; full suite 738 (`lab-catalogue-follow`: a package's
single test, approved, moved into its profile, once, still approved).

### C-064  ·  2083-08-17  ·  Signatures the same size

Prakash Mahatara's signature photo was 47% blank paper, so at the shared 66 px
height its ink printed 9.3 mm tall against Rupesh's 15.3 mm. Signatures are
now cropped to their ink when drawn (D-251). **Verified:** typecheck; full
suite 741 (`signature-trim.test.ts`); Chromium print to PDF with the real
images: 15.7 and 15.5 mm; the paging checks still clean.

### C-065  ·  2083-08-17  ·  Profile notes; Pharmacy Sales; expenses read back

Profiles gained a note on the report, after their table (D-252, 0041 applied
to NOA after a backup). Dashboard: "From the shelf" → "Pharmacy Sales". The
owner asked what expenses are recorded: read back from live, 6 entries under
Accounts (expenses Rs 3,350 miscellaneous + Rs 16 bank charges; the rest
salary, a deposit and loan refunds; two Rs 1,237 loan refunds look like one
refund entered twice). **Verified:** typecheck; full suite 744; paging checks.

### C-066  ·  2083-08-17  ·  One bank, and the Rs 1,237 bank gap

Owner: Sales − (Cash in hand + Expenses) should equal the bank. Read back from
live: sales 33,453; cash 3,950 (matches the counter); expenses 3,366 + salary
10,000 (booked to Salaries payable, paid from the bank); so bank should be
16,137; books say 14,900. The 1,237 is payment #5 "Rijan Poudel loan refund"
from the bank, while the same refund is also in cash (#4, with receipt #1
bringing the cash in): likely entered twice; left for the owner to cancel.
Renamed the bank and retired the built-in second bank (data only).

### C-067  ·  2083-08-17  ·  No trailing zeros on calculated values

Calculated values print as 0.8, not 0.80 (D-253), new and already saved;
typed values untouched. **Verified:** typecheck; full suite 747
(`lab-formula.test.ts`, `report-notes.test.tsx`).

### C-068  ·  2083-08-18  ·  NOA's lab catalogue handed to KAHC

The owner wants KAHC's tests, profiles, packages, notes, ranges, formulas,
prices, signatures and report margins exactly as NOA's. Exported them
read-only from NOA (133 tests, 50 values, 15 profiles/packages, 148 prices,
13 departments, 12 sample types, 2 signatures, lab settings without the
letterhead) with a checksum and a prompt for KAHC's session: match by id then
name, update in place, delete KAHC-only rows unless past bills/reports point
at them (then switch off and list), dry run, rehearse on a copy, 0-difference
check. The earlier code-port prompt (C-067 session) must land on KAHC first.

### C-069  ·  2083-08-19  ·  Cancel bill is the only undo; sales returns removed

Checked what Cancel bill did (stock back, books reversed on the day of
cancelling, lab order cancelled, pre-booking advance released, audit) and found
that a return and a cancel on the same bill would give stock and money back
twice; NOA had none. The owner removed sales returns and made cancelling mean
the bill never happened (D-254): later dues payments are now undone with it.
**Verified:** typecheck; full suite 749 (`dues.integration.test.ts`: cash
drawer, stock, bank and patient account back to where they were; cancel refused
after a return); sweep and audit unchanged (1 and 8, both older).

### C-070  ·  2083-08-21  ·  Bold answers, report header, Stock ledger for several, unused medicines off

Built D-255 and D-256, applied 0042 and D-257 to live (each rehearsed on a
local copy; backup first). **Studied only, waiting for the owner:**
(1) *Previous outstanding*: exists as Accounts → Entries → New → Starting
balances (supplier, "Owed by us"). On live two payments of 2083-08-20 have
nothing behind them: Tara Rs 25,742 (bills 3451, 3786; only Rs 1,584 of
purchases recorded) and Tesla Rs 35,000 (none), so both suppliers read as
overpaid. Nothing entered. Patients' old dues have no such screen.
(2) *Consumables bills*: head 5400 "Laboratory reagents and kits" exists
(Laboratory column) and a cash bill can go in as an Expense; on credit there
is no way to owe a supplier without a medicine purchase (entries may not name
suppliers). Proposed: an expense bill on a supplier, no stock.
**Verified:** typecheck; full suite 757 (new `lab-bold.test.tsx`); build; on
the local copy in Chromium: ticks saved, the report bold with the header lined
up, the ledger with one and three medicines.

### C-071  ·  2083-08-21  ·  The rest of the unused items off; credit expense bills proposed

D-258 on live, backup first. Suppliers' opening amounts: the owner's staff will
enter them later; no "Previous outstanding" box for now. **Proposed, waiting:**
one form for paid and credit expense bills, inside Accounts → Entries → Expense:
supplier, bill no., "Paid from" gains "On credit". No migration looks needed:
`party-openings.ts` already reads every voucher line naming a supplier, whatever
the type; what blocks it is `voucherPartyTypes` / `checkVoucher` (a payment must
have a cash or bank line) and the "Opening balance" wording on the supplier page.

### C-072  ·  2083-08-21  ·  Expense bills on credit

Built D-259: Entries → Expense, Paid from "On credit (pay later)"; supplier and
bill no. (optional on a paid bill, where they only lead the description). No
migration. **Verified:** typecheck; full suite 759 (74 files); build; in Chromium on a
local copy: cash and bank unchanged when a credit bill is saved, down when paid;
Payables, the supplier page, a repeated bill number refused, a paid bill as before.

### C-073  ·  2083-08-21  ·  Address suggestions; Age before Gender; a prompt for KAHC

Built D-260 and D-261. **Verified:** typecheck; full suite 767; build; in Chromium
on a local copy: "Bal" lists, keys and click choose, a new address kept and
offered to the next patient, the saved list unreachable, a booking, the order in
all three forms. The owner asked for a prompt to make the same changes in KAHC:
`.backups/kahc-changes-2083-08-21/` (code only; KAHC is in Itahari, so its own
places). Nothing here touches KAHC.

### C-074  ·  2083-08-21  ·  Address on New bill

Built D-262. **Verified:** typecheck; full suite 767; build; in Chromium on a local
copy: registered with an address, without one, and offline (sent later). The KAHC
hand-over (C-073) updated to match.

### C-075  ·  2083-08-22  ·  Report header in columns

Built D-263. **Verified:** typecheck; full suite 769; build on a scratch database;
in Chromium with made-up data, old against new: same header height and page count
(1 and 5 pages), long names wrap under themselves, side margins 12 and 25 mm, PDF.

### C-076  ·  2083-08-22  ·  Report header to the right margin

Built D-264. **Verified:** typecheck; full suite 769; in Chromium with made-up data:
no space on the right, same height and page count, no date wrapped at 110 screen
sizes and zooms, PDF.

### C-077  ·  2083-08-26  ·  Always show the decimals; Pre-Booking S.N. and total; a booking billed under another

Built D-265 (0043) and D-266. **Verified:** typecheck; full suite 775 (75 files;
`lab-formula.test.ts`, `lab-formula.integration.test.ts`); sweep and audit
unchanged (1 and 8, both older); `next build` on a local copy of live with 0043.
0043 rehearsed on that copy (2 statements, row counts equal, re-run a no-op,
`foreign_key_check` clean), then the two tests ticked there through `saveTest`:
only their rows changed; 50 orders' lipid results read as before except
Triglyceride typed whole ("226" → "226.0"). **Applied to live** (the permission check
refused at first); applied once the owner said so (same checks, clean); live catalogue left for the owner to tick.
**Checked for the owner, nothing changed (owner: leave it):** two of the day's
test bookings were billed outside their booking. One bill was made from
*another* patient's Issue bill (same time, same phone): the counter kept that
booking while the patient was swapped for a newly registered duplicate, so the
wrong booking reads Billed and the right one still shows Issue bill. The other
was billed from New Bill with the patient registered again. Both duplicates
are for an Admin to merge. Not built (not asked): a counter guard against
changing the patient on a pre-booking bill.
Hand-over for KAHC (owner asked): `.backups/kahc-changes-2083-08-26/` (`prompt.md` +
`noa-changes.patch`, code, tests and 0043 only). Nothing here touches KAHC.

### C-078  ·  2083-09-01  ·  Cash + QR

Built D-267 (0044): counter, offline queue, `/api/bills`, books, day close, Bills,
the bill's page, print and reprint, cancelling, a pre-booking's advance.
**Verified:** typecheck; full suite 797 (77 files; `split-payment.test.tsx`,
`split-payment.integration.test.ts`); sweep unchanged (1, older); on a local
copy of live from the 0043 backup (112 bills): migrated, row counts equal, re-run a
no-op, and every account, all 433 journal lines and 11 day closes byte for byte the
same under the old code and the new; `next build`; in Chromium there: a split bill,
short and over refused, Enter from box to box, a cash bill after it, one made
offline and sent later, register, bill page, day close. `/billing` loads 157 kB of script (gzip).
**Applied to live** once the owner said so (backup first; same checks, clean);
the owner pushes. The PDF user manual was not rebuilt; the HTML guide was.
Bills cleared through Dues before this still read "Dues" / "Dues cleared".
Hand-over for KAHC (owner asked): `.backups/kahc-changes-2083-09-01/` (`prompt.md` +
`noa-changes.patch`, code, tests and 0044 only). Nothing here touches KAHC.
