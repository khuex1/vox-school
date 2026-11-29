import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Field, Form, Empty, Identity } from "../ui";
import { community, date } from "../api";
const run = async (action, data, refresh) => {
  await community(action, data);
  await refresh();
};
export function Polls({ model, refresh, compact = false }) {
  const rows = model.polls.filter((p) =>
    compact ? p.state === "open" : p.state !== "draft",
  );
  return (
    <>
      {(compact ? rows.slice(0, 2) : rows).map((p) => (
        <article className="entry" key={p.id}>
          <small>
            {p.state.toUpperCase()} · Ends {date(p.closes)}
          </small>
          <h3>{p.question}</h3>
          {compact ? (
            <a className="textlink" href="#polls">
              View poll
            </a>
          ) : p.state === "open" && !p.voted && model.kind === "student" ? (
            <Form
              label="Cast vote"
              onSave={(d) => run("vote", { ...d, id: p.id }, refresh)}
            >
              {p.options.map((o) => (
                <label className="choice" key={o.id}>
                  <input required type="radio" name="option" value={o.id} />
                  {o.label}
                </label>
              ))}
            </Form>
          ) : p.options.some((o) => o.count != null) ? (
            <ul>
              {p.options.map((o) => (
                <li key={o.id}>
                  {o.label} · {o.count} votes
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">
              {p.voted ? "Vote recorded. " : ""}Results appear after five votes,
              once you vote or the poll closes.
            </p>
          )}
        </article>
      ))}
      {!rows.length && (
        <Empty>No {compact ? "active " : ""}polls right now.</Empty>
      )}
    </>
  );
}
export function Suggestions({ model, refresh }) {
  return (
    <>
      <section>
        <h2>Approved ideas</h2>
        {model.ideas.length ? (
          model.ideas.map((s, i) => (
            <article key={i} className="entry">
              <p>{s.body}</p>
              <small>
                {s.name} · {date(s.created)}
              </small>
            </article>
          ))
        ) : (
          <Empty>Approved school ideas will appear here.</Empty>
        )}
      </section>
      {model.kind === "student" && (
        <section>
          <h2>Suggest an improvement</h2>
          <Form
            reset
            label="Submit idea"
            success="Idea sent for review."
            onSave={(d) => run("suggest", d, refresh)}
          >
            <Field label="Your idea">
              <textarea name="body" required maxLength="4000" />
            </Field>
            <Identity />
          </Form>
        </section>
      )}
    </>
  );
}
export function News({ items }) {
  const published = items.filter((a) => a.published);
  return published.length ? (
    published.map((a) => (
      <article className="entry" key={a.id}>
        <small>{date(a.created)}</small>
        <h3>{a.title}</h3>
        <p>{a.body}</p>
      </article>
    ))
  ) : (
    <Empty>Published school announcements will appear here.</Empty>
  );
}
function PollEditor({ p, refresh }) {
  const initial = p
    ? new Date(
        new Date(p.closes).getTime() -
          new Date(p.closes).getTimezoneOffset() * 60000,
      )
        .toISOString()
        .slice(0, 16)
    : "";
  return (
    <Form
      label="Save poll"
      reset={!p}
      onSave={(d) =>
        run(
          "poll",
          {
            ...d,
            id: p?.id,
            closes: new Date(d.closes).toISOString(),
            options: d.options
              .split("\n")
              .map((x) => x.trim())
              .filter(Boolean),
          },
          refresh,
        )
      }
    >
      <Field label="Question">
        <input
          name="question"
          required
          defaultValue={p?.question}
          maxLength="160"
        />
      </Field>
      <Field label="Options (one per line, 2–10)">
        <textarea
          required
          name="options"
          defaultValue={p?.options.map((o) => o.label).join("\n")}
        />
      </Field>
      <Field label="Closes at (local time)">
        <input
          required
          type="datetime-local"
          name="closes"
          defaultValue={initial}
        />
      </Field>
      <Field label="Publication">
        <select name="state">
          <option value="draft">Save as draft</option>
          <option value="open">Open voting</option>
        </select>
      </Field>
    </Form>
  );
}
function Announcement({ a, refresh }) {
  return (
    <Form
      label="Save announcement"
      reset={!a}
      onSave={(d) => run("announcement", { ...d, id: a?.id }, refresh)}
    >
      <Field label="Title">
        <input required maxLength="160" name="title" defaultValue={a?.title} />
      </Field>
      <Field label="Announcement">
        <textarea
          required
          name="body"
          maxLength="4000"
          defaultValue={a?.body}
        />
      </Field>
      <Field label="Visibility">
        <select name="published" defaultValue={String(a?.published ?? false)}>
          <option value="false">Draft</option>
          <option value="true">Publish to school</option>
        </select>
      </Field>
    </Form>
  );
}
export function Content({ model, refresh }) {
  return (
    <>
      <section>
        <h2>Suggestion review</h2>
        {!model.pending.length && <Empty>No ideas awaiting review.</Empty>}
        {model.pending.map((s) => (
          <Form
            key={s.id}
            label="Confirm decision"
            onSave={(d) => run("moderate", { ...d, id: s.id }, refresh)}
          >
            <p>{s.body}</p>
            <Field label="School-facing text">
              <textarea
                name="body"
                defaultValue={s.body}
                required
                maxLength="4000"
              />
            </Field>
            <Field label="Decision">
              <select name="state">
                <option value="approved">Publish approved idea</option>
                <option value="declined">Decline privately</option>
              </select>
            </Field>
          </Form>
        ))}
      </section>
      <section>
        <h2>Manage polls</h2>
        <details>
          <summary>Create poll</summary>
          <PollEditor refresh={refresh} />
        </details>
        {model.polls.map((p) => (
          <details key={p.id}>
            <summary>
              {p.question} · {p.state}
            </summary>
            {p.state === "draft" ? (
              <PollEditor p={p} refresh={refresh} />
            ) : p.state === "open" ? (
              <Form
                label="Close voting"
                onSave={() => run("close", { id: p.id }, refresh)}
              />
            ) : (
              <p>Voting closed.</p>
            )}
          </details>
        ))}
      </section>
      <section>
        <h2>Announcements</h2>
        <details>
          <summary>Create announcement</summary>
          <Announcement refresh={refresh} />
        </details>
        {model.news.map((a) => (
          <details key={a.id}>
            <summary>
              {a.title} · {a.published ? "Published" : "Draft"}
            </summary>
            <Announcement a={a} refresh={refresh} />
          </details>
        ))}
      </section>
    </>
  );
}
export function Statistics({ model }) {
  return (
    <section>
      <h2>Reports by month</h2>
      <p>Completed months with at least five reports are shown.</p>
      {model.stats.length ? (
        <>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={model.stats}>
              <XAxis dataKey="month" stroke="#aaa" />
              <YAxis allowDecimals={false} stroke="#aaa" />
              <Tooltip />
              <Bar dataKey="count" fill="#ef665b" />
            </BarChart>
          </ResponsiveContainer>
          {model.stats.map((s) => (
            <p key={s.month}>
              {s.month} · {s.count} reports
            </p>
          ))}
        </>
      ) : (
        <Empty>No months meet the publication threshold yet.</Empty>
      )}
    </section>
  );
}
export function Access({ model, refresh }) {
  return (
    <>
      <section>
        <h2>Reviewer access</h2>
        {model.staff.map((p) => (
          <div className="row" key={p.id}>
            <span>
              {p.name}
              <small>
                {p.reviewer ? "Authorized reviewer" : "Staff member"}
              </small>
            </span>
            <Form
              label={p.reviewer ? "Revoke" : "Grant access"}
              onSave={() =>
                run("reviewer", { id: p.id, enabled: !p.reviewer }, refresh)
              }
            />
          </div>
        ))}
      </section>
      <section>
        <h2>Case routing</h2>
        <p>
          Students select their reviewer. Staff can request a transfer for the
          student to confirm.
        </p>
        {model.routing.map((r) => (
          <details key={r.id}>
            <summary>{r.ref}</summary>
            <Form
              label="Propose transfer"
              onSave={(d) => run("route", { ...d, id: r.id }, refresh)}
            >
              <Field label="Proposed reviewer">
                <select name="recipient" required defaultValue="">
                  <option disabled value="">
                    Select reviewer
                  </option>
                  {model.recipients
                    .filter((p) => p.id !== r.reviewer)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </Field>
            </Form>
          </details>
        ))}
      </section>
      <section>
        <h2>Access and publication history</h2>
        {model.audit.map((a, i) => (
          <p key={i}>
            {date(a.created)} · {a.actor} · {a.action}
          </p>
        ))}
        {!model.audit.length && <Empty>No changes recorded.</Empty>}
      </section>
    </>
  );
}
