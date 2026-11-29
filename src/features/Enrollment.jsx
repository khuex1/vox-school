import React, { useEffect, useState } from "react";
import { client, rpc } from "../api";
import { Brand, Field, Form, Empty } from "../ui";

const enrollment = (action, data = {}) => rpc("enrollment", { action, data });

export function Membership({ children }) {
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
      <Brand />
      <section>
        <h2>Request VOX access</h2>
        {error ? (
          <p role="alert">{error}</p>
        ) : !state ? (
          <p role="status">Checking your account…</p>
        ) : state.request ? (
          <p>
            {state.request.decision === "declined"
              ? "Your request was declined."
              : "Your request is awaiting the project owner's review."}
          </p>
        ) : (
          <Form
            label="Request access"
            onSave={async (data) => {
              await enrollment("request", data);
              await refresh();
            }}
          >
            <Field label="Your name">
              <input name="name" maxLength={160} required />
            </Field>
            <Field label="I am a">
              <select name="requested">
                <option value="student">Student</option>
                <option value="staff">Teacher or school staff</option>
              </select>
            </Field>
          </Form>
        )}
        <button type="button" onClick={refresh}>
          Check status
        </button>
        <button
          type="button"
          onClick={() => client.auth.signOut({ scope: "local" })}
        >
          Sign out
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
      <h2>Account requests</h2>
      <p>
        Confirm school membership before granting access. An email verification
        only confirms control of the inbox.
      </p>
      {error && <p role="alert">{error}</p>}
      {!requests && !error && <p role="status">Loading requests…</p>}
      {requests?.length === 0 && <Empty>No account requests yet.</Empty>}
      {requests?.map((request) => (
        <article className="entry" key={request.id}>
          <h3>{request.name}</h3>
          <p>
            {request.email} · Requested {request.requested} ·{" "}
            {request.decision || "Pending"}
          </p>
          <Form
            label="Save access"
            onSave={async ({ role }) => {
              await enrollment("decide", { id: request.id, role });
              await refresh();
            }}
          >
            <Field label="Grant role">
              <select
                name="role"
                defaultValue={request.decision || ""}
                required
              >
                <option value="" disabled>
                  Choose an action
                </option>
                <option value="student">Student</option>
                <option value="staff">Staff</option>
                <option value="reviewer">Reviewer</option>
                <option value="administrator">Administrator</option>
                <option value="declined">Decline or revoke access</option>
              </select>
            </Field>
          </Form>
        </article>
      ))}
    </section>
  );
}
