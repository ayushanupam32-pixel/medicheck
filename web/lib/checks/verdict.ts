// The one big answer above the five checks. It only summarises what the three safety checks
// (batch, price, banned) already said, worst first; it never adds a judgement of its own, and it
// never says "safe": the best result is "no alerts found in the lists we checked".
//
// A check that could not run is never hidden. It keeps the verdict from being "clear", and it is
// listed even under an alert or a warning.

import type { ChecksResponse } from "@/lib/run-checks";

export type Verdict = "alert" | "warn" | "partial" | "clear";
export type SafetyCheck = "batch" | "price" | "banned";

export function summarise(data: Pick<ChecksResponse, SafetyCheck>): {
  verdict: Verdict;
  /** The checks that could not be completed. */
  missing: SafetyCheck[];
} {
  const checks: SafetyCheck[] = ["batch", "price", "banned"];
  const has = (status: string) => checks.some((c) => data[c].status === status);
  const missing = checks.filter(
    // "other_unit": there is a ceiling price, but the user has to compare it (syrups, creams).
    (c) => data[c].status === "unknown" || data[c].reason === "other_unit",
  );
  const verdict = has("alert")
    ? "alert"
    : has("warn")
      ? "warn"
      : missing.length
        ? "partial"
        : "clear";
  return { verdict, missing };
}
