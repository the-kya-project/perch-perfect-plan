// Cards closed for good, on every device (20270101190000_closed_cards.sql).
// The two Flock cards show only where the Flock is open to the person; the
// legal notice is for everyone with an older account (LegalNotice.tsx).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getLocalUser } from "@/integrations/supabase/currentUser";

export type ClosableCard = "home_flock" | "feed_add_bird" | "legal_2027";
const KEY = ["flock", "closed-cards"] as const;
const sb = supabase as any;

/** Undefined until we know, so a closed card never flashes up. */
export function useClosedCards(enabled = true): Set<string> | undefined {
  const { data } = useQuery({
    queryKey: KEY,
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await sb.from("closed_cards").select("card");
      if (error) throw error;
      return (data ?? []).map((r: { card: string }) => r.card);
    },
  });
  return data && new Set(data);
}

/** Hides it at once. One that doesn't save comes back next time. */
export function useCloseCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (card: ClosableCard) => {
      const { data: u } = await getLocalUser();
      if (!u.user) return;
      const { error } = await sb.from("closed_cards").insert({ user_id: u.user.id, card });
      if (error && error.code !== "23505") throw error;
    },
    onMutate: (card) => { qc.setQueryData<string[]>(KEY, (old) => [...new Set([...(old ?? []), card])]); },
  });
}
