// Someone who made chapter events is deleting their account: the events stay
// for the chapter with nothing personal on them (flock_release_events,
// 20270101221000_events_outlive_account.sql), and Brittany hears about any
// coming one that now needs a host or a meeting link. Never stops the deletion:
// if this fails, the database still takes their name, link and photo off when
// the account goes, and the email says to check by hand.
import type { HostlessEvent } from "./billingEmails";

export type ReleaseDeps = {
  release(userId: string): Promise<HostlessEvent[]>;
  email(events: HostlessEvent[] | null): Promise<void>;
  logError(line: string): void;
};

export async function releaseEvents(deps: ReleaseDeps, userId: string): Promise<void> {
  let events: HostlessEvent[] | null = null;
  try {
    events = await deps.release(userId);
  } catch (err) {
    deps.logError(`[deleteMyAccount] user=${userId}: chapter events weren't released: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (events && events.length === 0) return;
  try {
    await deps.email(events);
  } catch (err) {
    deps.logError(`[deleteMyAccount] chapter events need someone, and the email didn't send: ${events?.map((e) => e.event_id).join(", ") ?? "unknown"} ${err instanceof Error ? err.message : String(err)}`);
  }
}

export async function releaseEventsForDeletion(userId: string): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await releaseEvents(
    {
      release: async (id) => {
        const { data, error } = await (supabaseAdmin as any).rpc("flock_release_events", { p_user_id: id });
        if (error) throw new Error(error.message);
        return (data ?? []) as HostlessEvent[];
      },
      email: async (events) => {
        const { buildHostlessEventsEmail, foundingAlertTo } = await import("./billingEmails");
        const { ALERT_SENDER_NAME } = await import("./saveErrorAlerts");
        const { sendTransactionalEmail } = await import("./brevoEmail.server");
        const mail = buildHostlessEventsEmail(events);
        const sent = await sendTransactionalEmail({ to: foundingAlertTo(process.env), subject: mail.subject, htmlContent: mail.html, textContent: mail.text, senderName: ALERT_SENDER_NAME, tag: "events_need_host" });
        if (!sent.ok) throw new Error("not sent");
      },
      logError: (line) => console.error(line),
    },
    userId,
  );
}
