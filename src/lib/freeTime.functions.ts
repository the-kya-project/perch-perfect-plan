// Moves the next charge past a gift the moment it's redeemed (freeTime.ts), so
// the dates on the next screen are already right. It works only on the
// signed-in account, and does nothing with web billing off or no website membership.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const settleMyFreeTime = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: true }> => {
    const { settleFreeTimeQuietly } = await import("./freeTime.server");
    await settleFreeTimeQuietly((context as { userId: string }).userId);
    return { ok: true };
  });
