import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  FolderLock,
  Lightbulb,
  ChartNoAxesColumn,
  Newspaper,
  ShieldCheck,
  Users,
  Inbox,
  LogOut,
  Plus,
  LockKeyhole,
  MessageSquare,
  Mail,
} from "lucide-react";
import { client, rpc } from "./api";
import { Brand, Field, Form, Notice, Signal } from "./ui";
import { ReportList, NewReport, Case } from "./features/Reports";
import {
  Polls,
  Suggestions,
  Content,
  Access,
  News,
  Statistics,
} from "./features/Community";
import { Membership, OwnerPanel } from "./features/Enrollment";
import "./styles.css";

function Login() {
  const [signup, setSignup] = useState(false);
  return (
    <main className="gate">
      <header>
        <Brand />
        <span className="tag">
          <LockKeyhole size={15} /> Private school workspace
        </span>
      </header>
      <div className="loginGrid">
        <div className="intro">
          <div className="kicker">
            <i /> School feedback & reporting
          </div>
          <h1>
            Your voice
            <br />
            belongs <strong>here.</strong>
          </h1>
          <p>Raise a concern, share an idea, or take part in a school poll.</p>
          <Signal />
        </div>
        <section className="loginCard">
          <span className="iconbox">
            <LockKeyhole />
          </span>
          <h2>VOX sign-in</h2>
          <p>Students and staff can use a personal email address.</p>
          <Form
            label={signup ? "Send verification link" : "Send sign-in link"}
            success="If your account is eligible, a sign-in link will arrive in your inbox."
            onSave={async ({ email }) => {
              if (!client)
                throw Error(
                  "School authentication is not configured. Contact your school administrator.",
                );
              const { error } = await client.auth.signInWithOtp({
                email,
                options: {
                  shouldCreateUser: signup,
                  emailRedirectTo: location.origin,
                },
              });
              if (error)
                throw Error(
                  "Unable to send a link. Check your email address and try again in a moment.",
                );
            }}
          >
            <Field label="Email address">
              <div className="inputIcon">
                <Mail />
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                />
              </div>
            </Field>
          </Form>
          <button type="button" onClick={() => setSignup(!signup)}>
            {signup ? "Back to sign-in" : "Create an account"}
          </button>
          <p className="hint">
            Your sign-in link also restores access if you are signed out.
          </p>
        </section>
      </div>
      <Notice />
    </main>
  );
}
const items = [
  ["home", "Overview", LayoutDashboard],
  ["reports", "My reports", FolderLock],
  ["ideas", "Suggestions", Lightbulb],
  ["polls", "School polls", ChartNoAxesColumn],
  ["news", "Announcements", Newspaper],
  ["inbox", "Reviewer inbox", Inbox],
  ["content", "School content", MessageSquare],
  ["stats", "Statistics", ChartNoAxesColumn],
  ["access", "Reviewer access", Users],
];
function Workspace({ session, owner }) {
  const [model, M] = useState(null),
    [error, E] = useState(""),
    [path, P] = useState(location.hash.slice(1) || "home");
  const refresh = async () => {
    try {
      M(await rpc("workspace"));
      E("");
    } catch (e) {
      M(null);
      E(e.message);
    }
  };
  useEffect(() => {
    refresh();
    const sync = () => P(location.hash.slice(1) || "home");
    window.addEventListener("hashchange", sync);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("focus", refresh);
    };
  }, [session.user.id]);
  const logout = async () => {
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) E(error.message);
    else location.hash = "";
  };
  if (!model)
    return (
      <main className="gate">
        <Brand />
        <section>
          <h2>{error ? "Workspace unavailable" : "Opening your workspace…"}</h2>
          {error && (
            <>
              <p role="alert">{error}</p>
              <button onClick={refresh}>Retry</button>{" "}
              <button onClick={logout}>Sign out</button>
            </>
          )}
        </section>
      </main>
    );
  const student = model.kind === "student";
  const nav = items.filter(([key]) =>
    key === "inbox"
      ? model.reviewer
      : ["content", "stats", "access"].includes(key)
        ? model.admin
        : key === "reports"
          ? student
          : true,
  );
  if (owner) nav.push(["owner", "Owner panel", Users]);
  const page = path.split("/")[0];
  let allowed =
    nav.some(([k]) => k === page) ||
    page === "case" ||
    (page === "new" && student);
  const title =
    page === "new"
      ? "Submit a report"
      : page === "case"
        ? "Report details"
        : nav.find(([k]) => k === page)?.[1];
  const props = { model, refresh };
  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        <div className="navlabel">Workspace</div>
        <nav>
          {nav.map(([key, text, Icon]) => (
            <a
              key={key}
              className={page === key ? "active" : ""}
              href={"#" + key}
            >
              <Icon size={19} />
              {text}
            </a>
          ))}
        </nav>
        <div className="identity">
          <b>{model.name}</b>
          <small>{student ? "Student" : "School staff"}</small>
          <button onClick={logout}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </aside>
      <main className="desk">
        <header className="top">
          <span>
            Workspace <span className="slash">/</span> {title || "Page"}
          </span>
          <span className="tag">
            <LockKeyhole size={14} /> Private workspace
          </span>
        </header>
        <div className="canvas" key={path}>
          {!allowed ? (
            <section>
              <h1>Page unavailable</h1>
              <a href="#home">Return to overview</a>
            </section>
          ) : page === "home" ? (
            <>
              <div className="hero">
                <div>
                  <div className="kicker">
                    <i />
                    {student ? "Student" : "Staff"} workspace
                  </div>
                  <h1>Welcome, {model.name.split(" ")[0]}.</h1>
                  <p>
                    {student
                      ? "Your reports, ideas, and school updates in one place."
                      : "Review your school workspace and recent activity."}
                  </p>
                  {student && (
                    <a className="primary" href="#new">
                      <Plus size={18} /> Submit a report
                    </a>
                  )}
                </div>
                <Signal />
              </div>
              <div className="panels">
                <section>
                  <h2>
                    <FolderLock /> Recent reports
                  </h2>
                  <ReportList rows={model.reports.slice(0, 3)} />
                </section>
                <section>
                  <h2>
                    <ChartNoAxesColumn /> Active polls
                  </h2>
                  <Polls {...props} compact />
                </section>
              </div>
              <section>
                <h2>
                  <Newspaper /> School announcements
                </h2>
                <News items={model.news} />
              </section>
              <Notice />
            </>
          ) : (
            <>
              <h1>{title}</h1>
              {page === "new" ? (
                <NewReport {...props} />
              ) : page === "case" ? (
                <Case {...props} reference={path.slice(5)} />
              ) : page === "reports" || page === "inbox" ? (
                <section>
                  <ReportList rows={model.reports} admin={page === "inbox"} />
                </section>
              ) : page === "ideas" ? (
                <Suggestions {...props} />
              ) : page === "polls" ? (
                <section>
                  <Polls {...props} />
                </section>
              ) : page === "news" ? (
                <section>
                  <News items={model.news} />
                </section>
              ) : page === "stats" ? (
                <Statistics {...props} />
              ) : page === "owner" ? (
                <OwnerPanel />
              ) : page === "content" ? (
                <Content {...props} />
              ) : (
                <Access {...props} />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
function App() {
  const [session, S] = useState(undefined);
  useEffect(() => {
    if (!client) {
      S(null);
      return;
    }
    const { data } = client.auth.onAuthStateChange((_event, s) => S(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session === undefined ? (
    <main className="gate">
      <Brand />
      <p role="status">Checking session…</p>
    </main>
  ) : session ? (
    <Membership key={session.user.id}>
      {(owner) => <Workspace session={session} owner={owner} />}
    </Membership>
  ) : (
    <Login />
  );
}
createRoot(document.getElementById("root")).render(<App />);
