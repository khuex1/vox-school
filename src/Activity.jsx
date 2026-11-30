import React, { useEffect, useState } from "react";
import { Briefing } from "./Briefing";
import { rpc } from "./api";
import { lang, tr } from "./locale";
export function Activity() {
  const [data, D] = useState(null),
    [err, E] = useState(false);
  useEffect(() => {
    let live = true;
    async function refresh() {
      try {
        const v = await rpc("owner_activity");
        if (live) {
          D(v);
          E(false);
        }
      } catch {
        if (live) {
          D(null);
          E(true);
        }
      }
    }
    refresh();
    const t = setInterval(refresh, 60000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);
  const u = lang === "uz";
  return (
    <section>
      <h2>{u ? "Faoliyat sharhi" : "Activity briefing"}</h2>
      <p>
        {u
          ? "Panel ochiq bo‘lganda har daqiqada yangilanadi."
          : "Updates every minute while this panel is open."}
      </p>
      {err ? (
        <p role="alert">
          {u ? "Yuklab bo‘lmadi." : "Unable to load activity."}
        </p>
      ) : !data ? (
        <p>…</p>
      ) : (
        <>
          <Briefing data={data} />
          <h3>
            {data.pending}{" "}
            {u
              ? "ta so‘rov qaroringizni kutmoqda"
              : "account requests awaiting your decision"}
          </h3>
          <h3>{u ? "Mas’ullar faoliyati" : "Reviewer workload"}</h3>
          {data.reviewers.map((r) => (
            <div className="row" key={r.id}>
              <b>{r.name}</b>
              <span>
                {r.assigned} {u ? "ta biriktirilgan" : "assigned"} · {r.updates}{" "}
                {u ? "ta yangilanish" : "updates"}
              </span>
            </div>
          ))}
          {!data.reviewers.length && (
            <p>{u ? "Faol mas’ullar yo‘q." : "No active reviewers."}</p>
          )}
          <h3>{u ? "So‘nggi harakatlar" : "Latest reviewer actions"}</h3>
          {data.events.map((e) => (
            <div className="row" key={e.id}>
              <b>{e.who}</b>
              <span>
                {tr(
                  e.status ||
                    (e.kind === "shared"
                      ? "Update for student"
                      : "Private staff note"),
                )}{" "}
                · {new Date(e.created).toLocaleString(u ? "uz-UZ" : "en-GB")}
              </span>
            </div>
          ))}
          {!data.events.length && (
            <p>
              {u ? "Hozircha harakatlar yo‘q." : "No reviewer actions yet."}
            </p>
          )}
        </>
      )}
    </section>
  );
}
