import React from "react";
import { lang } from "./locale";
const palettes = {
  blue: ["#81b9ff", "Blue", "Ko‘k"],
  green: ["#76d2a2", "Green", "Yashil"],
  red: ["#ff8479", "Red", "Qizil"],
  violet: ["#bf9bff", "Violet", "Binafsha"],
  orange: ["#ffb075", "Orange", "To‘q sariq"],
};
function apply(color) {
  document.documentElement.style.setProperty(
    "--red",
    (palettes[color] || palettes.blue)[0],
  );
}
apply(localStorage.getItem("vox.color"));
export function Appearance() {
  return (
    <div className="appearance">
      <select
        aria-label={lang === "uz" ? "Til" : "Language"}
        value={lang}
        onChange={(e) => {
          localStorage.setItem("vox.language", e.target.value);
          location.reload();
        }}
      >
        <option value="en">English</option>
        <option value="uz">O‘zbekcha</option>
      </select>
      <select
        aria-label={lang === "uz" ? "Rang" : "Accent color"}
        defaultValue={localStorage.getItem("vox.color") || "blue"}
        onChange={(e) => {
          localStorage.setItem("vox.color", e.target.value);
          apply(e.target.value);
        }}
      >
        {Object.entries(palettes).map(([key, v]) => (
          <option key={key} value={key}>
            {v[lang === "uz" ? 2 : 1]}
          </option>
        ))}
      </select>
    </div>
  );
}
