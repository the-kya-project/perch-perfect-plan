// Can a signed-out visitor join the Flock on the website right now? For the
// front page's one line and the invite page, which can't ask flock_enabled():
// it answers about the person who's signed in. Says only yes or no. A failure is
// a no, so nobody is ever sent somewhere they can't join.
import { createServerFn } from "@tanstack/react-start";
import { webBillingForEveryone } from "./webBillingAccess";

export const isFlockOpenToJoin = createServerFn({ method: "GET" }).handler(async (): Promise<boolean> => {
  if (!webBillingForEveryone(process.env)) return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any).from("flock_settings").select("ui_enabled, members_open, flock_opens_at").maybeSingle();
  // The same three things flock_enabled() asks for anyone who isn't an admin.
  return !error && !!data && data.ui_enabled === true && data.members_open === true && !!data.flock_opens_at;
});
