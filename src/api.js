import { lang, tr } from "./locale";
import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const client =
  url && key
    ? createClient(url, key, { auth: { storage: sessionStorage } })
    : null;
export async function rpc(name, args = {}) {
  const { data, error } = await client.rpc(name, args);
  if (error)
    throw new Error(
      error.code === "23505"
        ? "This action has already been recorded."
        : tr(error.message),
    );
  return data;
}
export const community = (action, data) => rpc("community", { action, data });
export const categories = [
  "Teacher-related concern",
  "Student-related concern",
  "Bullying or harassment concern",
  "School facilities",
  "Other",
];
export const date = (value) =>
  new Intl.DateTimeFormat(lang === "uz" ? "uz-UZ" : "en-GB", {
    dateStyle: "medium",
  }).format(new Date(value));
