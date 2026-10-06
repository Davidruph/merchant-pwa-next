'use client';

import { useState } from 'react';

const paymentMethods = [
  { name: 'Bank transfer', title: 'Paid into your account.', description: 'Add your receiving account to the order link. After checking your bank, you or an admin record the payment in Kanti.', label: 'Confirmation', value: 'You confirm funds received', fee: 'No Kanti transaction fee. Bank charges may apply.' },
  { name: 'Cash', title: 'Cash counts too.', description: 'Collect the cash, then record it against the order. Your receipt and sales records update together.', label: 'Confirmation', value: 'You or an admin record the cash', fee: 'No Kanti transaction fee.' },
  { name: 'Online checkout', title: 'A link they can pay through.', description: 'Set up your settlement account, then share an online checkout link. Successful payments are confirmed automatically.', label: 'Confirmation', value: 'Confirmed through our payment provider', fee: 'Payment provider processing fees + ₦50 Kanti fee apply.' },
];

export default function ProductTour() {
  const [method, setMethod] = useState(0);
  const [showReceipt, setShowReceipt] = useState(false);
  const payment = paymentMethods[method];

  return <>
    <section id="payments" className="landing-wrap landing-section product-section" aria-labelledby="payments-title">
      <div className="product-row">
        <div className="product-copy">
          <p className="landing-eyebrow">PAYMENT CHOICES</p>
          <h2 id="payments-title">From “I’ve paid”<br/>to a clear payment record.</h2>
          <p>Keep the payment attached to the order. Choose how your customer pays.</p>
          <div className="product-switch" role="group" aria-label="Explore payment methods">
            {paymentMethods.map((item, index) => <button key={item.name} type="button" aria-pressed={method === index} aria-controls="payment-example" onClick={() => setMethod(index)}>{item.name}</button>)}
          </div>
          <div className="product-explanation" aria-live="polite" aria-atomic="true">
            <h3>{payment.title}</h3><p>{payment.description}</p>
          </div>
        </div>
        <div className="product-stage payment-stage">
          <div id="payment-example" className="product-window" aria-live="polite" aria-atomic="true">
            <div className="product-window-top"><span>ORDER #1024</span><span>SAMPLE</span></div>
            <div key={method} className="setup-scene">
              <p className="product-customer">Ada Okafor · 2 linen shirts</p>
              <p className="product-amount">₦30,000</p>
              <p className="product-small">Including ₦2,000 delivery</p>
              <dl className="product-facts"><div><dt>Payment method</dt><dd>{payment.name}</dd></div><div><dt>{payment.label}</dt><dd>{payment.value}</dd></div></dl>
              <div className="product-notice">{payment.fee}</div>
            </div>
          </div>
          <p className="product-stage-caption">One order. A payment record you can find.</p>
        </div>
      </div>
    </section>
    <section id="fulfilment" className="fulfilment-section" aria-labelledby="fulfilment-title">
      <div className="landing-wrap product-row product-row-reverse">
        <div className="product-copy">
          <p className="landing-eyebrow">RIDER COLLECTIONS</p>
          <h2 id="fulfilment-title">Delivered is one update.<br/>Money received is another.</h2>
          <p>Tunde delivered Ada’s shirts and reported ₦30,000 in cash. Review that collection, then track how much he has handed back to the business.</p>
          <ul className="product-benefits"><li>See each rider’s accepted collections and outstanding balance.</li><li>Record cash or bank-transfer remittances and verify receipt.</li><li>Send the customer a receipt showing their recorded payments.</li></ul>
          <p className="product-small">Online payments and transfers directly to your business are recorded separately from cash held by riders.</p>
        </div>
        <div className="product-stage receipt-stage">
          <div className="product-switch" role="group" aria-label="Explore order records">
            <button type="button" aria-pressed={!showReceipt} aria-controls="fulfilment-example" onClick={() => setShowReceipt(false)}>Collection & remittance</button>
            <button type="button" aria-pressed={showReceipt} aria-controls="fulfilment-example" onClick={() => setShowReceipt(true)}>View receipt</button>
          </div>
          <div id="fulfilment-example" className="product-window" aria-live="polite" aria-atomic="true">
            {showReceipt ? <div className="setup-scene" key="receipt">
              <div className="product-window-top"><span>ADA’S WARDROBE</span><span>SAMPLE RECEIPT</span></div>
              <h3 className="receipt-example-title">Thank you, Ada.</h3>
              <p className="product-small">Order #1024 · Payment received</p>
              <dl className="product-facts"><div><dt>2 linen shirts</dt><dd>₦28,000</dd></div><div><dt>Delivery</dt><dd>₦2,000</dd></div><div className="product-total"><dt>Total paid</dt><dd>₦30,000</dd></div></dl>
              <p className="product-notice">Ready to download and send to your customer.</p>
            </div> : <div className="setup-scene" key="progress">
              <div className="product-window-top"><span>ORDER #1024</span><span>SAMPLE</span></div>
              <h3 className="receipt-example-title">Follow the ₦30,000.</h3>
              <ol className="fulfilment-list">{[['Cash reported', 'Tunde reports ₦30,000'], ['Collection accepted', 'Ada’s payment is recorded'], ['Remittance verified', 'Business confirms ₦30,000 received'], ['Rider balance cleared', '₦0 left to remit in this example']].map(([title, detail]) => <li key={title}><span aria-hidden="true">✓</span><div><strong>{title}</strong><p>{detail}</p></div></li>)}</ol>
            </div>}
          </div>
        </div>
      </div>
    </section>
    <section id="business-tools" className="landing-wrap landing-section" aria-labelledby="business-tools-title">
      <div className="section-heading"><div><p className="landing-eyebrow">YOUR BUSINESS RECORDS</p><h2 id="business-tools-title">More than the next order.</h2></div><p>Keep your customers, team and business records connected as orders come in.</p></div>
      <div className="business-tools-grid">
        <article className="business-tool">
          <div className="business-mini customer-mini"><span className="product-window-top">SAMPLE CUSTOMER</span><div className="customer-example"><span aria-hidden="true">AO</span><div><strong>Ada Okafor</strong><p>3 orders · Returning customer</p></div></div><div className="mini-order"><span>2 linen shirts</span><strong>₦30,000</strong></div><p className="customer-balance-note">₦20,000 still owed · View customer balance ↗</p></div>
          <h3>Remember your customers.</h3><p>Save contact details, past orders and outstanding balances. Start their next order from their profile.</p>
        </article>
        <article className="business-tool">
          <div className="business-mini"><span className="product-window-top">SAMPLE TEAM ACTIVITY</span><ul className="mini-activity"><li><span aria-hidden="true">✓</span><div><strong>Tola recorded a payment</strong><p>Order #1024 · Admin</p></div></li><li><span aria-hidden="true">↗</span><div><strong>Emeka updated delivery</strong><p>Order #1024 · Staff</p></div></li></ul></div>
          <h3>Keep your team in sync.</h3><p>Invite staff, assign roles and see who changed an order in the activity history.</p>
        </article>
        <article className="business-tool">
          <div className="business-mini"><span className="product-window-top">SAMPLE WEEK</span><dl className="mini-totals"><div><dt>Collected</dt><dd>₦180,000</dd></div><div><dt>Expenses</dt><dd>₦45,000</dd></div></dl><div className="mini-bars" aria-hidden="true">{[30,55,40,75,60,90,70].map((height,index)=><span key={index} style={{height:`${height}%`}}/>)}</div></div>
          <h3>See sales and spending.</h3><p>Record expenses and review sales trends, popular products and payments received, including orders paid in parts.</p>
        </article>
      </div>
    </section>
  </>;
}
