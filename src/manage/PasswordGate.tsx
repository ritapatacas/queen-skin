import { useEffect, useState, type FormEvent } from "react";
import type { Product } from "../data/products";
import { failureText, fetchSaved, password } from "./api";

/** Asked before the list. A stored password is tried first. */
export function PasswordGate({ notice, onUnlock }: { notice?: string; onUnlock: (saved: Product[] | null) => void }) {
  const [pw, setPw] = useState(password.get);
  const [busy, setBusy] = useState(() => !!password.get());
  const [message, setMessage] = useState(notice ?? "");

  async function open(value: string, isActive = () => true) {
    setBusy(true);
    setMessage("");
    const res = await fetchSaved(value);
    if (!isActive()) return;
    if ("failure" in res) {
      if (res.failure === "unauthorized") {
        password.clear();
        setPw("");
      }
      setMessage(failureText(res.failure));
      setBusy(false);
      return;
    }
    password.set(value);
    onUnlock(res.products);
  }

  useEffect(() => {
    const stored = password.get();
    if (!stored) return;
    let active = true;
    open(stored, () => active);
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (pw) open(pw);
  }

  return (
    <form className="mg-gate" onSubmit={submit}>
      <label className="mg-line name">
        <span>password</span>
        <input type="password" autoComplete="current-password" autoFocus value={pw} disabled={busy} onChange={(e) => setPw(e.target.value)} />
      </label>
      <button className="mg-cta" disabled={busy || !pw}>{busy ? "opening…" : "open"}</button>
      <p role="status" className="mg-form-msg">{message}</p>
    </form>
  );
}
