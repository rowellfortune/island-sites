import { useEffect, useState } from "react";
import { getIdToken, signOut } from "./auth";
import { Login } from "./pages/Login";
import { Sites } from "./pages/Sites";
import { NewSite } from "./pages/NewSite";
import { Editor } from "./pages/Editor";

/** Read the hash route, e.g. "#/sites/abc" -> ["sites", "abc"]. */
function useRoute(): string[] {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return hash.replace(/^#\/?/, "").split("/").filter(Boolean);
}

/** App shell: auth gate, header, and a tiny hash router (3 screens do not need a router library). */
export function App() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const route = useRoute();

  // Check for an existing session on first load.
  useEffect(() => {
    void getIdToken().then((t) => setAuthed(!!t));
  }, []);

  if (authed === null) return <p className="center">Loading…</p>;
  if (!authed) return <Login onDone={() => setAuthed(true)} />;

  return (
    <>
      <header className="top">
        <a href="#/" className="brand">Island Sites</a>
        <button className="ghost" onClick={() => { signOut(); setAuthed(false); }}>Sign out</button>
      </header>
      <main className="page">
        {route[0] === "new" ? <NewSite /> : route[0] === "sites" && route[1] ? <Editor id={route[1]} /> : <Sites />}
      </main>
    </>
  );
}
