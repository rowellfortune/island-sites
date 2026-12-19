import { useEffect, useMemo, useState } from "react";
import type { SiteRecord, SiteSpec, Copy } from "@island-sites/core/spec";
import type { Locale } from "@island-sites/core/regions";
import { renderPage } from "@island-sites/core/render";
import { api, liveUrl } from "../api";

/** Editable copy fields, with the label shown in the form. */
const COPY_FIELDS: [keyof Omit<Copy, "services">, string, boolean][] = [
  ["heroHeading", "Hero heading", false], ["heroSub", "Hero text", true], ["ctaLabel", "Button label", false],
  ["aboutHeading", "About heading", false], ["aboutBody", "About text", true],
  ["servicesHeading", "Services heading", false], ["contactHeading", "Contact heading", false],
  ["contactBody", "Contact text", true], ["metaTitle", "SEO title", false], ["metaDescription", "SEO description", true],
];

/** Load one site, poll while generating, then edit the spec with a live preview. */
export function Editor({ id }: { id: string }) {
  const [site, setSite] = useState<SiteRecord | null>(null);
  const [spec, setSpec] = useState<SiteSpec | null>(null);
  const [locale, setLocale] = useState<Locale>("en");
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // Poll until the worker finishes. The spec is copied into local state once, so polling never overwrites edits.
  useEffect(() => {
    let stop = false;
    let timer: number | undefined;
    /** Fetch the record; keep polling only while it is generating. */
    async function load() {
      try {
        const s = await api.get(id);
        if (stop) return;
        setSite(s);
        if (s.status === "generating") timer = window.setTimeout(load, 3000);
        else setSpec((prev) => prev ?? s.spec ?? null);
      } catch (e) {
        if (!stop) setMsg((e as Error).message);
      }
    }
    void load();
    return () => { stop = true; window.clearTimeout(timer); };
  }, [id]);

  // Re-render the preview HTML when the spec or locale changes.
  const html = useMemo(() => (spec && spec.copy[locale] ? renderPage(spec, locale) : ""), [spec, locale]);

  /** Apply an immutable edit to the spec and mark it dirty. */
  function edit(fn: (s: SiteSpec) => SiteSpec) {
    setSpec((s) => (s ? fn(s) : s));
    setDirty(true);
  }
  /** Edit one copy field for the active locale. */
  const setCopy = (k: keyof Copy, v: string) =>
    edit((s) => ({ ...s, copy: { ...s.copy, [locale]: { ...s.copy[locale]!, [k]: v } } }));

  /** Run an async action with a busy flag and a message. */
  async function run(label: string, fn: () => Promise<SiteRecord>) {
    setBusy(true);
    setMsg("");
    try {
      const updated = await fn();
      setSite(updated);
      setDirty(false);
      setMsg(label);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!site) return <p className="muted">{msg || "Loading…"}</p>;
  if (site.status === "generating")
    return <div className="card center"><h2>Generating {site.brief.businessName}…</h2><p className="muted">This takes 15 to 40 seconds.</p></div>;
  if (site.status === "failed" || !spec)
    return <div className="card"><h2>Generation failed</h2><p className="error">{site.error ?? "Unknown error"}</p><a className="cta" href="#/new">Try again</a></div>;

  const c = spec.copy[locale]!;
  return (
    <>
      <div className="row">
        <h2>{spec.businessName} <span className={`pill ${site.status}`}>{site.status}</span></h2>
        <div className="actions">
          <button disabled={!dirty || busy} onClick={() => run("Saved.", () => api.save(id, spec))}>Save</button>
          <button className="cta" disabled={busy}
            onClick={() => run("Published.", async () => { if (dirty) await api.save(id, spec); return api.publish(id); })}>
            {site.status === "published" ? "Republish" : "Publish"}
          </button>
        </div>
      </div>
      {msg && <p className="muted">{msg}</p>}
      {site.status === "published" && (
        <p className="muted">Live: {spec.locales.map((l) => (
          <a key={l} href={liveUrl(spec.slug, l)} target="_blank" rel="noreferrer">{liveUrl(spec.slug, l)} </a>
        ))}</p>
      )}

      <div className="split">
        <div className="card form">
          <div className="tabs">
            {spec.locales.map((l) => (
              <button key={l} className={l === locale ? "tab on" : "tab"} onClick={() => setLocale(l)}>{l.toUpperCase()}</button>
            ))}
          </div>
          <label>Business name<input value={spec.businessName} onChange={(e) => edit((s) => ({ ...s, businessName: e.target.value }))} /></label>
          <label>WhatsApp<input value={spec.contact.whatsapp} onChange={(e) => edit((s) => ({ ...s, contact: { ...s.contact, whatsapp: e.target.value } }))} /></label>
          <div className="colors">
            {(["primary", "accent", "background", "text"] as const).map((k) => (
              <label key={k}>{k}<input type="color" value={spec.theme[k]} onChange={(e) => edit((s) => ({ ...s, theme: { ...s.theme, [k]: e.target.value } }))} /></label>
            ))}
          </div>
          {COPY_FIELDS.map(([k, label, long]) => (
            <label key={k}>{label}
              {long
                ? <textarea rows={3} value={c[k]} onChange={(e) => setCopy(k, e.target.value)} />
                : <input value={c[k]} onChange={(e) => setCopy(k, e.target.value)} />}
            </label>
          ))}
          <h3>Services</h3>
          {c.services.map((sv, i) => (
            <div key={i} className="svc">
              <input value={sv.title} onChange={(e) => edit((s) => {
                const services = s.copy[locale]!.services.map((x, j) => (j === i ? { ...x, title: e.target.value } : x));
                return { ...s, copy: { ...s.copy, [locale]: { ...s.copy[locale]!, services } } };
              })} />
              <textarea rows={2} value={sv.body} onChange={(e) => edit((s) => {
                const services = s.copy[locale]!.services.map((x, j) => (j === i ? { ...x, body: e.target.value } : x));
                return { ...s, copy: { ...s.copy, [locale]: { ...s.copy[locale]!, services } } };
              })} />
            </div>
          ))}
        </div>
        {/* sandbox with no allow-* flags: preview HTML cannot run scripts or touch the admin session */}
        <iframe className="preview" title="Preview" sandbox="" srcDoc={html} />
      </div>
    </>
  );
}
