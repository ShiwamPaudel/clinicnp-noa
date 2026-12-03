/**
 * The printed report's page box (owner, 2083-08-17, from a printed report):
 * "Page X of Y" prints about 3 cm above the paper's edge, and the last-page
 * placement measures the page with the same margin.
 */
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ReportPrintView } from "@/components/lab/report-print-view";
import type { ReportViewData } from "@/components/lab/report-sheet";
import { PAGE_BOTTOM_MARGIN_MM, PAGE_CONTENT_MM, PAGE_NUMBER_LIFT_MM } from "@/lib/report-page";

const d: ReportViewData = {
  company: { name: "Sample Health Clinic", address: "", phone: "" },
  headerImage: "", footerImage: "", margins: { topMm: 10, bottomMm: 10, xMm: 10 }, pageNote: "", endNote: "",
  patient: { name: "Ram Thapa", patientNo: "P-000001", age: "52 Y", gender: "Male", phone: "", address: "" },
  order: { orderNo: "LAB-000001", invoiceLabel: "000001", referredBy: "", collectedOn: "", receivedOn: "", releasedOn: "" },
  sections: [], signatories: [], qrDataUrl: "", publicUrl: "", barcodeDataUrl: "",
};

describe("the page number on a printed report", () => {
  it("sits 30 mm higher than the old 7 mm strip at the paper's edge", () => {
    expect(PAGE_NUMBER_LIFT_MM).toBe(30);
    expect(PAGE_BOTTOM_MARGIN_MM).toBe(37);
    expect(PAGE_CONTENT_MM).toBe(260);
    const html = renderToStaticMarkup(<ReportPrintView d={d} />);
    expect(html).toContain("margin: 0 0 37mm 0;");
    expect(html).toMatch(/@bottom-center \{ content: "Page " counter\(page\) " of " counter\(pages\);[^}]*padding-bottom: 30mm; \}/);
  });
});
