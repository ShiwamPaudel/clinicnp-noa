/**
 * "Cash + QR" (0044), through the real code: the cash goes to the drawer and
 * the QR to the bank, the day close and the books agree, nothing is owed, and
 * cancelling takes each part back out of where it went.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createClient } from "@libsql/client";
import { readFileSync, rmSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { ulid } from "ulid";
import type { IngestBillInput } from "@/lib/repos/bills";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_FILE = join(__dirname, `split-payment.${process.pid}-${Date.now()}.db`);
process.env.TURSO_DATABASE_URL = `file:${DB_FILE}`;
process.env.TURSO_AUTH_TOKEN = "";

const MIG_DIR = join(__dirname, "..", "db", "migrations");
const ALL = { from: "0001-01-01", to: "9999-12-31" };

function statements(sql: string): string[] {
  return sql
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}

afterAll(() => {
  for (const suffix of ["", "-wal", "-shm"]) {
    try {
      rmSync(`${DB_FILE}${suffix}`, { force: true });
    } catch {
      /* a lingering handle on Windows */
    }
  }
});

let TODAY_AD = "";
let TODAY_BS = "";
let patientId = "";

async function q(sql: string, args: (string | number)[] = []) {
  const { db } = await import("@/lib/db");
  return (await db().execute({ sql, args })).rows;
}

/** One test at `ratePaisa`, paid as given. */
async function sell(o: Partial<IngestBillInput> & { id: string; ratePaisa?: number }) {
  const { ingestBill } = await import("@/lib/repos/bills");
  const { ratePaisa = 150_000, ...rest } = o;
  return ingestBill({
    dateBs: TODAY_BS, dateAd: TODAY_AD, patientName: "Ram Thapa", patientId, paymentMethod: "split", tenderedPaisa: 0,
    billDiscountPaisa: 0, lines: [],
    serviceLines: [{
      id: ulid(), serviceId: "svc_tft", qty: 1, ratePaisa, rateOverridden: true, discountPaisa: 0,
      doctorId: null, labPartnerId: null, followupApplied: false,
    }],
    userId: "u1", clientCreatedAt: new Date().toISOString(), ...rest,
  });
}

/** Debit less credit on an account. */
async function bal(id: string): Promise<number> {
  const { accountTotals } = await import("@/lib/repos/ledger");
  const t = (await accountTotals(ALL.from, ALL.to)).get(id);
  return (t?.drPaisa ?? 0) - (t?.crPaisa ?? 0);
}

async function everyDocumentBalances() {
  const { db } = await import("@/lib/db");
  const { JOURNAL_SQL } = await import("@/lib/repos/ledger");
  const docs = await db().execute({
    sql: `SELECT src, src_id, SUM(dr) AS dr, SUM(cr) AS cr FROM (${JOURNAL_SQL}) GROUP BY src, src_id`,
    args: ALL,
  });
  for (const d of docs.rows) expect([d.src_id, Number(d.dr)]).toEqual([d.src_id, Number(d.cr)]);
}

const stored = async (id: string) => {
  const r = (await q("SELECT payment_method, due_paisa, paid_now_method, split_qr_paisa, tendered_paisa FROM bills WHERE id = ?", [id]))[0]!;
  return [r.payment_method, Number(r.due_paisa), r.paid_now_method, Number(r.split_qr_paisa), Number(r.tendered_paisa)];
};

beforeAll(async () => {
  const { __resetDbForTests } = await import("@/lib/db");
  __resetDbForTests();
  const raw = createClient({ url: `file:${DB_FILE}` });
  for (const f of readdirSync(MIG_DIR).filter((n) => n.endsWith(".sql")).sort()) {
    for (const stmt of statements(readFileSync(join(MIG_DIR, f), "utf8"))) await raw.execute(stmt);
  }
  await raw.execute("INSERT INTO users (id, name, username, password_hash, role_id, created_at) VALUES ('u1','Anita','anita','x','admin','t')");
  await raw.execute("INSERT INTO company (id, name, module_clinic, module_lab, updated_at) VALUES (1, 'Split Check', 1, 1, 't')");
  await raw.execute(
    `INSERT INTO services (id, name, group_id, rate_paisa, active, created_at, updated_at)
     VALUES ('svc_tft','TFT','grp_lab',150000,1,'t','t')`,
  );
  raw.close();

  const { today, toAD, adToIso, bsToDbText } = await import("@/lib/bs");
  const t = today();
  TODAY_BS = bsToDbText(t);
  TODAY_AD = adToIso(toAD(t));
  const { createPatient } = await import("@/lib/repos/patients");
  patientId = (
    await createPatient({ name: "Ram Thapa", sex: "m", ageValue: 50, ageUnit: "y", ageAsOfAd: TODAY_AD, dobAd: null, phone: "", address: "", userId: "u1" })
  ).id;
});

