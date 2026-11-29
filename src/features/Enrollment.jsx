import { Appearance } from "../Appearance";
import { lang, tr } from "../locale";
import React, { useEffect, useState } from "react";
import { client, rpc } from "../api";
import { Brand, Field, Form, Empty } from "../ui";

const enrollment = (action, data = {}) => rpc("enrollment", { action, data });

export function Membership({ children }) {
  const [kind, setKind] = useState("student");
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  async function refresh() {
    try {
      setState(await enrollment("status"));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }
  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  if (state?.active) return children(state.owner);
  return (
    <main className="gate">
      <header>
        <Brand />
        <Appearance />
      </header>
      <section>
        <h2>{tr("Request VOX access")}</h2>
        {error ? (
          <p role="alert">{error}</p>
        ) : !state ? (
          <p role="status">{tr("Checking your account…")}</p>
        ) : state.request ? (
          <p>
            {state.request.decision === "declined"
              ? tr("Your request was declined.")
              : tr("Your request is awaiting the project owner's review.")}
          </p>
        ) : (
          <Form
            label={
              kind === "student"
                ? lang === "uz"
                  ? "O‘quvchi sifatida kirish"
                  : "Enter as a student"
                : tr("Request access")
            }
            onSave={async (data) => {
              await enrollment("request", data);
              await refresh();
            }}
          >
            <p>
              {lang === "uz"
                ? "O‘quvchilar darhol kiradi. Xodimlarga loyiha egasi ruxsat beradi."
                : "Students enter immediately. Teacher and staff requests go to the project owner."}
            </p>
            <Field label={tr("Your name")}>
              <input name="name" maxLength={160} required />
            </Field>
            <Field label={tr("I am a")}>
              <select
                name="requested"
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                <option value="student">{tr("Student")}</option>
                <option value="staff">{tr("Teacher or school staff")}</option>
              </select>
            </Field>
          </Form>
        )}
        <button type="button" onClick={refresh}>
          {" "}
          {tr("Check status")}{" "}
        </button>
        <button
          type="button"
          onClick={() => client.auth.signOut({ scope: "local" })}
        >
          {" "}
          {tr("Sign out")}{" "}
        </button>
      </section>
    </main>
  );
}

export function OwnerPanel() {
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState("");
  async function refresh() {
    try {
      setRequests(await enrollment("list"));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  return (
    <section>
      <h2>{tr("Account requests")}</h2>
      <p>
        {" "}
        {tr(
          "Confirm school membership before granting access. An email verification only confirms control of the inbox.",
        )}{" "}
      </p>
      {error && <p role="alert">{error}</p>}
      {!requests && !error && <p role="status">{tr("Loading requests…")}</p>}
      {requests?.length === 0 && (
        <Empty>{tr("No account requests yet.")}</Empty>
      )}
      {requests?.map((request) => (
        <article className="entry" key={request.id}>
          <h3>{request.name}</h3>
          <p>
            {request.email} {tr("· Requested")} {tr(request.requested)} ·{" "}
            {tr(request.decision || "Pending")}
          </p>
          <Form
            label={tr("Save access")}
            onSave={async ({ role }) => {
              await enrollment("decide", { id: request.id, role });
              await refresh();
            }}
          >
            <Field label={tr("Grant role")}>
              <select
                name="role"
                defaultValue={request.decision || ""}
                required
              >
                <option value="" disabled>
                  {" "}
                  {tr("Choose an action")}{" "}
                </option>
                <option value="student">{tr("Student")}</option>
                <option value="staff">{tr("Staff")}</option>
                <option value="reviewer">{tr("Reviewer")}</option>
                <option value="administrator">{tr("Administrator")}</option>
                <option value="declined">
                  {tr("Decline or revoke access")}
                </option>
              </select>
            </Field>
          </Form>
        </article>
      ))}
    </section>
  );
}
