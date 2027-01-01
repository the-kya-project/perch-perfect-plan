import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import i18next from "i18next";
import { VerifyLink } from "@/components/VerifyLink";

// The same page as /verify at an address the app never opens: the links in
// sign-in emails for someone on their way to an invite, a gift or a founding
// spot, which are on the website only (src/lib/entrance.ts). Never add it to
// EMAIL_LINK_PREFIXES in appLinks.ts.
//
// ssr: false, like /reset-password: nothing here can be rendered on the server.
export const Route = createFileRoute("/confirm")({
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