describe("a bill of Rs 1,500 paid Rs 500 in cash and Rs 1,000 by QR", () => {
  it("is stored paid in full, and reads Cash + QR everywhere", async () => {
    await sell({ id: "S1", splitQrPaisa: 100_000, tenderedPaisa: 99_999 });
    // whatever was left in the cash box is not kept: it would print as change
    expect(await stored("S1")).toEqual(["cash", 0, null, 100_000, 0]);
    const { listBills, getBillDetail } = await import("@/lib/repos/bills");
    const row = (await listBills()).find((b) => b.id === "S1")!;
    expect([row.paymentMethod, row.splitQrPaisa, row.balancePaisa]).toEqual(["split", 100_000, 0]);
    const d = (await getBillDetail("S1"))!;
    expect([d.paymentMethod, d.splitQrPaisa, d.totalPaisa]).toEqual(["split", 100_000, 150_000]);
  });

  it("puts Rs 500 in the drawer and Rs 1,000 with the bank, and nothing on dues", async () => {
    expect(await bal("sys:cash")).toBe(50_000);
    expect(await bal("sys:qr")).toBe(100_000);
    expect(await bal("sys:recv_patients")).toBe(0);
    const { duesTotals } = await import("@/lib/repos/dues");
    expect(await duesTotals()).toEqual({ owedPaisa: 0, people: 0 });
    await everyDocumentBalances();
  });

  it("goes into the main bank when one is chosen", async () => {
    const { saveAccount, setMainBank } = await import("@/lib/repos/accounts");
    const bank = await saveAccount({ code: "1020", name: "Sample Bank", grp: "cash_bank", isBank: true, segment: null, note: "", active: true });
    await setMainBank(bank);
    expect([await bal(bank), await bal("sys:qr"), await bal("sys:cash")]).toEqual([100_000, 0, 50_000]);
    await setMainBank(null);
  });

  it("is counted on both lines of the day close, whose cash agrees with cash in hand", async () => {
    const { daySummary } = await import("@/lib/repos/reports");
    const { cashBook } = await import("@/lib/repos/ledger");
    const d = await daySummary(TODAY_AD);
    expect(d.byMethod).toEqual({ cash: 50_000, qr: 100_000, credit: 0, advance: 0 });
    expect(d.grossSalesPaisa).toBe(150_000);
    expect(d.expectedCashPaisa).toBe(50_000);
    expect((await cashBook(TODAY_AD, TODAY_AD)).closingPaisa).toBe(50_000);
  });

  it("is one bill however many times it is sent", async () => {
    const again = await sell({ id: "S1", splitQrPaisa: 100_000 });
    expect(again.alreadyExisted).toBe(true);
    expect(await bal("sys:cash")).toBe(50_000);
    expect(await bal("sys:qr")).toBe(100_000);
  });
});

