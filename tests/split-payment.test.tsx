/**
 * "Cash + QR" (0044): the arithmetic of a bill paid both ways, what the
 * counter accepts in its two boxes, and how the bill prints.
 */
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { methodShown, splitBoxes, splitPaid, splitProblem, SALE_METHOD_LABEL } from "@/lib/dues";
import { ingestBillSchema } from "@/lib/validators";
import { InvoiceA4 } from "@/components/print/invoice-a4";
import type { PrintBill } from "@/lib/print-types";

describe("splitPaid, what the server keeps", () => {
  it("keeps the QR part and leaves the rest as cash", () => {
    expect(splitPaid(150_000, 100_000)).toEqual({ method: "cash", splitQrPaisa: 100_000 });
  });

  it("is an ordinary bill when one of the two comes to nothing", () => {
    expect(splitPaid(150_000, 0)).toEqual({ method: "cash", splitQrPaisa: 0 });
    expect(splitPaid(150_000, 150_000)).toEqual({ method: "qr", splitQrPaisa: 0 });
    // never more by QR than was paid, whatever is sent
    expect(splitPaid(150_000, 200_000)).toEqual({ method: "qr", splitQrPaisa: 0 });
    expect(splitPaid(0, 5_000)).toEqual({ method: "cash", splitQrPaisa: 0 });
    expect(splitPaid(150_000, -5)).toEqual({ method: "cash", splitQrPaisa: 0 });
  });
});

describe("the two boxes at the counter", () => {
  it("fills the box nobody typed in with the rest, whichever it is", () => {
    expect(splitBoxes(150_000, 50_000, null)).toEqual({ cashPaisa: 50_000, qrPaisa: 100_000, offPaisa: 0, ok: true });
    expect(splitBoxes(150_000, null, 100_000)).toEqual({ cashPaisa: 50_000, qrPaisa: 100_000, offPaisa: 0, ok: true });
  });

  it("follows the bill when a line is added after typing one amount", () => {
    expect(splitBoxes(180_000, 50_000, null).qrPaisa).toBe(130_000);
    // both typed: neither figure is changed, the counter is told
    expect(splitBoxes(180_000, 50_000, 100_000)).toEqual({ cashPaisa: 50_000, qrPaisa: 100_000, offPaisa: -30_000, ok: false });
  });

  it("says what is wrong, and accepts only amounts that make the bill", () => {
    const say = (c: number | null, q: number | null, pay = 150_000) => splitProblem(splitBoxes(pay, c, q));
    expect(say(50_000, 100_000)).toBeNull();
    expect(say(null, null)).toMatch(/Enter how much/);
    expect(say(50_000, 70_000)).toMatch(/300.*not paid yet.*Dues/);
    expect(say(50_000, 110_000)).toMatch(/100.*more than the bill/);
    expect(say(200_000, null)).toMatch(/500.*more than the bill/);
    expect(say(150_000, null)).toMatch(/all cash/);
    expect(say(null, 150_000)).toMatch(/all by QR/);
    expect(say(0, null)).toMatch(/all by QR/);
    expect(say(null, null, 0)).toMatch(/nothing to pay/);
  });
});

describe("the word for it", () => {
  it("is Cash + QR only on a paid bill with a QR part", () => {
    expect(SALE_METHOD_LABEL.split).toBe("Cash + QR");
    expect(methodShown("cash", 100)).toBe("split");
    expect(methodShown("cash", 0)).toBe("cash");
    expect(methodShown("qr", 0)).toBe("qr");
    expect(methodShown("credit", 100)).toBe("credit");
  });
});

describe("what the server accepts", () => {
  const payload = (o: Record<string, unknown>) => ({
    id: "B", dateBs: "2083-09-01", dateAd: "2026-12-16", patientName: "", tenderedPaisa: 0, billDiscountPaisa: 0,
    lines: [{ id: "L", itemId: "I", unitLevel: 0, qty: 1, ratePaisa: 100, rateOverridden: false, discountPaisa: 0 }],
    clientCreatedAt: "t", ...o,
  });

  it("refuses a bill paid both ways that does not say how much was by QR", () => {
    expect(ingestBillSchema.safeParse(payload({ paymentMethod: "split" })).success).toBe(false);
    expect(ingestBillSchema.safeParse(payload({ paymentMethod: "split", splitQrPaisa: 10.5 })).success).toBe(false);
    expect(ingestBillSchema.safeParse(payload({ paymentMethod: "split", splitQrPaisa: 60 })).success).toBe(true);
  });

  it("still takes a bill queued before this existed", () => {
    for (const paymentMethod of ["cash", "qr", "credit"]) {
      expect(ingestBillSchema.safeParse(payload({ paymentMethod })).success).toBe(true);
    }
  });
});

describe("the printed bill", () => {
  const print = (o: Partial<PrintBill>) =>
    renderToStaticMarkup(
      <InvoiceA4
        bill={{
          company: { name: "Sample Clinic", address: "", phone: "", panNo: "", ddaNo: "", vatRegistered: false, invoiceFooter: "", logoUrl: null },
          invoiceLabel: "000009", provisional: false, dateTime: "01-09-2083 / 4:00 PM", referredBy: "", patientName: "Ram Thapa",
          serviceLines: [], lines: [], subtotalPaisa: 150_000, billDiscountPaisa: 0, vatPaisa: 0, totalPaisa: 150_000,
          paymentMethod: "cash", tenderedPaisa: 0, changePaisa: 0, userName: "", ...o,
        }}
      />,
    ).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

  it("says Cash + QR, shows both amounts and nothing about dues", () => {
    const t = print({ paymentMethod: "split", splitQrPaisa: 100_000 });
    expect(t).toContain("Payment Cash + QR");
    expect(t).toMatch(/Paid \(Cash\) रू 500\.00 Paid \(QR\) रू 1,000\.00/);
    expect(t).not.toMatch(/Dues|Balance due|Tendered|Change/);
  });

  it("takes a pre-booking's advance off first, at the counter and on the reprint", () => {
    const advance = { usedPaisa: 30_000, labels: "AR-000001", handBackPaisa: 0 };
    const amounts = /Paid \(Cash\) रू 200\.00 Paid \(QR\) रू 1,000\.00/;
    const counter = print({ paymentMethod: "split", splitQrPaisa: 100_000, advance });
    expect(counter).toMatch(amounts);
    expect(counter.match(/Paid \(/g)).toHaveLength(2);
    expect(print({ paymentMethod: "credit", splitQrPaisa: 100_000, paidNowPaisa: 120_000, paidNowMethod: "cash", duePaisa: 0, advance })).toMatch(amounts);
  });

  it("leaves every other bill as it was", () => {
    expect(print({})).not.toContain("Paid (");
    expect(print({ paymentMethod: "qr" })).not.toContain("Paid (");
    expect(print({ paymentMethod: "credit", paidNowPaisa: 50_000, paidNowMethod: "qr", duePaisa: 100_000 })).toMatch(
      /Paid \(QR\) रू 500\.00 Balance due रू 1,000\.00/,
    );
  });
});
