import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import i18next from "i18next";
import { LegalTextPage } from "@/components/LegalText";
import privacy from "@/legal/privacy.md?raw";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: i18next.t("legal.privacyMetaTitle", "Privacy policy — Kya & Co.") },
      { name: "description", content: i18next.t("legal.privacyMetaDescription", "How Kya & Co. handles your data.") },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: PrivacyPage,
});

// The words are in src/legal/privacy.md: Brittany's approved text, word for word.
// Its services table lists every outside service that receives user data, so a
// new vendor means a new row there, approved by her.
function PrivacyPage() {
  const { t } = useTranslation();
  return <LegalTextPage title={t("legal.privacyTitle", "Privacy policy")} source={privacy} />;
}
