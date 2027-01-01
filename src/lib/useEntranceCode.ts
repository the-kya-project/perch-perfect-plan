import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getReadySession } from "./authReady";
import { accountCode, CODE_META, codeFromLink, dropCode, keepCode, keptCode, type CodeKind } from "./entrance";

/** The invite or gift code someone arrived with, and whether they're signed in.
 *  From the link (after the #, or an older gift email's ?code=), this device, or
 *  the account they made on another one. It's taken out of the address at once. */
export function useEntranceCode(kind: CodeKind, fromQuery?: string) {
  const [state, setState] = useState<{ ready: boolean; signedIn: boolean; code: string }>({ ready: false, signedIn: false, code: "" });
  useEffect(() => {
    let gone = false;
    const linked = codeFromLink(window.location.hash) ?? codeFromLink(fromQuery ?? "");
    if (linked) keepCode(kind, linked);
    const u = new URL(window.location.href);
    if (u.hash || u.searchParams.has("code")) {
      u.hash = "";
      u.searchParams.delete("code");
      window.history.replaceState(window.history.state, "", `${u.pathname}${u.search}`);
    }
    void getReadySession().catch(() => null).then((s) => {
      if (!gone) setState({ ready: true, signedIn: !!s, code: linked ?? keptCode(kind) ?? accountCode(kind, s?.user) ?? "" });
    });
    return () => { gone = true; };
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { ...state, setCode: (code: string) => setState((s) => ({ ...s, code })) };
}

/** Used, so it's forgotten here and on the account. */
export async function forgetCode(kind: CodeKind): Promise<void> {
  dropCode(kind);
  const { data } = await supabase.auth.getSession();
  if (accountCode(kind, data.session?.user)) await supabase.auth.updateUser({ data: { [CODE_META[kind]]: null } }).catch(() => null);
}
