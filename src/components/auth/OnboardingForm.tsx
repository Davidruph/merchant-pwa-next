"use client";
import { useState, useRef, useEffect } from "react";
import {
  saveDraft,
  completeOnboarding,
  acceptInvitation,
  signOut
} from "@/lib/actions";
import { Field, Message, buttonClass } from "@/components/ui/feedback";
import { businessSchema } from "@/lib/domain/schemas";
type Draft = {
  name?: string;
  phone?: string;
  sells?: string;
  account_number?: string;
};
export default function OnboardingForm({
  draft,
  invitations
}: {
  draft: Draft;
  invitations: { id: string; business_name: string; role: string }[];
}) {
  const [form, setForm] = useState({
    name: draft.name ?? "",
    phone: draft.phone ?? "+234",
    sells: draft.sells ?? "",
    account_number: draft.account_number ?? ""
  });
  const [creatingOwnBusiness, setCreatingOwnBusiness] = useState(
    invitations.length === 0
  );
  const [draftStatus, setDraftStatus] = useState("");
  const [step, setStep] = useState(draft.name ? 1 : 0);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!creatingOwnBusiness || busy) return;
    let active = true;
    const timer = setTimeout(() => {
      void saveDraft(form)
        .then((result) => {
          if (active)
            setDraftStatus(
              result.ok
                ? "Progress saved"
                : "Couldn’t save progress. Check your connection."
            );
        })
        .catch(() => {
          if (active)
            setDraftStatus("Couldn’t save progress. Check your connection.");
        });
    }, 700);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [form, creatingOwnBusiness, busy]);
  async function submit(invitation?: string) {
    if (lock.current) return;
    setError("");
    setFields({});
    lock.current = true;
    setBusy(true);
    let leaving = false;
    try {
      if (invitation) {
        const result = await acceptInvitation(invitation);
        if (!result.ok) {
          setError(result.error!);
          return;
        }
        leaving = true;
        window.location.replace("/merchant");
        return;
      }
      if (step === 0) {
        const validation = businessSchema.pick({ name: true }).safeParse(form);
        if (!validation.success) {
          setFields({ name: validation.error.issues[0].message });
          return;
        }
        const result = await saveDraft(form);
        if (!result.ok) {
          setError(result.error!);
          return;
        }
        setStep(1);
        return;
      }
      const result = await completeOnboarding(form);
      if (!result.ok) {
        setError(result.error!);
        setFields(result.fields ?? {});
        return;
      }
      leaving = true;
      window.location.replace("/merchant");
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      if (!leaving) {
        setBusy(false);
        lock.current = false;
      }
    }
  }
  return (
    <main className="max-w-[560px] mx-auto min-h-screen sm:min-h-0 sm:my-12 sm:rounded-3xl sm:border sm:border-border sm:bg-surface px-6 sm:px-10 pt-12 pb-10 space-y-6">
      <div>
        {creatingOwnBusiness && (
          <p className="text-primary text-sm mb-2">Step {step + 1} of 2</p>
        )}
        <h1 className="text-2xl font-bold">
          {!creatingOwnBusiness
            ? "Join your team"
            : step === 0
              ? "What’s your business called?"
              : "Tell us a little more"}
        </h1>
        <p className="text-ink-secondary text-sm mt-2">
          {creatingOwnBusiness
            ? "Just the basics — you can edit these later."
            : "Your invitation is ready. You don’t need to create a new business."}
        </p>
      </div>
      {!creatingOwnBusiness && (
        <>
          {invitations.map((i) => (
            <div
              key={i.id}
              className="bg-primary-soft p-4 rounded-2xl space-y-3"
            >
              <h2 className="font-semibold">{i.business_name}</h2>
              <p className="text-sm">
                You’ve been invited as {i.role}. You’ll see this business’s
                dashboard, orders, customers, and expenses after joining.
              </p>
              <button
                disabled={busy}
                className={`${buttonClass} w-full`}
                onClick={() => void submit(i.id)}
              >
                {busy ? "Joining…" : "Accept invitation & join"}
              </button>
            </div>
          ))}
          {error && <Message error>{error}</Message>}
          <button
            className="text-primary text-sm"
            disabled={busy}
            onClick={() => setCreatingOwnBusiness(true)}
          >
            I want to create my own business instead
          </button>
        </>
      )}
      {creatingOwnBusiness && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            className="space-y-5"
          >
            <fieldset disabled={busy} className="space-y-5">
              <Field
                name="name"
                label="Business name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                error={fields.name}
                required
                maxLength={120}
              />
              {step === 1 && (
                <>
                  <Field
                    name="phone"
                    label="Business WhatsApp number"
                    type="tel"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    error={fields.phone}
                    required
                  />
                  <Field
                    name="sells"
                    label="What do you sell?"
                    placeholder="e.g. Cakes and pastries"
                    value={form.sells}
                    onChange={(e) =>
                      setForm({ ...form, sells: e.target.value })
                    }
                    error={fields.sells}
                    required
                    maxLength={240}
                  />
                  <p className="text-sm text-ink-secondary">
                    Describe it your way: clothing, hair products, handmade
                    bags…
                  </p>
                  <Field
                    name="account_number"
                    label="Business account number (optional)"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={10}
                    placeholder="10-digit account number"
                    value={form.account_number}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        account_number: e.target.value.replace(/\D/g, "")
                      })
                    }
                    error={fields.account_number}
                  />
                  <p className="text-xs text-ink-secondary">
                    You can add this later. Only owners and admins can view or
                    change it.
                  </p>
                </>
              )}
              {draftStatus && (
                <p role="status" className="text-xs text-ink-secondary">
                  {draftStatus}
                </p>
              )}
              {error && <Message error>{error}</Message>}
              <button disabled={busy} className={`${buttonClass} w-full`}>
                {busy
                  ? "Saving…"
                  : step === 0
                    ? "Continue"
                    : "Create my business"}
              </button>
            </fieldset>
          </form>
          {step === 1 && (
            <button
              className="text-primary text-sm"
              disabled={busy}
              onClick={() => setStep(0)}
            >
              Back
            </button>
          )}
          {invitations.length > 0 && (
            <button
              className="block text-primary text-sm"
              disabled={busy}
              onClick={() => setCreatingOwnBusiness(false)}
            >
              Back to my invitations
            </button>
          )}
        </>
      )}
      <button
        disabled={busy}
        className="text-sm text-ink-secondary"
        onClick={async () => {
          if (lock.current) return;
          lock.current = true;
          setBusy(true);
          try {
            const result = await signOut();
            if (result) setError(result.error ?? "Couldn’t sign out.");
          } catch {
            setError("Couldn’t sign out. Please try again.");
          } finally {
            lock.current = false;
            setBusy(false);
          }
        }}
      >
        &nbsp;Sign out
      </button>
    </main>
  );
}