describe("the edges", () => {
  it("is an ordinary bill when it was all one way, against the server's own total", async () => {
    await sell({ id: "ALLQR", splitQrPaisa: 160_000 });
    await sell({ id: "ALLCASH", splitQrPaisa: 0 });
    expect(await stored("ALLQR")).toEqual(["qr", 0, null, 0, 0]);
    expect(await stored("ALLCASH")).toEqual(["cash", 0, null, 0, 0]);
    expect(await bal("sys:cash")).toBe(50_000 + 150_000);
    expect(await bal("sys:qr")).toBe(100_000 + 150_000);
  });

  it("leaves cash, QR and dues bills exactly as they were, even if a QR part is sent", async () => {
    await sell({ id: "C", paymentMethod: "cash", tenderedPaisa: 200_000, splitQrPaisa: 100_000 });
    await sell({ id: "Q", paymentMethod: "qr" });
    await sell({ id: "D", paymentMethod: "credit", paidNowPaisa: 40_000, paidNowMethod: "qr" });
    expect(await stored("C")).toEqual(["cash", 0, null, 0, 200_000]);
    expect(await stored("Q")).toEqual(["qr", 0, null, 0, 0]);
    expect(await stored("D")).toEqual(["credit", 110_000, "qr", 0, 0]);
    const { daySummary } = await import("@/lib/repos/reports");
    const d = await daySummary(TODAY_AD);
    expect(d.byMethod).toEqual({ cash: 350_000, qr: 440_000, credit: 110_000, advance: 0 });
    expect(d.byMethod.cash + d.byMethod.qr + d.byMethod.credit).toBe(d.grossSalesPaisa);
    expect(await bal("sys:cash")).toBe(350_000);
    expect(await bal("sys:qr")).toBe(440_000);
    await everyDocumentBalances();
  });

  it("cancelled, takes each part back out of where it went", async () => {
    const { cancelBill } = await import("@/lib/repos/bills");
    await cancelBill("S1", "u1");
    expect(await bal("sys:cash")).toBe(300_000);
    expect(await bal("sys:qr")).toBe(340_000);
    await everyDocumentBalances();
  });

  it("after a pre-booking's advance, splits only what was left to pay", async () => {
    const { createTestBooking, receiveAdvance, advanceOnBill } = await import("@/lib/repos/prebookings");
    const prebookingId = await createTestBooking({
      name: "Ram Thapa", phone: "", patientId, dateAd: TODAY_AD, dateBs: TODAY_BS, timeHhmm: "08:00", note: "", serviceIds: ["svc_tft"], userId: "u1",
    });
    await receiveAdvance({ prebookingId, amountPaisa: 30_000, method: "cash", dateAd: TODAY_AD, dateBs: TODAY_BS, note: "", userId: "u1" });
    const before = { cash: await bal("sys:cash"), qr: await bal("sys:qr"), owed: await bal("sys:recv_patients") };
    // Rs 1,500 less the Rs 300 advance: Rs 200 in cash and Rs 1,000 by QR
    await sell({ id: "ADV", prebookingId, splitQrPaisa: 100_000 });
    expect(await stored("ADV")).toEqual(["credit", 30_000, "cash", 100_000, 0]);
    expect((await bal("sys:cash")) - before.cash).toBe(20_000);
    expect((await bal("sys:qr")) - before.qr).toBe(100_000);
    expect(await bal("sys:recv_patients")).toBe(before.owed);
    const { getBillDues } = await import("@/lib/repos/dues");
    const dues = (await getBillDues("ADV"))!;
    expect([dues.paidAtSalePaisa, dues.splitQrPaisa, dues.balancePaisa]).toEqual([120_000, 100_000, 0]);
    expect((await advanceOnBill("ADV"))!.usedPaisa).toBe(30_000);

    const { daySummary } = await import("@/lib/repos/reports");
    const { cashBook } = await import("@/lib/repos/ledger");
    const d = await daySummary(TODAY_AD);
    expect(d.byMethod.cash + d.byMethod.qr + d.byMethod.credit + d.byMethod.advance).toBe(d.grossSalesPaisa);
    expect(d.expectedCashPaisa).toBe((await cashBook(TODAY_AD, TODAY_AD)).closingPaisa);
    await everyDocumentBalances();

    const { cancelBill } = await import("@/lib/repos/bills");
    await cancelBill("ADV", "u1");
    expect([await bal("sys:cash"), await bal("sys:qr")]).toEqual([before.cash, before.qr]);
    await everyDocumentBalances();
  });

  it("the books' own checks are clean", async () => {
    const { bookChecks } = await import("@/lib/repos/ledger-reports");
    const c = await bookChecks();
    expect(c.filter((x) => !x.ok && !x.info).map((x) => x.key)).toEqual([]);
  });
});
