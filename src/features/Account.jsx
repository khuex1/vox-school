import React, { useState } from "react";
import {
  AudioLines,
  Mail,
  KeyRound,
  Vote,
  Lightbulb,
  MessageSquare,
} from "lucide-react";
import { Appearance } from "../Appearance";
import { client } from "../api";
import { lang } from "../locale";
import { Brand, Field, Form, Signal, Notice } from "../ui";
const say = (en, uz) => (lang === "uz" ? uz : en);
const setupUrl = () => location.origin + "/?account=password";
function Password({ fresh = false }) {
  return (
    <Field label={say("Password", "Parol")}>
      <input
        type="password"
        name="password"
        autoComplete={fresh ? "new-password" : "current-password"}
        minLength={fresh ? 8 : 1}
        required
      />
    </Field>
  );
}
export function PasswordSettings() {
  return (
    <main className="gate">
      <header>
        <Brand />
        <Appearance />
      </header>
      <section className="passwordCard">
        <KeyRound />
        <h1>{say("Set your password", "Parol o‘rnatish")}</h1>
        <p>
          {say(
            "Use at least eight characters. Next time, sign in with your email and password.",
            "Kamida sakkizta belgi kiriting. Keyingi safar elektron pochta va parol bilan kirasiz.",
          )}
        </p>
        <Form
          reset
          label={say("Save password", "Parolni saqlash")}
          success={say("Password saved.", "Parol saqlandi.")}
          onSave={async (d) => {
            if (d.password !== d.confirm)
              throw Error(
                say("The passwords differ.", "Parollar mos kelmadi."),
              );
            const { error } = await client.auth.updateUser({
              password: d.password,
            });
            if (error) throw Error(error.message);
          }}
        >
          <Password fresh />
          <Field label={say("Repeat password", "Parolni takrorlang")}>
            <input
              name="confirm"
              type="password"
              autoComplete="new-password"
              required
            />
          </Field>
        </Form>
        <a className="textlink" href="/">
          {say("Open workspace", "Ish maydoniga kirish")}
        </a>
      </section>
    </main>
  );
}
export function Login() {
  const [mode, setMode] = useState("login");
  const signup = mode === "signup",
    reset = mode === "reset";
  const title = reset
    ? say("Set or reset password", "Parol o‘rnatish yoki tiklash")
    : signup
      ? say("Create an account", "Hisob yaratish")
      : say("Welcome back", "Xush kelibsiz");
  return (
    <main className="gate publicGate">
      <header>
        <Brand />
        <Appearance />
      </header>
      <div className="loginGrid">
        <div className="intro">
          <div className="kicker">
            <i />
            {say("Community feedback", "Hamjamiyat fikri")}
          </div>
          <h1>
            {say("Your voice", "Sizning fikringiz")}
            <br />
            <strong>{say("belongs here.", "muhim.")}</strong>
          </h1>
          <Signal />
          <div className="publicFeatures">
            {[
              [MessageSquare, say("Raise a concern", "Murojaat yuborish")],
              [Lightbulb, say("Suggest an idea", "Taklif kiritish")],
              [Vote, say("Vote in polls", "Ovoz berish")],
            ].map(([Icon, label]) => (
              <span key={label}>
                <Icon size={17} />
                {label}
              </span>
            ))}
          </div>
        </div>
        <section className="loginCard">
          <span className="iconbox">{reset ? <Mail /> : <KeyRound />}</span>
          <h2>{title}</h2>
          <p>
            {reset
              ? say(
                  "Get a one-time email link to choose your password.",
                  "Parol tanlash uchun pochtangizga bir martalik havola oling.",
                )
              : signup
                ? say(
                    "Use a personal email and confirm it once.",
                    "Shaxsiy elektron pochtangizni kiriting va uni bir marta tasdiqlang.",
                  )
                : say(
                    "Enter your email and password.",
                    "Elektron pochta va parolingizni kiriting.",
                  )}
          </p>
          <Form
            key={mode}
            label={
              reset
                ? say("Send recovery link", "Tiklash havolasini yuborish")
                : signup
                  ? title
                  : say("Sign in", "Kirish")
            }
            success={
              reset
                ? say(
                    "If the account exists, check your inbox.",
                    "Hisob mavjud bo‘lsa, pochtangizni tekshiring.",
                  )
                : signup
                  ? say(
                      "Check your email to confirm your account.",
                      "Hisobni tasdiqlash uchun pochtangizni tekshiring.",
                    )
                  : say("Signed in.", "Tizimga kirdingiz.")
            }
            onSave={async ({ email, password }) => {
              const auth = client?.auth;
              if (!auth)
                throw Error(
                  say("Sign-in unavailable.", "Kirish vaqtincha ishlamayapti."),
                );
              email = email.trim();
              const result = reset
                ? await auth.resetPasswordForEmail(email, {
                    redirectTo: setupUrl(),
                  })
                : signup
                  ? await auth.signUp({
                      email,
                      password,
                      options: { emailRedirectTo: location.origin },
                    })
                  : await auth.signInWithPassword({ email, password });
              if (result.error) throw Error(result.error.message);
            }}
          >
            <Field label={say("Email address", "Elektron pochta")}>
              <input
                type="email"
                name="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
              />
            </Field>
            {!reset && <Password fresh={signup} />}
          </Form>
          <div className="authLinks">
            {mode !== "login" && (
              <button onClick={() => setMode("login")}>
                {say("Back to sign-in", "Kirishga qaytish")}
              </button>
            )}
            {mode === "login" && (
              <>
                <button onClick={() => setMode("signup")}>
                  {say("Create an account", "Hisob yaratish")}
                </button>
                <button onClick={() => setMode("reset")}>
                  {say("Set or reset password", "Parol o‘rnatish yoki tiklash")}
                </button>
              </>
            )}
          </div>
        </section>
      </div>
      <Notice />
    </main>
  );
}
