import { createFileRoute, redirect } from "@tanstack/react-router";

// Setup is part of the welcome now (Jan 1, 2027), so nobody sees two screens.
export const Route = createFileRoute("/_authenticated/flock/setup")({
  beforeLoad: () => { throw redirect({ to: "/flock/welcome", replace: true }); },
});
