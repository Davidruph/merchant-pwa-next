'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/ui/icons';

const steps = [
  { title: 'Add or import orders', hint: 'Ada orders two linen shirts. Add her order, or upload it with the rest of your Excel or CSV file. Check the rows and approve the import.', heading: 'A sale becomes an order.', fields: [['Customer', 'Ada Okafor'], ['2 shirts + delivery', '₦30,000']], action: 'Reviewed and saved in Kanti' },
  { title: 'Choose how payment works', hint: 'Ada will pay cash on delivery. Operations approves delivery before payment. For prepaid orders, verify the payment first.', heading: 'Payment terms are clear.', fields: [['Payment type', 'Cash on delivery'], ['Dispatch approval', 'Approved by operations']], action: 'Ready to assign' },
  { title: 'Assign your rider', hint: 'Choose a rider covering the delivery area. Tunde sees Ada’s contact, address and items in his own delivery list.', heading: 'Tunde knows what to deliver.', fields: [['Rider', 'Tunde'], ['Destination', 'Lekki, Lagos']], action: 'Assigned to Tunde' },
  { title: 'Record the delivery', hint: 'Tunde starts delivery, hands the shirts to Ada and reports the actual cash he received. Failed or rescheduled deliveries can be reported too.', heading: 'Delivered. Cash reported.', fields: [['Delivery', 'Delivered to Ada'], ['Cash reported', '₦30,000 awaiting review']], action: 'Operations reviews the cash report' },
  { title: 'Confirm the money', hint: 'Operations accepts Tunde’s collection report. When he hands over the money or transfers it to the business, operations records and verifies that remittance.', heading: 'The business has the money.', fields: [['Accepted collection', '₦30,000'], ['Verified remittance', '₦30,000']], action: 'Tunde owes ₦0 on this example' },
  { title: 'Send the receipt', hint: 'Ada’s accepted payment is on her order. Download her itemised receipt or save it as a PDF and send it to her.', heading: 'One order, a complete record.', fields: [['Customer balance', '₦0'], ['Receipt', 'Items and payment received']], action: 'Ready to send to Ada' },
];

export default function SetupWalkthrough() {
  const [selected, setSelected] = useState(0);
  const step = steps[selected];

  return <section id="how-it-works" className="workflow-section band" aria-labelledby="setup-title">
    <div className="landing-wrap setup-grid">
      <div data-reveal>
        <p className="landing-eyebrow"><span className="status-dot"/> One order, start to finish</p>
        <h2 id="setup-title" className="mt-4">Two shirts for Ada.<br/>Follow the order and the money.</h2>
        <p className="landing-lede workflow-intro">Six steps from a new order to a receipt in Ada’s hands. Tap any step to see what Kanti records.</p>
        <ol className="setup-steps" aria-label="Order workflow steps">
          {steps.map((item, index) => <li key={item.title}>
            <button type="button" aria-pressed={selected === index} aria-controls="setup-preview" onClick={() => setSelected(index)}>
              <span className="setup-number" aria-hidden="true">0{index + 1}</span>
              <span>{item.title}</span><span className="setup-arrow" aria-hidden="true"><Icon.Arrow/></span>
            </button>
          </li>)}
        </ol>
        <Link href="/login" className="setup-start">Set up my business <Icon.Arrow/></Link>
      </div>
      <div className="setup-demo frame" data-reveal>
        <div className="setup-demo-top"><span className="brand text-xl"><span className="brand-symbol small-symbol">k</span>Kanti.</span><span className="sample-tag">Sample order #1024</span></div>
        <div className="setup-progress" aria-hidden="true">{steps.map((item, index) => <span key={item.title} className={index <= selected ? 'is-complete' : ''}/>)}</div>
        <div id="setup-preview" aria-live="polite" aria-atomic="true">
          <div key={selected} className="setup-scene">
            <p className="setup-caption">STEP {selected + 1} OF {steps.length}</p>
            <h3>{step.heading}</h3>
            <p className="setup-hint">{step.hint}</p>
            <dl className="setup-fields">{step.fields.map(([label, value]) => <div className="tile" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            <div className="setup-success"><Icon.Tick/>{step.action}</div>
          </div>
        </div>
        <p className="setup-note">Sample only. No orders or payments are created.</p>
        <div className="setup-controls">
          <button type="button" className="landing-text-link" onClick={() => setSelected(selected === 0 ? steps.length - 1 : selected - 1)}>{selected === 0 ? 'Last step' : 'Back'}</button>
          <button type="button" className="landing-button small" onClick={() => setSelected((selected + 1) % steps.length)}>{selected === steps.length - 1 ? 'Replay demo' : 'Next step'} <Icon.Arrow/></button>
        </div>
      </div>
    </div>
  </section>;
}
