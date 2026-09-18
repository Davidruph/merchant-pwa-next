"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { signOut } from "@/lib/actions";
import { LEGAL_VERSION } from "@/lib/legal";
import { acceptLegalTerms } from "@/lib/legal-actions";
import { Message, buttonClass } from "@/components/ui/feedback";
import { PrivacySettingsButton } from "./PrivacyControls";
export default function AcceptTerms() {
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  return (
    <form
      className="mt-6 space-y-5"
      onSubmit={async (event) => {
        event.preventDefault();
        if (lock.current) return;
        lock.current = true;
        setBusy(true);
        setError("");
        try {
          const result = await acceptLegalTerms({
            version: LEGAL_VERSION,
            terms,
            privacy
          });
          if (!result.ok) {
            setError(result.error ?? "Please try again.");
            return;
          }
          window.location.replace("/");
        } catch {
          setError("Unable to connect. Please try again.");
        } finally {
          lock.current = false;
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy} className="space-y-5">
        <label className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4 text-sm leading-relaxed">
          <input
            type="checkbox"
            required
            checked={terms}
            onChange={(event) => setTerms(event.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-primary"
          />
          <span>
            I am at least 18, am authorised to act for my business, and agree to
            the{" "}
            <Link
              href="/terms"
              target="_blank"
              rel="noreferrer"
              className="text-primary underline"
            >
              Terms & conditions (opens in a new tab)
            </Link>
            .
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4 text-sm leading-relaxed">
          <input
            type="checkbox"
            required
            checked={privacy}
            onChange={(event) => setPrivacy(event.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-primary"
          />
          <span>
            I have read the{" "}
            <Link
              href="/privacy"
              target="_blank"
              rel="noreferrer"
              className="text-primary underline"
            >
              Privacy notice (opens in a new tab)
            </Link>{" "}
            and understand how my information is used.
          </span>
        </label>
        <p className="text-sm text-ink-secondary">
          This acknowledgement does not grant permission for optional analytics.
          You can use Kanti with essential storage only.{" "}
          <PrivacySettingsButton />
        </p>
        {error && <Message error>{error}</Message>}
        <button
          className={`${buttonClass} w-full`}
          disabled={busy || !terms || !privacy}
        >
          {busy ? "Saving…" : "Accept & continue"}
        </button>
      </fieldset>
      <button
        type="button"
        disabled={busy}
        className="w-full min-h-11 text-sm text-primary underline"
        onClick={async () => {
          if (lock.current) return;
          lock.current = true;
          setBusy(true);
          setError("");
          try {
            const result = await signOut();
            if (!result.ok) setError(result.error ?? "Unable to sign out.");
          } catch {
            setError("Unable to connect. Please try again.");
          } finally {
            lock.current = false;
            setBusy(false);
          }
        }}
      >
        Not now — sign out
      </button>
      <p className="text-xs text-ink-secondary">
        We record this version and the time you accept it with your account.
      </p>
    </form>
  );
}
