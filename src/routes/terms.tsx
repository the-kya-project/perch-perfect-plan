import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import i18next from "i18next";
import { LegalTextPage } from "@/components/LegalText";
import terms from "@/legal/terms.md?raw";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: i18next.t("legal.termsMetaTitle", "Terms of service — Kya & Co.") },
      { name: "description", content: i18next.t("legal.termsMetaDescription", "Terms of service for Kya & Co.") },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: TermsPage,
});

// The words are in src/legal/terms.md: Brittany's approved text, word for word.
function TermsPage() {
  const { t } = useTranslation();
  return <LegalTextPage title={t("legal.termsTitle", "Terms of service")} source={terms} />;
}
