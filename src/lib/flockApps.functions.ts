// The Flock inside the iPhone and Android apps has its own switch
// (20270101150000_flock_in_apps.sql), because the apps load the live site and
// nobody can join in them until phone payments are live. Asked only in the apps,
// and only once flock_enabled() has said yes (src/lib/flock.ts), so browsers
// and free users never make this call.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isStoreTestAccount } from "./storeTestAccess";

/** May they use the Flock in the app: admins, the in-app purchase test account
 *  (IAP_TEST_ACCOUNT_ID), or everyone once the switch is on. No answer is no. */
export const flockOpenInApp = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<boolean> => {
    const ctx = context as { supabase: any; userId: string };
    if (isStoreTestAccount(process.env, ctx.userId)) return true;
    const { data, error } = await ctx.supabase.rpc("flock_open_in_apps");
    return !error && data === true;
  });
