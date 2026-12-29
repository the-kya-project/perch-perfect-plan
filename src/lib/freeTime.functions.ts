// Moves the next charge past a gift the moment it's redeemed (freeTime.ts), so
// the dates on the next screen are already right. It works only on the
// signed-in account, and does nothing with web billing off or no website membership.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const settleMyFreeTime = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const { settleFreeTimeQuietly } = await import("./freeTime.server");
    await settleFreeTimeQuietly((context as { userId: string }).userId);
    return { ok: true };
  });

/** An admin has just approved a rescue code: if the adopter had already joined on
 *  the website, their free months are added now rather than within 15 minutes. */
export const settleApprovedRescue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { redemptionId: string }) => z.object({ redemptionId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const ctx = context as { supabase: any; userId: string };
    const admin = await ctx.supabase.rpc("is_admin");
    if (admin.error || admin.data !== true) return { ok: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await (supabaseAdmin as any).from("rescue_redemptions").select("user_id").eq("id", data.redemptionId).eq("status", "approved").maybeSingle();
    if (!row) return { ok: false };
    const { settleFreeTimeQuietly } = await import("./freeTime.server");
    await settleFreeTimeQuietly(row.user_id);
    return { ok: true };
  });
