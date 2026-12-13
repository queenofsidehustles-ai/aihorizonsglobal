// Dramatina's "Just go": she may start pictures without asking, up to a daily limit the member sets.
// This is checked here on the server for every picture she starts by herself. If anything can't be read, the answer is no.
export const DEFAULT_CENTS = 200;
export const LIMITS = [100, 200, 500, 1000];
export const PRICE: Record<string, number> = { gpt: 5, budget: 2 };

// The member's own midnight, from their page. Anything odd falls back to the last 24 hours.
export function dayStart(v: unknown): string {
  const now = Date.now(), t = Date.parse(String(v ?? ""));
  return new Date(Number.isFinite(t) && t <= now && t >= now - 25 * 3600000 ? t : now - 24 * 3600000).toISOString();
}

export type Pocket = { on: boolean; limit: number; spent: number };

// deno-lint-ignore no-explicit-any
export async function pocket(db: any, uid: string, since: string): Promise<Pocket | null> {
  const { data: s, error: e1 } = await db.from("dramatina_settings").select("just_go,daily_cents").eq("user_id", uid).maybeSingle();
  // Pictures only: a video always has its own yes, so it never uses up the picture limit.
  const { data: jobs, error: e2 } = await db.from("make_jobs").select("status,credits").eq("user_id", uid).eq("by_dramatina", true).neq("mode", "move").gte("created_at", since).limit(1000);
  if (e1 || e2 || !Array.isArray(jobs)) return null;
  // A finished picture counts what it really cost. One still being made counts the full price. A failed one costs nothing unless kie.ai charged for it.
  const spent = jobs.reduce((t: number, j: { status: string; credits: number | null }) => t + (j.credits != null ? Number(j.credits) / 2 : j.status === "failed" ? 0 : PRICE.gpt), 0);
  return { on: s?.just_go === true, limit: Number(s?.daily_cents) || DEFAULT_CENTS, spent: Math.round(spent * 10) / 10 };
}

export const mayGo = (p: Pocket | null, cents: number) => !!p && p.on && p.spent + cents <= p.limit;
