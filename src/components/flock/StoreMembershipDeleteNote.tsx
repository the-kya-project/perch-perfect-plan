/**
 * On the Delete account sheet, for a member whose membership is billed by
 * Apple or Google: deleting the account doesn't cancel it, and only they can.
 * Everyone else (and a failed read) sees nothing. A web membership needs no
 * note: deleteMyAccount cancels it (accountBilling.ts).
 */
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { getLocalUser } from "@/integrations/supabase/currentUser";
import { storesStillBilling, type MembershipRow } from "@/lib/storeBilling";

export default function StoreMembershipDeleteNote() {
  const { t } = useTranslation();
  const { data: stores = [] } = useQuery({
    queryKey: ["store-memberships-on-delete"],
    staleTime: 0,
    queryFn: async () => {
      const { data: u } = await getLocalUser();
      if (!u.user) return [];
      const { data, error } = await (supabase as any)
        .from("entitlements")
        .select("source, status, current_period_end")
        .eq("user_id", u.user.id)
        .in("source", ["apple", "google"]);
      if (error) throw error;
      return storesStillBilling((data ?? []) as MembershipRow[]);
    },
  });
  if (!stores.length) return null;
  return (
    <div role="note" data-testid="store-membership-note" className="mt-4 flex flex-col gap-2 rounded-[20px] bg-[#f1f5f0] px-4 py-3 text-[15px] leading-[1.5] text-[#1a3d2e]">
      {stores.includes("apple") && (
        <p className="m-0">{t("account.deleteAppleMembership", "Your Flock membership is billed through Apple. Deleting your account doesn't cancel it. Cancel it in your iPhone's Settings, under your name, then Subscriptions.")}</p>
      )}
      {stores.includes("google") && (
        <p className="m-0">{t("account.deleteGoogleMembership", "Your Flock membership is billed through Google Play. Deleting your account doesn't cancel it. Cancel it in Google Play, under Payments and subscriptions.")}</p>
      )}
    </div>
  );
}
