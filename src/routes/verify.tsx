import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import i18next from "i18next";
import { VerifyLink } from "@/components/VerifyLink";

// The links in our sign-in emails (src/components/VerifyLink.tsx). On an iPhone
// with the app installed this address opens the app (appLinks.ts).
//
// ssr: false, like /reset-password: nothing here can be rendered on the server.
export const Route = createFileRoute("/verify")({
  ssr: false,
  validateSearch: z.object({
    token_hash: z.string().max(200).optional(),
    type: z.string().max(32).optional(),
    next: z.string().max(500).optional(),
  }),
  head: () => ({
    meta: [
      { title: i18next.t("verifyLink.pageTitle", "Opening your link — Kya & Co.") },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => <VerifyLink search={Route.useSearch()} />,
});
