import { useState, type FormEvent } from "react";
import { signIn } from "../auth";

/** Email + password form. Switches to a "choose a new password" step on first login. */
export function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<((pw: string) => Promise<void>) | null>(null);

  /** Submit either the first step (sign in) or the second (set new password). */
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (pending) {
        await pending(password);
        onDone();
        return;
      }
      const res = await signIn(email, password);
      if (res.kind === "ok") onDone();
      else { setPending(() => res.complete); setPassword(""); }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <h1>Island Sites</h1>
        <p className="muted">{pending ? "Choose a new password (min 8 characters)." : "TCS team sign-in"}</p>
        {!pending && (
          <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        )}
        <label>{pending ? "New password" : "Password"}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="cta" disabled={busy}>{busy ? "Working…" : pending ? "Set password" : "Sign in"}</button>
      </form>
    </div>
  );
}
