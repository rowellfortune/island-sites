import { useEffect, useState } from "react";
import type { SiteRecord } from "@island-sites/core/spec";
import { api } from "../api";

/** Site list. Polls every 4s while anything is still generating. */
export function Sites() {
  const [sites, setSites] = useState<SiteRecord[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    let timer: number | undefined;
    /** Fetch the list, then schedule another fetch only if a site is still generating. */
    async function load() {
      try {
        const data = await api.list();
        if (stop) return;
        setSites(data);
        if (data.some((s) => s.status === "generating")) timer = window.setTimeout(load, 4000);
      } catch (e) {
        if (!stop) setError((e as Error).message);
      }
    }
    void load();
    return () => { stop = true; window.clearTimeout(timer); };
  }, []);

  return (
    <>
      <div className="row">
        <h2>Sites</h2>
        <a className="cta" href="#/new">New site</a>
      </div>
      {error && <p className="error">{error}</p>}
      {!sites && !error && <p className="muted">Loading…</p>}
      {sites?.length === 0 && <p className="muted">No sites yet. Create the first one.</p>}
      <div className="list">
        {sites?.map((s) => (
          <a key={s.id} className="card item" href={`#/sites/${s.id}`}>
            <div>
              <strong>{s.brief.businessName}</strong>
              <div className="muted">{s.brief.region === "SR" ? "Suriname" : "Guyana"} · {new Date(s.createdAt).toLocaleDateString()}</div>
            </div>
            <span className={`pill ${s.status}`}>{s.status}</span>
          </a>
        ))}
      </div>
    </>
  );
}
