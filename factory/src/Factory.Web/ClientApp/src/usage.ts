import type { UsageTotals } from "./types";

export const NANO_AIU_PER_CREDIT = 1_000_000_000;
export const USD_PER_CREDIT = 0.01;
export const PROVIDERS: Record<string, string> = { copilot: "GitHub Copilot", foundry: "Microsoft Foundry" };

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 4 });
const smallUsd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 11 });

export function copilotCost(t: Pick<UsageTotals, "nanoAiu" | "creditsStatus">): string | null {
  if (t.creditsStatus === "notApplicable" || t.creditsStatus === "unavailable" || t.nanoAiu == null) return null;
  const cost = t.nanoAiu / NANO_AIU_PER_CREDIT * USD_PER_CREDIT;
  const partial = t.creditsStatus === "partial";
  const amount = cost > 0 && cost < 0.0001
    ? smallUsd.format(cost)
    : usd.format(partial ? Math.floor(t.nanoAiu / 10_000_000) / 10_000 : cost);
  return `${partial ? "≥ " : ""}${amount} USD`;
}

export function formatTokens(n: number | null | undefined): string {
  if (n == null) return "not reported";
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, "")}k`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}

export function formatCredits(nanoAiu: number, lowerBound = false): string {
  const c = nanoAiu / NANO_AIU_PER_CREDIT;
  if (lowerBound) {
    if (c === 0) return "0";
    if (c < 0.01) return c.toFixed(9).replace(/0+$/, "");
    const units = c < 10 ? 100 : 10;
    return String(Math.floor(nanoAiu / (NANO_AIU_PER_CREDIT / units)) / units);
  }
  return c === 0 ? "0" : c < 0.01 ? "<0.01" : String(Number(c.toFixed(c < 10 ? 2 : 1)));
}

/** Credits text, or null when the usage did not run on Copilot. Never shows zero for unreported credits. */
export function creditsText(t: Pick<UsageTotals, "nanoAiu" | "creditsStatus">): string | null {
  if (t.creditsStatus === "notApplicable") return null;
  if (t.nanoAiu == null || t.creditsStatus === "unavailable") return "Credits unavailable";
  const partial = t.creditsStatus === "partial";
  return `${partial ? "≥ " : ""}${formatCredits(t.nanoAiu, partial)} Copilot credits`;
}

export function usageLine(t: UsageTotals): string {
  const credits = creditsText(t);
  const tokens = t.totalTokens == null ? "Tokens not reported" : `${formatTokens(t.totalTokens)} tokens`;
  return credits ? `${tokens} · ${credits}` : tokens;
}
