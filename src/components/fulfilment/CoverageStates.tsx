'use client';

import {useId, useState} from 'react';
import {STATES} from '@/lib/fulfilment/import-records';

export default function CoverageStates({initialStates, disabled}: {initialStates: string[]; disabled: boolean}) {
  const [selected, setSelected] = useState(initialStates);
  const [search, setSearch] = useState('');
  const searchId = useId();
  const visibleStates = STATES.filter(state => state.toLowerCase().includes(search.trim().toLowerCase()));

  function toggle(state: string) {
    setSelected(current => current.includes(state) ? current.filter(value => value !== state) : [...current, state]);
  }

  return <fieldset disabled={disabled} className="mt-4 min-w-0 space-y-3 disabled:opacity-60">
    <legend className="font-medium">Coverage states</legend>
    <p className="text-sm text-ink-secondary">Choose where this rider delivers, then save coverage.</p>
    {selected.map(state => <input key={state} type="hidden" name="states" value={state}/>)}
    <div className="flex flex-wrap gap-2" aria-label="Selected coverage states">
      {selected.length ? [...selected].sort().map(state => <button key={state} type="button" onClick={() => toggle(state)} aria-label={`Remove ${state} from coverage`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary-soft px-3 py-2 text-sm font-medium text-primary disabled:cursor-not-allowed">
        {state}<span aria-hidden="true">×</span>
      </button>) : <p className="text-sm text-ink-secondary">No states selected.</p>}
    </div>
    <details className="rounded-xl border border-border bg-surface">
      <summary className="min-h-11 cursor-pointer rounded-xl px-3 py-3 text-sm font-medium">Edit coverage · {selected.length} selected</summary>
      <div className="space-y-3 border-t border-border p-3">
        <label htmlFor={searchId} className="block text-sm font-medium">Search states</label>
        <input id={searchId} type="search" value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => {if(event.key === 'Enter')event.preventDefault();}} placeholder="e.g. Lagos or Rivers" className="min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-ink"/>
        <div className="flex flex-wrap gap-3 text-sm">
          <button type="button" onClick={() => setSelected([...STATES])} disabled={disabled || selected.length === STATES.length} className="min-h-11 text-primary underline disabled:opacity-50">Select all states</button>
          <button type="button" onClick={() => setSelected([])} disabled={disabled || !selected.length} className="min-h-11 text-ink-secondary underline disabled:opacity-50">Clear selection</button>
        </div>
        <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto overscroll-contain p-1 sm:grid-cols-2">
          {visibleStates.map(state => <label key={state} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm ${selected.includes(state) ? 'border-primary bg-primary-soft text-primary' : 'border-border text-ink'}`}>
            <input type="checkbox" checked={selected.includes(state)} onChange={() => toggle(state)} className="h-4 w-4 shrink-0 accent-primary"/>{state}
          </label>)}
        </div>
        {!visibleStates.length && <p role="status" className="text-sm text-ink-secondary">No states match “{search}”. Try another name.</p>}
      </div>
    </details>
  </fieldset>;
}
