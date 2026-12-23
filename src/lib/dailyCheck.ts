// Client side of the daily weight & health check: what's been done today, and
// the save. The row shape comes from dailyLog.ts, shared with the full scan.
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getLocalUser } from "@/integrations/supabase/currentUser";
import { localDateISO } from "@/lib/localDay";
import { buildDailyLogRow, type ScanAnswers } from "@/lib/dailyLog";
import { insertWithKind } from "@/lib/checkKind";
import { newRowDraft, saveNewRow, type NewRowDraft, type NewRowResult } from "@/lib/saveNewRow";
import type { TriageResult } from "@/lib/triage";

export type Meal = "before_meal" | "after_meal" | null;

export type TodayCheck = { id: string; triage_status: string; created_at: string; reason_codes?: unknown; notes?: string | null };
export type TodayWeight = { id: string; grams: number; measured_at: string; meal_relation: string | null };
export type BirdToday = { check: TodayCheck | null; weights: TodayWeight[]; lastGrams: number | null; lastWeighedAt?: string | null };

const KEY = "daily-check-today";

function localMidnightISO(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

/** Per bird: the latest health check dated today (local), today's weights, and
 *  the most recent weight ever (the faded hint in the box). */
export function useDailyCheckToday(birdIds: string[]) {
  const ids = [...birdIds].sort();
  const day = localDateISO();
  return useQuery({
    queryKey: [KEY, day, ids.join(",")],
    enabled: ids.length > 0,
    queryFn: async (): Promise<Record<string, BirdToday>> => {
      const [logs, todayW, lastW] = await Promise.all([
        supabase.from("daily_logs").select("id, bird_id, triage_status, created_at, triage_reason_codes, notes")
          .in("bird_id", ids).eq("log_date", day).order("created_at", { ascending: false }),
        supabase.from("weight_entries").select("id, bird_id, grams, measured_at, meal_relation")
          .in("bird_id", ids).gte("measured_at", localMidnightISO()).order("measured_at", { ascending: false }),
        // Each bird's latest weight in ONE request, however big the flock:
        // embed weight_entries on birds and keep only the newest per bird.
        supabase.from("birds").select("id, weight_entries(grams, measured_at)").in("id", ids)
          .order("measured_at", { referencedTable: "weight_entries", ascending: false })
          .limit(1, { referencedTable: "weight_entries" }),
      ]);
      if (logs.error) throw logs.error;
      if (todayW.error) throw todayW.error;
      if (lastW.error) throw lastW.error;
      const lastById = new Map(((lastW.data ?? []) as any[]).map((b) => [b.id as string, (b.weight_entries?.[0] ?? null) as { grams: number; measured_at: string } | null]));
      const out: Record<string, BirdToday> = {};
      for (const id of ids) {
        const l = (logs.data ?? []).find((r: any) => r.bird_id === id) as any;
        out[id] = {
          check: l ? { id: l.id, triage_status: l.triage_status, created_at: l.created_at, reason_codes: l.triage_reason_codes, notes: l.notes } : null,
          weights: ((todayW.data ?? []) as any[]).filter((w) => w.bird_id === id),
          lastGrams: lastById.get(id)?.grams ?? null,
          lastWeighedAt: lastById.get(id)?.measured_at ?? null,
        };
      }
      return out;
    },
  });
}

export function invalidateAfterCheck(qc: QueryClient, birdId: string) {
  qc.invalidateQueries({ queryKey: [KEY] });
  qc.invalidateQueries({ queryKey: ["scan-feed"] });
  ["bird-checkins", "weight-entries", "bird-weights"].forEach((k) => qc.invalidateQueries({ queryKey: [k, birdId] }));
  qc.invalidateQueries({ queryKey: ["birds"] }); // Home pills read weights embedded in the birds query
  // A covering household member's check (tagged with the sit id) flips the
  // "Daily health check" status on the covering page and the Home bird cards.
  qc.invalidateQueries({ queryKey: ["active-caregiver-sits"] });
}

/** The rows one health check writes, named before they're sent (saveNewRow.ts).
 *  Keep it for as long as the form holds the same check. */
export type CheckDraft = { log: NewRowDraft; weight: NewRowDraft };
export const newCheckDraft = (): CheckDraft => ({ log: newRowDraft(), weight: newRowDraft() });

/** Save a new daily_logs row, through a brief connection drop. */
export async function saveCheckRow(row: Record<string, unknown>, vomiting: string | null | undefined, draft: NewRowDraft): Promise<NewRowResult> {
  const saved = await saveNewRow({
    table: "daily_logs", row, draft,
    insert: (r) => insertWithKind(r, (x) => supabase.from("daily_logs").insert(x as any)),
    update: (id, changes) => supabase.from("daily_logs").update(changes as any).eq("id", id).select("id").single(),
  });
  // Best effort, as a follow-up; an edited check may need an old answer cleared.
  if (!saved.error && (vomiting || saved.edited)) {
    await supabase.from("daily_logs").update({ vomiting_status: vomiting ?? null } as any).eq("id", saved.id);
  }
  return saved;
}

export type SaveResult = { logId: string; triage: TriageResult; weightSaved: boolean; weightError: unknown };

/** Health check first, then the weight. A failed weight keeps the check. */
export async function saveDailyCheck(p: {
  birdId: string;
  answers: ScanAnswers;
  notes: string | null;
  grams: number | null;
  meal: Meal;
  source: "owner" | "household";
  sitId: string | null;
  draft: CheckDraft;
}): Promise<SaveResult> {
  const { data: u } = await getLocalUser();
  const runBy = u.user?.id ?? null;
  const { row, vomiting, triage } = buildDailyLogRow(p.answers, {
    kind: "daily", birdId: p.birdId, sitId: p.sitId, source: p.source, runBy, logDate: localDateISO(), notes: p.notes,
  });
  const log = await saveCheckRow(row, vomiting, p.draft.log);
  if (log.error) throw log.error;

  let weightSaved = false;
  let weightError: unknown = null;
  if (p.grams != null) {
    const res = await saveWeight({ birdId: p.birdId, grams: p.grams, meal: p.meal, source: p.source, sitId: p.sitId, loggedBy: runBy, draft: p.draft.weight });
    weightSaved = !res;
    weightError = res;
  }
  return { logId: log.id, triage, weightSaved, weightError };
}

/** One new weight_entries row, through a brief connection drop. Returns the
 *  error, or null on success. */
export async function saveWeight(p: { birdId: string; grams: number; meal: Meal; source: "owner" | "household"; sitId: string | null; loggedBy?: string | null; /** Only when the owner chose a time; else the database's now. */ measuredAt?: string; draft: NewRowDraft }): Promise<unknown> {
  let loggedBy = p.loggedBy;
  if (loggedBy === undefined) {
    const { data: u } = await getLocalUser();
    loggedBy = u.user?.id ?? null;
  }
  const payload: Record<string, unknown> = { bird_id: p.birdId, grams: p.grams, meal_relation: p.meal, source: p.source, logged_by: loggedBy };
  if (p.measuredAt) payload.measured_at = p.measuredAt;
  if (p.sitId) payload.sit_id = p.sitId;
  const { error } = await saveNewRow({
    table: "weight_entries", row: payload, draft: p.draft,
    insert: (r) => supabase.from("weight_entries").insert(r as any),
    update: (id, changes) => supabase.from("weight_entries").update(changes as any).eq("id", id).select("id").single(),
  });
  return error ?? null;
}
