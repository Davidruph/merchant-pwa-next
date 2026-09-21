"use client";
import { ThemePicker } from "@/components/theme/Theme";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { emailSchema, otpSchema } from "@/lib/domain/schemas";
import { Field, Message, buttonClass } from "@/components/ui/feedback";
import GoogleSignInButton from "./GoogleSignInButton";
export default function LoginForm({
  enabled,
  google,
  oauthError
}: {
  enabled: boolean;
  google: boolean;
  oauthError: boolean;
}) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState(
    oauthError
      ? "Google sign-in was cancelled or could not be completed. Please try again."
      : ""
  );
  const [success, setSuccess] = useState("");
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown((v) => v - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  async function run(kind: "send" | "verify" | "google") {
    if (lock.current || !enabled || (kind === "send" && cooldown > 0)) return;
    setError("");
    setSuccess("");
    if (kind !== "google") {
      const result = emailSchema.safeParse(email);
      if (!result.success) {
        setError(result.error.issues[0].message);
        return;
      }
      setEmail(result.data);
      if (kind === "verify" && !otpSchema.safeParse(code).success) {
        setError("Enter the code from your email.");
        return;
      }
    }
    lock.current = true;
    setBusy(true);
    try {
      const db = createClient();
      if (kind === "google") {
        const { data, error } = await db.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: `${window.location.origin}/auth/callback`,
            skipBrowserRedirect: true
          }
        });
        if (error || !data.url)
          throw new Error("Google sign-in is unavailable. Try email instead.");
        window.location.assign(data.url);
        return;
      }
      const normalized = emailSchema.parse(email);
      if (kind === "send") {
        const { error } = await db.auth.signInWithOtp({ email: normalized });
        if (error) {
          if (error.status === 429) setCooldown(60);
          throw new Error(
            "We couldn’t send a code. Please wait a minute and try again."
          );
        }
        setStep("code");
        setCooldown(60);
        setCode("");
        setSuccess("Code sent. Check your inbox and spam folder.");
      } else {
        const { error } = await db.auth.verifyOtp({
          email: normalized,
          token: code.trim(),
          type: "email"
        });
        if (error)
          throw new Error(
            error.code === "otp_expired"
              ? "This code has expired or is no longer valid. Request a new code."
              : "That code couldn’t be verified. Check it and try again."
          );
        setSuccess("You’re signed in. Opening your business…");
        window.location.replace("/");
        return;
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to connect. Please try again."
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <main className="max-w-[480px] mx-auto min-h-screen sm:min-h-0 sm:my-16 sm:rounded-3xl sm:border sm:border-border sm:bg-surface sm:shadow-sm px-6 sm:px-10 pt-12 pb-10 space-y-6">
      <Link
        href="/"
        className="cursor-pointer w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center font-bold"
      >
        K
      </Link>
      <div>
        <h1 className="text-3xl font-bold mb-2">
          {step === "email" ? "Welcome to Kanti" : "Enter your code"}
        </h1>
        <p className="text-ink-secondary">
          {step === "email"
            ? "Sign in to your business with your email."
            : `We sent a sign-in code to ${email}.`}
        </p>
      </div>
      {!enabled && (
        <Message>
          Finish Supabase setup to sign in: add the two keys from .env.example
          to .env.local, then restart the app.
        </Message>
      )}
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void run(step === "email" ? "send" : "verify");
        }}
      >
        {step === "email" ? (
          <Field
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={busy}
          />
        ) : (
          <Field
            label="Verification code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            disabled={busy}
          />
        )}
        {error && <Message error>{error}</Message>}
        {success && <Message>{success}</Message>}
        <button disabled={busy || !enabled} className={`${buttonClass} w-full`}>
          {busy
            ? "Please wait…"
            : step === "email"
              ? "Send sign-in code"
              : "Verify & sign in"}
        </button>
      </form>
      {step === "code" ? (
        <div className="flex justify-between text-sm text-primary">
          <button
            disabled={busy || cooldown > 0}
            onClick={() => void run("send")}
          >
            {cooldown ? `Resend in ${cooldown}s` : "Resend code"}
          </button>
          <button
            disabled={busy}
            onClick={() => {
              setStep("email");
              setCode("");
              setError("");
              setSuccess("");
            }}
          >
            Change email
          </button>
        </div>
      ) : (
        google && (
          <GoogleSignInButton
            disabled={busy || !enabled}
            onClick={() => void run("google")}
          />
        )
      )}
      <p className="text-xs leading-relaxed text-ink-secondary">
        After signing in, you’ll be asked to accept our{" "}
        <Link href="/terms" className="text-primary underline">
          Terms & conditions
        </Link>{" "}
        and acknowledge our{" "}
        <Link href="/privacy" className="text-primary underline">
          Privacy notice
        </Link>{" "}
        before your first visit to the workspace.
      </p>
      <ThemePicker/>
    </main>
  );
}
