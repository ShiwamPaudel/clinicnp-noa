import { describe, it, expect } from "vitest";
import { matchAddresses, PLACES } from "@/lib/places";

describe("the Address box", () => {
  it("offers the places that begin with what was typed", () => {
    expect(matchAddresses("Bal", [])).toEqual(["Balaju", "Balambu", "Balkhu", "Balkot", "Balkumari", "Baluwatar"]);
    expect(matchAddresses("  balk", [])).toEqual(["Balkhu", "Balkot", "Balkumari"]);
    expect(matchAddresses("", [])).toEqual([]);
    expect(matchAddresses("Zzz", [])).toEqual([]);
  });

  it("finds a place by its second word", () => {
    expect(matchAddresses("banesh", [])).toEqual(["Mid Baneshwor", "New Baneshwor", "Old Baneshwor"]);
    expect(matchAddresses("patan dh", [])).toEqual(["Patan Dhoka"]);
  });

  it("offers an address typed before, the clinic's own first, each once", () => {
    expect(matchAddresses("bir", ["BIRGUNJ"])).toEqual(["BIRGUNJ", "Biruwa"]);
    expect(matchAddresses("bal", ["BALKUMARI", "Balthali Tole"]).slice(0, 3)).toEqual(["Balkumari", "Balthali Tole", "Balaju"]);
    expect(matchAddresses("balkum", ["BALKUMARI", "balkumari "])).toEqual(["Balkumari"]);
  });

  it("keeps to capitals for somebody typing in capitals", () => {
    expect(matchAddresses("BALK", [])).toEqual(["BALKHU", "BALKOT", "BALKUMARI"]);
    expect(matchAddresses("B", ["Balkhu"])[0]).toBe("Balkhu");
  });

  it("puts an address typed in full first, and goes quiet when there is nothing more to offer", () => {
    expect(matchAddresses("patan", [])).toEqual(["Patan", "Patan Dhoka"]);
    expect(matchAddresses("Balkhu", [])).toEqual([]);
  });

  it("completes only the part after the last comma", () => {
    expect(matchAddresses("Ward 4, balkh", [])).toEqual(["Ward 4, Balkhu"]);
    expect(matchAddresses("Ward 4,", [])).toEqual([]);
  });

  it("lists every place once", () => {
    expect(new Set(PLACES.map((p) => p.toLowerCase())).size).toBe(PLACES.length);
  });
});
