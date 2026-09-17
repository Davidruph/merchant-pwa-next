'use client';
import { useState, useRef, useEffect } from 'react';
import { saveDraft, completeOnboarding, acceptInvitation, signOut } from '@/lib/actions';
import { Field, Message, buttonClass } from '@/components/ui/feedback';
import { businessSchema } from '@/lib/domain/schemas';
export default function OnboardingForm({ draft, invitations }: { draft: { name?: string; phone?: string; sells?: string }; invitations: { id: string; business_name: string; role: string }[] }) {
  const [form, setForm] = useState({ name: draft.name ?? '', phone: draft.phone ?? '+234', sells: draft.sells ?? '' });
  const [draftStatus,setDraftStatus]=useState('');
  useEffect(()=>{let active=true;const timer=setTimeout(()=>{void saveDraft(form).then(result=>{if(active)setDraftStatus(result.ok?'Progress saved':'Couldn’t save progress. Check your connection.');}).catch(()=>{if(active)setDraftStatus('Couldn’t save progress. Check your connection.');});},700);return()=>{active=false;clearTimeout(timer);};},[form]);
  const [step, setStep] = useState(draft.name ? 1 : 0);
  const [busy, setBusy] = useState(false); const lock = useRef(false);
  const [error, setError] = useState(''); const [fields, setFields] = useState<Record<string,string>>({});
  async function submit(invitation?: string) {
    if (lock.current) return;
    setError(''); setFields({}); lock.current = true; setBusy(true);
    try {
      if (invitation) {
        const result = await acceptInvitation(invitation);
        if (!result.ok) { setError(result.error!); return; }
        window.location.replace('/merchant'); return;
      }
      if (step === 0) {
        const validation = businessSchema.pick({ name: true }).safeParse(form);
        if (!validation.success) { setFields({ name: validation.error.issues[0].message }); return; }
        const result = await saveDraft(form);
        if (!result.ok) { setError(result.error!); return; }
        setStep(1); return;
      }
      const result = await completeOnboarding(form);
      if (!result.ok) { setError(result.error!); setFields(result.fields ?? {}); return; }
      window.location.replace('/merchant');
    } catch { setError('Unable to connect. Please try again.'); }
    finally { setBusy(false); lock.current = false; }
  }
  return <main className="max-w-[430px] mx-auto min-h-screen px-6 pt-12 pb-10 space-y-6"><div><p className="text-primary text-sm mb-2">Step {step + 1} of 2</p><h1 className="text-2xl font-bold">{step === 0 ? 'What’s your business called?' : 'Tell us a little more'}</h1><p className="text-ink-secondary text-sm mt-2">Just the basics — you can edit these later.</p></div>
    {invitations.map(i => <div key={i.id} className="bg-primary-soft p-4 rounded-2xl space-y-3"><p>You’re invited to {i.business_name} as {i.role}.</p><button disabled={busy} className={buttonClass} onClick={() => void submit(i.id)}>Join business</button></div>)}
    <form onSubmit={e => { e.preventDefault(); void submit(); }} className="space-y-5"><Field name="name" label="Business name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} error={fields.name} required maxLength={120}/>
    {step === 1 && <><Field name="phone" label="Business WhatsApp number" type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} error={fields.phone} required/><Field name="sells" label="What do you sell?" placeholder="e.g. Cakes and pastries" value={form.sells} onChange={e => setForm({ ...form, sells: e.target.value })} error={fields.sells} required maxLength={240}/><p className="text-sm text-ink-secondary">Describe it your way: clothing, hair products, handmade bags…</p></>}
    {draftStatus && <p role="status" className="text-xs text-ink-secondary">{draftStatus}</p>}{error && <Message error>{error}</Message>}<button disabled={busy} className={`${buttonClass} w-full`}>{busy ? 'Saving…' : step === 0 ? 'Continue' : 'Create my business'}</button></form>
    {step === 1 && <button className="text-primary text-sm" disabled={busy} onClick={async () => { if (lock.current) return; lock.current=true; setBusy(true); try { const result=await saveDraft(form); if(result.ok) setStep(0); else setError(result.error!); } catch { setError('Couldn’t save your progress.'); } finally {lock.current=false;setBusy(false);} }}>Save progress & go back</button>}
    <form action={async () => { await signOut(); }}><button className="text-sm text-ink-secondary">Sign out</button></form>
  </main>;
}
