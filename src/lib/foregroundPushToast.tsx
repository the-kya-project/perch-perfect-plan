/**
 * The toast for a push that arrives while the app is open (backlog 2.10).
 * Rules in pushForeground.ts; wired up by attachNativePushHandlers.
 */
import { toast } from "sonner";
import type { ForegroundPush } from "./pushForeground";

const DURATION_MS = 6_000;

/**
 * Show the push's own title and body in the app's toast. When the push links
 * somewhere, the whole toast is a button that goes where tapping the
 * notification would.
 */
export function showForegroundPush(push: ForegroundPush, navigate: (url: string) => void): void {
  const { key, title, body, url } = push;
  if (!url) {
    toast(title, { id: key, description: body || undefined, duration: DURATION_MS });
    return;
  }
  toast(
    <button
      type="button"
      className="block w-full text-left"
      onClick={() => {
        toast.dismiss(key);
        navigate(url);
      }}
    >
      <span className="block font-medium">{title}</span>
      {body ? <span className="mt-0.5 block text-sm text-muted-foreground">{body}</span> : null}
    </button>,
    { id: key, duration: DURATION_MS },
  );
}
