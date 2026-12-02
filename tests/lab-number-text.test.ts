import { describe, it, expect } from "vitest";
import { numericValue, tidyNumberText } from "@/lib/lab-flags";

// The lab types ".4" for Bilirubin Direct; the report must say "0.4" (2083-08-16).
describe("tidyNumberText", () => {
  it.each([
    [".4", "0.4"],
    [".5", "0.5"],
    [" .45 ", "0.45"],
    ["-.5", "-0.5"],
    ["+.2", "+0.2"],
  ])("%j reads %j", (typed, shown) => {
    expect(tidyNumberText(typed)).toBe(shown);
    expect(numericValue(tidyNumberText(typed))).toBe(numericValue(typed));
  });

  it.each(["0.4", "12", "4.", "<0.1", ">.5", "Positive", "1.2.3", ".", "", "Nil"])("leaves %j as typed", (typed) => {
    expect(tidyNumberText(typed)).toBe(typed.trim());
  });
});
