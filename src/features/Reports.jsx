import { tr } from "../locale";
import React, { useEffect, useState } from "react";
import { rpc, categories, date } from "../api";
import { Field, Form, Notice, Empty } from "../ui";
export function ReportList({ rows, admin = false }) {
  const [status, S] = useState(""),
    [cat, C] = useState("");
  const filtered = rows.filter(
    (r) => (!status || r.status === status) && (!cat || r.category === cat),
  );
  return (
    <>
      {admin && (
        <div className="filters">
          <Field label={tr("Status")}>
            <select value={status} onChange={(e) => S(e.target.value)}>
              <option value="">{tr("All statuses")}</option>
              {["Submitted", "Under Review", "Resolved", "Closed"].map((s) => (
                <option key={s} value={s}>
                  {tr(s)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tr("Category")}>
            <select value={cat} onChange={(e) => C(e.target.value)}>
              <option value="">{tr("All categories")}</option>
              {categories.map((s) => (
                <option key={s} value={s}>
                  {tr(s)}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}
      {filtered.length ? (
        filtered.map((r) => (
          <a className="row" key={r.ref} href={"#case/" + r.ref}>
            <span>
              <b>{tr(r.category)}</b>
              <small>
                {date(r.created)} · {r.ref.slice(0, 11)}
              </small>
            </span>
            <em>{tr(r.status)}</em>
          </a>
        ))
      ) : (
        <Empty>
          {admin
            ? tr("No assigned reports match these filters.")
            : tr("Your submitted reports will appear here.")}
        </Empty>
      )}
    </>
  );
}
export function NewReport({ model, refresh }) {
  const [key] = useState(() => crypto.randomUUID());
  if (model.recipients.length < 2)
    return (
      <section>
        <h2>{tr("Report intake is paused")}</h2>
        <p>
          {" "}
          {tr(
            "The school needs two available reviewers before accepting reports. Contact a trusted school adult directly.",
          )}{" "}
        </p>
      </section>
    );
  return (
    <section>
      <Notice />
      <Form
        label={tr("Submit report")}
        onSave={async (d) => {
          const ref = await rpc("submit_report", {
            data: { ...d, request: key, anonymous: true },
          });
          await refresh();
          location.hash = "case/" + ref;
        }}
      >
        <Field label={tr("Category")}>
          <select name="category" required defaultValue="">
            <option value="" disabled>
              {" "}
              {tr("Select a category")}{" "}
            </option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {tr(c)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={tr("Person involved (optional)")}>
          <input name="involved" maxLength="160" />
        </Field>
        <Field label={tr("What happened?")}>
          <textarea
            required
            name="description"
            maxLength="4000"
            placeholder={tr(
              "Share what the reviewer needs to understand your concern.",
            )}
          />
        </Field>
        <p className="hint">
          {" "}
          {tr(
            "Leave out passwords, private contact details, and unrelated personal information.",
          )}{" "}
        </p>
        <p className="hint">
          {tr(
            "Reports are anonymous to reviewers. VOX keeps a private link to your account so you can track your report. Details you write could still identify you.",
          )}
        </p>
        <Field label={tr("Who should receive this report?")}>
          <select name="recipient" required defaultValue="">
            <option value="" disabled>
              {" "}
              {tr("Choose a trusted reviewer")}{" "}
            </option>
            {model.recipients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <p className="hint">
          {" "}
          {tr("Choose another reviewer if someone listed is involved.")}{" "}
        </p>
      </Form>
    </section>
  );
}
export function Case({ reference, model, refresh }) {
  const [r, R] = useState(null),
    [err, E] = useState(""),
    [version, V] = useState(0);
  useEffect(() => {
    let live = true;
    R(null);
    E("");
    rpc("case_detail", { ref: reference })
      .then((v) => live && R(v))
      .catch((e) => live && E(e.message));
    return () => {
      live = false;
    };
  }, [reference, version]);
  const update = async (action, d) => {
    await rpc("review_case", { data: { action, ...d, ref: reference } });
    V((v) => v + 1);
    await refresh();
  };
  if (err) return <p role="alert">{err}</p>;
  if (!r) return <p role="status">{tr("Loading case…")}</p>;
  let next = {
    Submitted: ["Under Review", "Closed"],
    "Under Review": ["Resolved", "Closed"],
    Resolved: ["Under Review"],
    Closed: ["Under Review"],
  }[r.status];
  return (
    <>
      <section>
        <em>{tr(r.status)}</em>
        <h2>{tr(r.category)}</h2>
        <p className="ref">{r.reference}</p>
        <small>
          {" "}
          {tr("Submitted")} {date(r.created)} ·{" "}
          {r.anonymous ? tr("Anonymous") : r.reporter}
        </small>
        {r.involved && (
          <p>
            {tr("Person involved:")} {r.involved}
          </p>
        )}
        <p className="preserve">{r.description}</p>
      </section>
      <section>
        <h2>{tr("Case timeline")}</h2>
        {r.updates.map((u, i) => (
          <div className="entry" key={i}>
            <small>{date(u.created)}</small>
            <b>
              {u.kind === "internal"
                ? tr("Private staff note")
                : u.kind === "shared"
                  ? tr("Update for student")
                  : tr(u.status)}
            </b>
            <p className="preserve">{u.body}</p>
          </div>
        ))}
      </section>
      {model.reviewer ? (
        <>
          <section>
            <h2>{tr("Change status")}</h2>
            <Form onSave={(d) => update("status", d)}>
              <Field label={tr("New status")}>
                <select name="status">
                  {next.map((s) => (
                    <option key={s} value={s}>
                      {tr(s)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={tr("Internal reason (required to reopen)")}>
                <textarea
                  name="body"
                  required={["Resolved", "Closed"].includes(r.status)}
                  maxLength="4000"
                />
              </Field>
            </Form>
          </section>
          {["internal", "shared"].map((action) => (
            <section key={action}>
              <h2>
                {action === "internal"
                  ? tr("Private staff note")
                  : tr("Update for student")}
              </h2>
              <Form
                label={
                  action === "internal"
                    ? tr("Save private note")
                    : tr("Share with student")
                }
                onSave={(d) => update(action, d)}
              >
                <Field label={tr("Message")}>
                  <textarea name="body" required maxLength="4000" />
                </Field>
              </Form>
            </section>
          ))}
        </>
      ) : (
        <section>
          <h2>{tr("Receiving reviewer")}</h2>
          {r.proposed && (
            <p>
              {" "}
              {tr("Staff propose transferring this case to")}{" "}
              {model.recipients.find((p) => p.id === r.proposed)?.name}
              {tr(". Select that reviewer below to approve.")}{" "}
            </p>
          )}
          <Form
            label={tr("Confirm reviewer")}
            onSave={async (d) => {
              await rpc("transfer_case", { data: { ...d, ref: reference } });
              V((v) => v + 1);
            }}
          >
            <Field label={tr("Choose who may review this case")}>
              <select name="recipient" defaultValue={r.recipient}>
                {model.recipients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          </Form>
        </section>
      )}
    </>
  );
}
