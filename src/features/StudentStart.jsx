import React, { useState } from "react";
import { lang, tr } from "../locale";
import { Lightbulb, Vote, Compass } from "lucide-react";
const scenarios = [
  [["A classroom tap is leaking.", "Sinfdagi jo‘mrakdan suv oqmoqda."], "new"],
  [
    [
      "You have an idea for a reading club.",
      "Kitobxonlik klubi uchun g‘oyangiz bor.",
    ],
    "ideas",
  ],
  [
    [
      "Choose a theme in the active school poll.",
      "Faol maktab so‘rovnomasida mavzuni tanlang.",
    ],
    "polls",
  ],
];
const destinations = {
  new: "Submit a report",
  ideas: "Suggestions",
  polls: "School polls",
};
export function StudentStart({ polls }) {
  const [index, setIndex] = useState(0),
    [answer, setAnswer] = useState(null);
  const uz = lang === "uz",
    [question, route] = scenarios[index];
  const available = polls.filter((p) => p.state === "open" && !p.voted).length;
  return (
    <section>
      <h2>
        <Compass />
        {uz ? "Bugun nimadan boshlaysiz?" : "What would you like to do today?"}
      </h2>
      <div className="student-links">
        <a href="#ideas">
          <Lightbulb />
          {uz
            ? "Maktab uchun g‘oya taklif qiling"
            : "Suggest a school improvement"}
        </a>
        <a href="#polls">
          <Vote />
          {tr("School polls")} · {available}{" "}
          {uz ? "ta ovoz berish imkoniyati" : "available to vote"}
        </a>
      </div>
      <details>
        <summary>
          {uz
            ? "Mashq: qaysi bo‘lim mos keladi?"
            : "Practice: which VOX feature would you use?"}
        </summary>
        <p>{question[uz ? 1 : 0]}</p>
        <div className="practice-actions">
          {Object.entries(destinations).map(([key, label]) => (
            <button key={key} onClick={() => setAnswer(key)}>
              {tr(label)}
            </button>
          ))}
        </div>
        {answer && (
          <p role="status">
            {answer === route
              ? uz
                ? "To‘g‘ri!"
                : "Correct!"
              : uz
                ? "Yana urinib ko‘ring."
                : "Try another option."}
          </p>
        )}
        {answer === route && (
          <button
            onClick={() => {
              setIndex((index + 1) % scenarios.length);
              setAnswer(null);
            }}
          >
            {uz ? "Keyingi vaziyat" : "Next scenario"}
          </button>
        )}
      </details>
    </section>
  );
}
