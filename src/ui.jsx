import { tr } from "./locale";
import React, { useState } from "react";
import { AudioLines, LockKeyhole, ShieldCheck } from "lucide-react";
export function Brand() {
  return (
    <div className="brand">
      <span>
        <AudioLines size={25} />
      </span>{" "}
      {tr("VOX")}{" "}
    </div>
  );
}
export function Notice() {
  return (
    <aside className="notice">
      <ShieldCheck size={19} />
      <span>
        {" "}
        {tr(
          "For immediate safety concerns, tell a trusted school adult directly. VOX is not an emergency service.",
        )}{" "}
      </span>
    </aside>
  );
}
export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Empty({ children }) {
  return <p className="empty">{children}</p>;
}
export function Form({
  onSave,
  children,
  label = tr("Save"),
  success = tr("Saved."),
  reset = false,
}) {
  const [busy, setBusy] = useState(false),
    [msg, setMsg] = useState(""),
    [error, setError] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    let form = e.currentTarget;
    setBusy(true);
    setMsg("");
    try {
      await onSave(Object.fromEntries(new FormData(form)));
      setError(false);
      setMsg(success);
      if (reset) form.reset();
    } catch (err) {
      setError(true);
      setMsg(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      {children}
      <button className="primary" disabled={busy}>
        {busy ? tr("Saving…") : label}
      </button>
      {msg && (
        <p role="status" className={error ? "error" : "success"}>
          {tr(msg)}
        </p>
      )}
    </form>
  );
}
export function Signal() {
  return (
    <div className="signal" aria-hidden="true">
      {Array.from({ length: 81 }, (_, i) => {
        let x = i / 80;
        let height =
          6 +
          Math.pow(Math.sin(x * Math.PI), 1.3) *
            (40 +
              98 * Math.pow(Math.abs(Math.sin(x * 11 - 1)), 1.8) +
              18 * Math.sin(i * 2.5));
        return (
          <i
            key={i}
            style={{
              height: height + "px",
              opacity: 0.38 + 0.62 * Math.sin(x * Math.PI),
            }}
          />
        );
      })}
    </div>
  );
}
export function Identity() {
  return (
    <>
      <Field label={tr("Attribution")}>
        <select name="anonymous" defaultValue="true">
          <option value="true">{tr("Anonymous")}</option>
          <option value="false">
            {tr("Identified · share my school name")}
          </option>
        </select>
      </Field>
      <p className="hint">
        <LockKeyhole size={15} />{" "}
        {tr(
          "VOX links submissions to your account. Anonymous submissions hide your name from reviewers and may limit follow-up. Details you write could identify you.",
        )}{" "}
      </p>
    </>
  );
}
