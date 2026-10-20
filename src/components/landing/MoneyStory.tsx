'use client';

import { useState } from 'react';
import { Icon } from '@/components/ui/icons';

const scenarios = [
  { label: 'A new order', customer: 'Ada Okafor', initials: 'AO', title: '2 linen shirts + delivery', total: 30000, payments: [10000, 20000], heading: 'A deposit today. The balance later.', description: 'Record each cash or transfer payment against the same order. Kanti keeps the amount received and the balance together.', note: 'Need to prepare or deliver before full payment? An owner or admin can approve fulfilment on credit.' },
  { label: 'An existing debt', customer: 'Tunde Bello', initials: 'TB', title: 'Balance from an earlier sale', total: 18000, payments: [6000, 12000], heading: 'Bring the old notebook with you.', description: 'Add only what a customer still owes from before Kanti. Record repayments as they arrive, without creating a new sale.', note: 'Existing debts stay separate from new sales. Earlier payments are not added again.' },
];
const money = (amount: number) => `₦${amount.toLocaleString('en-NG')}`;

export default function MoneyStory() {
  const [scenario, setScenario] = useState(0);
  const [step, setStep] = useState(0);
  const [notice, setNotice] = useState(false);
  const example = scenarios[scenario];
  const received = example.payments.slice(0, step).reduce((sum, amount) => sum + amount, 0);
  const remaining = example.total - received;
  const percent = received / example.total * 100;
  const choose = (index: number) => { setScenario(index); setStep(0); setNotice(false); };

  return <section id="money-owed" className="chapter landing-section money-story" aria-labelledby="money-title">
    <div className="landing-wrap">
    <div className="section-heading" data-reveal><div><p className="landing-eyebrow"><span className="chapter-num">04</span> Money owed</p><h2 id="money-title">Part payment.<br/>Full picture.</h2></div><p>Not every customer pays at once. Know what came in, what is left, and who owes you.</p></div>
    <div className="money-story-grid">
      <div className="money-story-copy" data-reveal>
        <div className="product-switch" role="group" aria-label="Choose a payment example">
          {scenarios.map((item, index) => <button type="button" key={item.label} aria-pressed={scenario === index} aria-controls="balance-demo" onClick={() => choose(index)}>{item.label}</button>)}
        </div>
        <div className="money-explanation" key={scenario}>
          <h3>{example.heading}</h3><p>{example.description}</p>
        </div>
        <ol className="money-steps">
          <li><span aria-hidden="true">01</span><div><strong>Start with the amount owed.</strong><p>A new order or a debt from an earlier sale.</p></div></li>
          <li><span aria-hidden="true">02</span><div><strong>Record what actually arrived.</strong><p>Confirm the cash or bank transfer before recording it.</p></div></li>
          <li><span aria-hidden="true">03</span><div><strong>See what is still outstanding.</strong><p>Find balances by customer and filter overdue amounts.</p></div></li>
        </ol>
        <p className="money-rule">{example.note}</p>
      </div>
      <div className="balance-stage" data-reveal>
        <div className="balance-demo frame" id="balance-demo">
          <div className="balance-toolbar frame-top"><span><Icon.Wallet/> MONEY OWED</span><span className="sample-tag">Interactive sample</span></div>
          <div className="balance-customer"><span className="avatar" aria-hidden="true">{example.initials}</span><div><h3>{example.customer}</h3><p>{example.title}</p></div><span className={`balance-badge ${step === 2 ? 'is-paid' : ''}`}>{step === 2 ? 'Paid up' : step === 1 ? 'Part paid' : 'Unpaid'}</span></div>
          <div className="balance-visual">
            <div className="balance-ring" aria-hidden="true">
              <svg viewBox="0 0 120 120" fill="none"><circle className="ring-track" cx="60" cy="60" r="52" strokeWidth="9"/><circle className="ring-value" cx="60" cy="60" r="52" strokeWidth="9" strokeLinecap="round" strokeDasharray="326.73" strokeDashoffset={326.73 * (1 - percent / 100)}/></svg>
              <span><strong>{Math.round(percent)}%</strong><small>received</small></span>
            </div>
            <div className="balance-number" aria-live="polite" aria-atomic="true"><p>{step === 2 ? 'All settled' : 'Still owed'}</p><strong key={`${scenario}-${step}`}>{money(remaining)}</strong><span>of {money(example.total)} {scenario === 0 ? 'order total' : 'opening balance'}</span></div>
          </div>
          <dl className="balance-totals"><div className="tile"><dt><span className="legend-dot received"/>Received</dt><dd>{money(received)}</dd></div><div className="tile"><dt><span className="legend-dot"/>Outstanding</dt><dd>{money(remaining)}</dd></div></dl>
          <div className="balance-history"><div className="balance-history-title"><span>Payment history</span><span>{step} {step === 1 ? 'payment' : 'payments'}</span></div>
            {step === 0 ? <p className="balance-empty">Try recording a sample payment below.</p> : <ul>{example.payments.slice(0, step).map((amount, index) => <li key={`${scenario}-${index}`}><span className="history-check" aria-hidden="true"><Icon.Tick/></span><span>{index === 0 ? 'Bank transfer' : 'Cash'}<small>{index === 0 ? 'First payment' : 'Balance payment'} · Confirmed</small></span><strong>{money(amount)}</strong></li>)}</ul>}
          </div>
          <div className="balance-demo-actions"><button type="button" className="landing-button" onClick={() => { if (step === 2) { setStep(0); setNotice(false); } else { setStep(step + 1); setNotice(true); } }}>{step === 2 ? 'Replay example' : `Record ${money(example.payments[step])} ${step === 0 && scenario === 0 ? 'deposit' : 'payment'}`}</button></div>
          <p className="balance-disclaimer">Demo only. No money is collected or saved.</p>
          <div className="sample-toast-space" aria-live="polite" aria-atomic="true">{notice && <div className="sample-toast" key={`${scenario}-${step}`}><span className="sample-toast-check" aria-hidden="true"><Icon.Tick/></span><div><strong>{money(example.payments[step - 1])} recorded</strong><p>{remaining ? `${money(remaining)} still owed by ${example.customer.split(' ')[0]}.` : 'Balance cleared. Your receipt is up to date.'}</p></div><button type="button" aria-label="Close sample notification" onClick={() => setNotice(false)}><Icon.X/></button></div>}</div>
        </div>
        <p className="balance-stage-caption">Tap the button. Watch the balance change.</p>
      </div>
    </div>
    <div className="money-capabilities">
      <article className="money-capability" data-reveal><div className="capability-symbol" aria-hidden="true"><Icon.Clock/></div><h3>Credit, with a clear due date.</h3><p>Owners and admins can approve an order for fulfilment on credit. Add a due date and find overdue balances in one place.</p><span className="capability-detail">Approved for credit · Due date saved</span></article>
      <article className="money-capability" data-reveal><div className="capability-symbol" aria-hidden="true"><Icon.Link/></div><h3>A link your customer can check.</h3><p>Share an order link that shows the items, status and what is left to pay. Their phone number and address stay private.</p><span className="capability-detail">Items · Status · Balance</span></article>
      <article className="money-capability" data-reveal><div className="capability-symbol" aria-hidden="true"><Icon.Receipt/></div><h3>A receipt for the whole story.</h3><p>See payments received and the balance left. Download an image or print to PDF, ready to send to your customer.</p><span className="capability-detail">Received · Outstanding · Payment history</span></article>
    </div>
    </div>
  </section>;
}
