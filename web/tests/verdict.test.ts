import { describe, expect, it } from "vitest";
import { summarise } from "@/lib/checks/verdict";

type Input = Parameters<typeof summarise>[0];

/** Three check results; only `status` and `reason` matter to the verdict. */
const checks = (batch: string, price: string, banned: string, priceReason = "within") =>
  ({
    batch: { status: batch, reason: "not_found" },
    price: { status: price, reason: priceReason },
    banned: { status: banned, reason: "not_listed" },
  }) as unknown as Input;

describe("summarise", () => {
  it("is clear only when every safety check ran and found nothing", () => {
    expect(summarise(checks("ok", "ok", "ok"))).toEqual({ verdict: "clear", missing: [] });
  });

  it("counts a medicine with no ceiling price as checked", () => {
    expect(summarise(checks("ok", "na", "ok", "not_scheduled")).verdict).toBe("clear");
  });

  it("is never clear when a check could not run, and names it", () => {
    expect(summarise(checks("unknown", "ok", "ok"))).toEqual({
      verdict: "partial",
      missing: ["batch"],
    });
    expect(summarise(checks("ok", "na", "ok", "other_unit"))).toEqual({
      verdict: "partial",
      missing: ["price"],
    });
  });

  it("puts an alert above everything and still lists what was not checked", () => {
    expect(summarise(checks("alert", "warn", "unknown"))).toEqual({
      verdict: "alert",
      missing: ["banned"],
    });
    expect(summarise(checks("ok", "ok", "alert")).verdict).toBe("alert");
  });

  it("puts a warning above an incomplete check", () => {
    expect(summarise(checks("unknown", "warn", "ok"))).toEqual({
      verdict: "warn",
      missing: ["batch"],
    });
  });
});
