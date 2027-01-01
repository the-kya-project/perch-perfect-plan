import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FLOCK_ENABLED_QUERY } from "./flock";
import { isFlockOpenToJoin } from "./flockDoor.functions";
import { isNativeApp } from "./nativeApp";

/** For someone signed in: "member" goes in, "open" joins, "closed" waits. By
 *  the join step's own rule (foundingDoor), asked only once the Flock is open to
 *  them, so no Flock code loads for anyone else. Undefined while it's asking. */
export function useFlockDoor(ask = true): "member" | "open" | "closed" | undefined {
  const qc = useQueryClient();
  const { data: enabled } = useQuery({ ...FLOCK_ENABLED_QUERY, enabled: ask });
  const { data: door } = useQuery({
    queryKey: ["flock", "door"],
    enabled: ask && enabled === true,
    queryFn: async () => {
      const [{ FLOCK_ACCESS_QUERY, foundingDoor }, { getBillingState }] = await Promise.all([import("./flockJoin"), import("./billing.functions")]);
      const [access, billing] = await Promise.all([
        qc.fetchQuery({ ...FLOCK_ACCESS_QUERY, staleTime: 0 }),
        // Couldn't be read: the join page says so, with a way to try again.
        qc.fetchQuery({ queryKey: ["flock", "billing"], staleTime: 60_000, queryFn: () => getBillingState() }).catch(() => null),
      ]);
      return foundingDoor(access, billing);
    },
  });
  return enabled === false ? "closed" : door;
}

/** For a signed-out visitor in a browser. Never yes in the apps, or before we know. */
export function useOpenToVisitors(ask = true): boolean | undefined {
  const fn = useServerFn(isFlockOpenToJoin);
  const [web, setWeb] = useState<boolean | null>(null);
  useEffect(() => setWeb(!isNativeApp()), []);
  const { data, isError } = useQuery({ queryKey: ["flock-open-to-visitors"], enabled: ask && web === true, staleTime: 60_000, queryFn: () => fn() });
  return web === false || isError ? false : data;
}
