import React, { useState, useEffect } from "react";
import { lang } from "./locale";
export function Briefing({ data }) {
  const [message, setMessage] = useState("");
  const u = lang === "uz";
  const pending = data.pending,
    reviewers = data.reviewers.length,
    assigned = data.reviewers.reduce((n, r) => n + r.assigned, 0);
  useEffect(() => {
    let active = true,
      session;
    setMessage("");
    async function summarize() {
      try {
        const model = globalThis.LanguageModel;
        const options = {
          expectedOutputs: [{ type: "text", languages: [lang] }],
        };
        if (
          !model ||
          (await model.availability(options)) !== "available" ||
          !active
        )
          return;
        session = await model.create(options);
        if (!active) {
          session.destroy();
          return;
        }
        const result = await session.prompt(
          "Write one factual sentence in " +
            (u ? "Uzbek Latin" : "English") +
            " summarizing these school administration counts. Pending requests: " +
            pending +
            "; active reviewers: " +
            reviewers +
            "; assigned cases: " +
            assigned +
            ". Use only these counts.",
        );
        if (active) setMessage(result);
      } catch {
        if (active) setMessage("");
      }
    }
    summarize();
    return () => {
      active = false;
      session?.destroy();
    };
  }, [pending, reviewers, assigned, u]);
  return (
    <aside className="brief">
      <h3>{u ? "AI yordamchi" : "AI assistant"}</h3>
      <p>
        {message ||
          (u
            ? `Kutilayotgan so‘rovlar: ${pending}. Faol mas’ullar: ${reviewers}. Ularga biriktirilgan murojaatlar: ${assigned}.`
            : `${pending} requests await approval. ${reviewers} active reviewers have ${assigned} assigned cases.`)}
      </p>
      <small>
        {message
          ? u
            ? "Qurilmadagi AI xulosasi"
            : "On-device AI summary"
          : u
            ? "Hisoblagichlar asosidagi sharh"
            : "Summary from live counts"}
      </small>
    </aside>
  );
}
