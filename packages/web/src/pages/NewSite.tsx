import { useState, type FormEvent } from "react";
import type { Brief } from "@island-sites/core/spec";
import { api } from "../api";

/** Brief form. Submitting queues generation and jumps to the editor, which polls. */
export function NewSite() {
  const [f, setF] = useState({
    businessName: "", region: "SR" as "GY" | "SR", description: "",
    whatsapp: "", email: "", address: "", nl: true,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  /** Update one form field. */
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  /** Build the Brief and send it. Guyana is English only; Suriname offers a Dutch toggle. */
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const brief: Brief = {
      businessName: f.businessName.trim(),
      region: f.region,
      description: f.description.trim(),
      whatsapp: f.whatsapp.trim(),
      email: f.email.trim() || undefined,
      address: f.address.trim() || undefined,
      locales: f.region === "SR" && f.nl ? ["en", "nl"] : ["en"],
    };
    try {
      const site = await api.create(brief);
      window.location.hash = `#/sites/${site.id}`;
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h2>New site</h2>
      <label>Business name<input value={f.businessName} onChange={(e) => set("businessName", e.target.value)} required maxLength={80} /></label>
      <label>Country
        <select value={f.region} onChange={(e) => set("region", e.target.value as "GY" | "SR")}>
          <option value="SR">Suriname</option>
          <option value="GY">Guyana</option>
        </select>
      </label>
      {f.region === "SR" && (
        <label className="check"><input type="checkbox" checked={f.nl} onChange={(e) => set("nl", e.target.checked)} /> Also generate Dutch</label>
      )}
      <label>What does the business do? (20+ characters. Real details beat adjectives.)
        <textarea rows={6} value={f.description} onChange={(e) => set("description", e.target.value)} required minLength={20} maxLength={2000}
          placeholder="Family bakery in Paramaribo Noord since 2009. Birthday cakes, pastei, daily bread. Orders by WhatsApp, pickup or delivery in Paramaribo." />
      </label>
      <label>WhatsApp number<input value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} required placeholder="811-2345" /></label>
      <label>Email (optional)<input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></label>
      <label>Address (optional)<input value={f.address} onChange={(e) => set("address", e.target.value)} maxLength={160} /></label>
      {error && <p className="error">{error}</p>}
      <button className="cta" disabled={busy}>{busy ? "Queuing…" : "Generate site"}</button>
    </form>
  );
}
