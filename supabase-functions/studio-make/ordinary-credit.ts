// Ordinary Studio jobs only. A saved picture/clip must not be made again to repair a credit settlement.
// The database's existing settle RPC limits the charge to the hold and prevents repeated settlements.
import { price, readyPrice, type Settings } from "../_shared/wallet.ts";

type Job = { id: string; user_id: string; mode: string; credit_flat?: number | null; credits?: number | null };
type Entry = { kind: string; credits: number };
type Outcome = { ok: boolean; charged: number | null };
// deno-lint-ignore no-explicit-any
type DB = any;
export const providerCredits = (value: unknown): number | null => {
  if ((typeof value !== "number" && typeof value !== "string") || String(value).trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
export function savedCharge(s: Settings | null, j: Job): number | null {
  const cap = j.credit_flat != null && j.credit_flat > 0 ? j.credit_flat : null;
  const used = providerCredits(j.credits);
  if (j.mode === "ready") {
    // Legacy jobs may have reserved more than the confirmed price. Never settle above that price.
    if (used === 0) return 0;
    if (s && used !== null) return Math.min(cap ?? Infinity, readyPrice(s, used));
    return cap;
  }
  if (cap !== null) return cap; // Fixed character/product package prices.
  if (used === 0) return 0;
  return s && used !== null ? price(s, j.mode === "move" ? "video" : "picture", used) : null;
}
export async function reconcileSavedCredits(db: DB, s: Settings | null, j: Job): Promise<Outcome> {
  const pending = { ok: false, charged: null };
  const read = async (): Promise<Entry[] | null> => {
    const { data, error } = await db.from("credit_ledger").select("kind,credits").eq("job_id", j.id).eq("user_id", j.user_id);
    if (error || !Array.isArray(data)) return null;
    return data;
  };
  const outcome = (rows: Entry[]): Outcome => {
    const h = rows.find(r => r.kind === "hold"), final = rows.filter(r => r.kind === "settle" || r.kind === "release");
    if (!h) return final.length ? pending : { ok: true, charged: null }; // Included/free component, no individual hold.
    if (final.length !== 1) return pending;
    return { ok: true, charged: -Number(h.credits) - Number(final[0].credits) };
  };
  try {
    const first = await read();
    if (!first) return pending;
    const existing = outcome(first);
    if (existing.ok || first.some(r => r.kind === "settle" || r.kind === "release")) return existing;
    // A missing settings read is not a reason to silently charge the whole reserve.
    if (!s && providerCredits(j.credits) !== null && (j.mode === "ready" || !j.credit_flat)) return pending;
    const { error } = await db.rpc("credits_settle", { p_job: j.id, p_charge: savedCharge(s, j), p_kie: providerCredits(j.credits) });
    if (error) console.log("credits_settle retry", j.id, error.message);
    // Even if the response was lost, a committed settlement is authoritative.
    const last = await read();
    return last ? outcome(last) : pending;
  } catch (e) {
    console.log("credits reconciliation", j.id, String(e));
    return pending;
  }
}
