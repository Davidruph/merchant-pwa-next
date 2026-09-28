'use client';

import { useState } from 'react';
import Link from 'next/link';

const steps = [
  { title: 'Sign up', hint: 'Verify your email, then accept the terms.', heading: 'Your email. Your shop.', fields: [['Email address', 'ada@example.com'], ['Email code', '• • • • • •']], action: 'Email verified' },
  { title: 'Set up your business', hint: 'Add your business name, phone and what you sell.', heading: 'Make it yours.', fields: [['Business name', 'Ada’s Wardrobe'], ['What do you sell?', 'Clothing & accessories']], action: 'Business created' },
  { title: 'Add an order', hint: 'Add a customer, items and delivery details.', heading: 'Your first order.', fields: [['Customer', 'Ada Okafor'], ['2 linen shirts + delivery', '₦30,000']], action: 'Order saved' },
  { title: 'Share & track', hint: 'Send the order link. Track payment and delivery.', heading: 'Ready for your customer.', fields: [['Order #1024', '2 linen shirts · ₦30,000'], ['Payment', 'Awaiting payment']], action: 'Order link ready to share' },
];

export default function SetupWalkthrough() {
  const [selected, setSelected] = useState(0);
  const step = steps[selected];

  return <section id="how-it-works" className="workflow-section" aria-labelledby="setup-title">
    <div className="landing-wrap setup-grid">
      <div>
        <p className="landing-eyebrow">TRY THE SETUP</p>
        <h2 id="setup-title">From sign-up<br/>to your first order.</h2>
        <p className="workflow-intro">Tap a step to see how it works.</p>
        <ol className="setup-steps" aria-label="Getting started steps">
          {steps.map((item, index) => <li key={item.title}>
            <button type="button" aria-pressed={selected === index} aria-controls="setup-preview" onClick={() => setSelected(index)}>
              <span className="setup-number" aria-hidden="true">0{index + 1}</span>
              <span>{item.title}</span><span className="setup-arrow" aria-hidden="true">↗</span>
            </button>
          </li>)}
        </ol>
      </div>
      <div className="setup-demo">
        <div className="setup-demo-top"><span className="brand"><span className="brand-symbol small-symbol">k</span>Kanti.</span><span>INTERACTIVE DEMO</span></div>
        <div className="setup-progress" aria-hidden="true">{steps.map((item, index) => <span key={item.title} className={index <= selected ? 'is-complete' : ''}/>)}</div>
        <div id="setup-preview" aria-live="polite" aria-atomic="true">
          <div key={selected} className="setup-scene">
            <p className="setup-caption">STEP {selected + 1} OF {steps.length}</p>
            <h3>{step.heading}</h3>
            <p className="setup-hint">{step.hint}</p>
            <dl className="setup-fields">{step.fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            <div className="setup-success"><span aria-hidden="true">✓</span>{step.action}</div>
          </div>
        </div>
        <div className="setup-controls">
          <button type="button" className="landing-text-link" onClick={() => setSelected(selected === 0 ? steps.length - 1 : selected - 1)}>{selected === 0 ? 'Last step' : 'Back'}</button>
          <button type="button" className="landing-button small" onClick={() => setSelected((selected + 1) % steps.length)}>{selected === steps.length - 1 ? 'Replay demo' : 'Next step'} <span aria-hidden="true">↗</span></button>
        </div>
        <Link href="/login" className="setup-start">Ready? Set up my business <span aria-hidden="true">↗</span></Link>
      </div>
    </div>
  </section>;
}
