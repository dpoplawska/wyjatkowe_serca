import { useEffect, useState } from "react";
import { API } from "./config.ts";
import type { Beneficiary } from "../sections/components/beneficiaries/types.ts";

// One request per page load, shared by the list, the fundraiser page and HelpUsSide.
let pending: Promise<Beneficiary[]> | null = null;

export function loadBeneficiaries(): Promise<Beneficiary[]> {
  if (!pending) {
    const request: Promise<Beneficiary[]> = fetch(`${API}/beneficiaries`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
    pending = request;
    // After a failure the next caller asks again.
    request.catch(() => {
      if (pending === request) pending = null;
    });
  }
  return pending;
}

// After an edit in the /admin panel, so the public pages in this tab fetch again.
export function resetBeneficiariesCache(): void {
  pending = null;
}

type State = { data: Beneficiary[]; loading: boolean; error: boolean };

// enabled=false skips the request (e.g. HelpUsSide outside a child's fundraiser).
export function useBeneficiaries(enabled = true): State {
  const [state, setState] = useState<State>({ data: [], loading: enabled, error: false });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    loadBeneficiaries()
      .then((data) => alive && setState({ data, loading: false, error: false }))
      .catch(() => alive && setState({ data: [], loading: false, error: true }));
    return () => {
      alive = false;
    };
  }, [enabled]);
  return state;
}
