"use client";

import { useCallback, useEffect, useState } from "react";
import type { EccPersistedState, ManualTicket, TeamMember } from "./types";

const KEY = "ecc:dashboard:v2";

const empty: EccPersistedState = {
  version: 2,
  team: [],
  jiraDashboardUrl: "",
  tickets: [],
};

function load(): EccPersistedState {
  if (typeof window === "undefined") return empty;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty;
    const p = JSON.parse(raw) as Partial<EccPersistedState>;
    if (p.version !== 2) return empty;
    return {
      version: 2,
      team: Array.isArray(p.team) ? p.team : [],
      jiraDashboardUrl: typeof p.jiraDashboardUrl === "string" ? p.jiraDashboardUrl : "",
      tickets: Array.isArray(p.tickets) ? p.tickets : [],
    };
  } catch {
    return empty;
  }
}

function save(s: EccPersistedState) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function useEccStorage() {
  const [state, setState] = useState<EccPersistedState>(empty);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setState(load());
    setReady(true);
  }, []);

  const patch = useCallback((fn: (prev: EccPersistedState) => EccPersistedState) => {
    setState((prev) => {
      const next = fn(prev);
      save(next);
      return next;
    });
  }, []);

  const setTeam = useCallback(
    (team: TeamMember[]) => patch((prev) => ({ ...prev, team })),
    [patch]
  );

  const setJiraDashboardUrl = useCallback(
    (jiraDashboardUrl: string) => patch((prev) => ({ ...prev, jiraDashboardUrl })),
    [patch]
  );

  const setTickets = useCallback(
    (tickets: ManualTicket[]) => patch((prev) => ({ ...prev, tickets })),
    [patch]
  );

  return {
    ready,
    state,
    setTeam,
    setJiraDashboardUrl,
    setTickets,
  };
}
