import LandingMotion from './LandingMotion';
import OrderJourney from './OrderJourney';
import SetupWalkthrough from './SetupWalkthrough';
import { PaymentChoices, RiderCollections, BusinessRecords } from './ProductTour';
import MoneyStory from './MoneyStory';
import { ThemePicker } from "@/components/theme/Theme";
import Link from 'next/link';
import { PrivacySettingsButton } from '@/components/legal/PrivacyControls';
import { InstallCard } from '@/components/pwa/Install';
import { Icon } from '@/components/ui/icons';

// The landing page reads as one story: the problem, one order end to end,
// then a chapter for each stage of that order and the business around it.
const problems = [
  { icon: Icon.Chat, title: 'Orders scattered across chats.', text: 'WhatsApp, Instagram, calls and a spreadsheet. Finding one customer’s order means scrolling.', fix: 'One order list, added by hand or imported from Excel.', href: '#orders' },
  { icon: Icon.Book, title: 'Debts in a notebook.', text: 'Deposits, balances and “I’ll pay Friday” live in memory or on paper that gets lost.', fix: 'Every payment and balance attached to its customer.', href: '#money-owed' },
  { icon: Icon.Cash, title: 'Cash with the rider.', text: 'Was it delivered? Was it paid? Has the money come back to the business yet?', fix: 'Delivery, collection and remittance tracked separately.', href: '#fulfilment' },
];
const chapters = [['orders', '01', 'Take orders'], ['payments', '02', 'Get paid'], ['fulfilment', '03', 'Deliver'], ['money-owed', '04', 'Money owed'], ['business-tools', '05', 'Run the business']];
const questions = [
  ['Who is Kanti for?', 'Nigerian businesses selling clothing, food, beauty products and more. Kanti supports sellers taking individual orders through chats and teams handling spreadsheet uploads and rider deliveries.'],
  ['Does Kanti import my WhatsApp or Instagram orders?', 'Kanti does not connect directly to your chats. Add orders yourself or upload an Excel or CSV file, review the results and approve them. You can then share each order link with the customer.'],
  ['Will changes to my spreadsheet update Kanti?', 'No. Uploading creates orders after your review and approval. Later spreadsheet edits do not sync automatically. Reusing the same source label and external order references avoids creating duplicate orders.'],
  ['How do payments work?', 'Record direct transfers or cash after confirming you received the money, with no Kanti transaction fee. Optional online checkout confirms payment automatically and has processing fees plus a ₦50 Kanti fee.'],
  ['Can customers pay in instalments?', 'Yes. Record each cash or transfer payment on the order and see the amount still owed. An owner or admin can approve fulfilment on credit and add a due date. You can filter overdue balances; Kanti does not send automatic payment reminders.'],
  ['What about money owed before I started using Kanti?', 'Add an existing debt for the amount still owed. It appears in Money owed, without counting as a new sale. Record repayments against that debt as they arrive.'],
  ['Does Kanti arrange deliveries?', 'You arrange your own riders or customer pickup. In Kanti, invite riders, set coverage states and assign orders. Riders sign in to report delivery outcomes. Kanti does not book couriers or track live rider locations.'],
  ['How does cash on delivery work?', 'Operations approves delivery before payment. The rider reports the cash collected when marking the order delivered. Operations reviews that report, then records and verifies the money the rider remits. Delivered, customer payment and rider remittance are tracked separately.'],
  ['Do I need to download an app?', 'No. Use Kanti in your browser on a phone or laptop. You can also install it on your home screen straight from the browser, so it opens like an app. You need an internet connection.'],
];

export default function LandingPage() {
  return <LandingMotion>
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-surface focus:p-4">Skip to content</a>
    <header className="landing-header">
      <div className="landing-nav landing-wrap">
        <Link href="/" className="brand" aria-label="Kanti home"><span className="brand-symbol">k</span>Kanti<span className="brand-dot">.</span></Link>
        <nav aria-label="Main navigation" className="landing-nav-links"><a href="#how-it-works">How it works</a><a href="#payments">Payments</a><a href="#fulfilment">Delivery</a><a href="#money-owed">Money owed</a><a href="#questions">FAQs</a></nav>
        <div className="landing-nav-actions"><Link href="/login">Sign in</Link><Link href="/login" className="landing-button small">Get started</Link></div>
      </div>
    </header>
    <main id="main-content">
      <section className="landing-hero landing-wrap">
        <div className="hero-copy">
          <p className="landing-eyebrow"><span className="status-dot"/> Order management for Nigerian sellers</p>
          <h1><span className="!text-ink">Know what went out.</span><span>Know what came in.</span></h1>
          <p className="landing-lede">Keep orders, deliveries and money in one place. Add a single sale or import a spreadsheet, assign your riders and see what customers and riders still owe.</p>
          <div className="hero-actions"><Link href="/login" className="landing-button">Set up my business <Icon.Arrow/></Link><a href="#how-it-works" className="landing-text-link">See how it works <Icon.ArrowDown/></a></div>
          <ul className="hero-trust" aria-label="Kanti works">
            <li><Icon.Phone2/>Phone, tablet or laptop</li>
            <li><Icon.Download/>Installs from your browser</li>
            <li><Icon.Lock/>Private to your team</li>
          </ul>
        </div>
        <div className="hero-art" aria-label="Interactive example of a customer order">
          <div className="preview-card frame">
            <div className="flex items-center justify-between gap-3"><span className="brand text-xl"><span className="brand-symbol small-symbol">k</span>Kanti.</span><span className="sample-tag">Sample order</span></div>
            <div className="preview-heading"><p>Order #1024 · Ada Okafor</p><h2>2 linen shirts · ₦30,000</h2></div>
            <div className="preview-order tile"><span className="parcel-icon" aria-hidden="true"><Icon.Box/></span><div><strong>Delivery to Lekki, Lagos</strong><p>Items ₦28,000 + delivery ₦2,000</p></div></div>
            <OrderJourney/>
          </div>
        </div>
      </section>

      <section className="landing-section landing-wrap" aria-labelledby="problem-title">
        <div className="section-heading" data-reveal><div><p className="landing-eyebrow"><span className="status-dot"/> Sound familiar?</p><h2 id="problem-title">Selling is the easy part.<br/>Keeping track is not.</h2></div><p>Kanti was built around three everyday problems for Nigerian sellers.</p></div>
        <div className="problem-grid">{problems.map(problem => <article className="problem-card" key={problem.title} data-reveal>
          <span className="problem-icon" aria-hidden="true"><problem.icon/></span><h3>{problem.title}</h3><p>{problem.text}</p><p className="problem-fix"><span>{problem.fix} <a href={problem.href}>See how</a></span></p>
        </article>)}</div>
      </section>

      <SetupWalkthrough/>

      <div className="chapters">
        <nav className="chapter-nav" aria-label="Product chapters"><ol className="landing-wrap">{chapters.map(([id, number, label]) => <li key={id}><a href={`#${id}`}><span>{number}</span>{label}</a></li>)}</ol></nav>

        <section id="orders" className="chapter landing-section" aria-labelledby="orders-title">
          <div className="landing-wrap">
            <div className="section-heading" data-reveal><div><p className="landing-eyebrow"><span className="chapter-num">01</span> Take orders</p><h2 id="orders-title">One order at a time.<br/>Or a whole sheet.</h2></div><p>However orders reach you, they end up in one list with the customer, items and delivery details together.</p></div>
            <div className="orders-grid">
              <article className="orders-card frame" data-reveal>
                <div className="frame-top"><span>NEW ORDER</span><span className="sample-tag">Sample</span></div>
                <div className="orders-mock">
                  <div className="mock-row tile"><span className="avatar" aria-hidden="true">AO</span><div><strong>Ada Okafor</strong><p>Returning customer · 3 orders</p></div></div>
                  <div className="mock-row tile"><span className="thumb" aria-hidden="true"><Icon.Image/></span><div><strong>Linen shirt, white</strong><p>2 × ₦14,000</p></div><strong className="mock-end">₦28,000</strong></div>
                  <div className="chip-row" aria-hidden="true"><span className="chip">Pickup</span><span className="chip is-on"><Icon.Pin/> Delivery · Lekki</span><span className="chip">+ ₦2,000 fee</span></div>
                  <p className="mock-total">Total <strong>₦30,000</strong></p>
                </div>
                <h3>Add an order yourself.</h3>
                <p>Pick a saved customer or add a new one. Add items by name, photo or both, then choose pickup or delivery.</p>
              </article>
              <article className="orders-card frame" data-reveal>
                <div className="frame-top"><span>IMPORT</span><span className="sample-tag">Sample</span></div>
                <div className="orders-mock">
                  <div className="mock-row tile"><span className="point-icon" aria-hidden="true"><Icon.Sheet/></span><div><strong>march-orders.xlsx</strong><p>84 rows · Checked</p></div></div>
                  <div className="import-meter" aria-hidden="true"><span style={{width:'96%'}}/><span style={{width:'4%'}}/></div>
                  <p className="import-legend"><span><b>81</b> ready to create</span><span><b>3</b> need a fix</span></p>
                  <span className="mock-button" aria-hidden="true">Approve 81 orders</span>
                </div>
                <h3>Upload Excel or CSV.</h3>
                <p>Kanti checks every row first. Fix what needs fixing, then approve. Nothing is created until you say so.</p>
              </article>
            </div>
            <ul className="chapter-points">
              <li data-reveal><span className="point-icon" aria-hidden="true"><Icon.Image/></span><div><strong>Photos that stay private</strong>Item photos show on your orders and receipts, never on public links.</div></li>
              <li data-reveal><span className="point-icon" aria-hidden="true"><Icon.People/></span><div><strong>Customers remembered</strong>Repeat orders reuse saved names, numbers and addresses.</div></li>
              <li data-reveal><span className="point-icon" aria-hidden="true"><Icon.Shield/></span><div><strong>No duplicates</strong>Re-uploading rows with the same order references reuses the orders already created.</div></li>
            </ul>
          </div>
        </section>

        <PaymentChoices/>
        <RiderCollections/>
        <MoneyStory/>
        <BusinessRecords/>
      </div>

      <section id="anywhere" className="landing-section band" aria-labelledby="anywhere-title">
        <div className="landing-wrap anywhere-grid">
          <div data-reveal>
            <p className="landing-eyebrow"><span className="status-dot"/> Use it anywhere</p>
            <h2 id="anywhere-title" className="mt-4">On your home screen.<br/>No app store needed.</h2>
            <p className="landing-lede mt-5">Kanti runs in your browser. Install it from there and it opens full screen, like any other app on your phone.</p>
            <ul className="anywhere-list">
              <li><span className="point-icon" aria-hidden="true"><Icon.Phone2/></span><div><strong>Phone first</strong>Designed for phones, with a fuller layout on laptops.</div></li>
              <li><span className="point-icon" aria-hidden="true"><Icon.Moon/></span><div><strong>Light or dark</strong>Follows your phone, or choose for yourself.</div></li>
              <li><span className="point-icon" aria-hidden="true"><Icon.People/></span><div><strong>Right access for each role</strong>Staff, admins and riders see what their job needs.</div></li>
              <li><span className="point-icon" aria-hidden="true"><Icon.Lock/></span><div><strong>Private by default</strong>Customer details stay off shared order links.</div></li>
            </ul>
            <div className="anywhere-install"><InstallCard/></div>
          </div>
          <div className="device-pair" aria-hidden="true" data-reveal>
            <div className="laptop"><div className="laptop-screen"><div className="laptop-side"><i/><i/><i/><i/><i/></div><div className="laptop-main"><div className="laptop-hero"/><div className="laptop-cards"><i/><i/><i/></div><div className="laptop-list"><i/><i/><i/><i/></div></div></div></div>
            <div className="phone"><div className="phone-screen">{['Photos','Bank','Chats'].map(name => <span className="app-icon" key={name}><i/>{name}</span>)}<span className="app-icon is-kanti"><i>k</i>Kanti</span>{['Camera','Notes'].map(name => <span className="app-icon" key={name}><i/>{name}</span>)}</div></div>
          </div>
        </div>
      </section>

      <section id="questions" className="landing-wrap landing-section" aria-labelledby="questions-title">
        <div className="faq-grid">
          <div className="section-heading"><div><p className="landing-eyebrow"><span className="status-dot"/> Before you start</p><h2 id="questions-title">A few quick answers.</h2></div><p>Plain answers about orders, payments, riders and money owed.</p></div>
          <div className="landing-questions">{questions.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
        </div>
      </section>

      <section className="landing-wrap" aria-labelledby="cta-title">
        <div className="landing-cta" data-reveal>
          <div>
            <p className="landing-eyebrow">Ready when you are</p>
            <h2 id="cta-title">Start with your next order.<br/>Keep track until it is settled.</h2>
            <Link href="/login" className="landing-button on-deep">Set up my business <Icon.Arrow/></Link>
            <p>Sign up with your email address.</p>
          </div>
          <ol className="cta-steps">
            <li><span>Sign in with your email<small>We send you a one-time code. No password to remember.</small></span></li>
            <li><span>Name your business<small>Add what you sell and your phone number.</small></span></li>
            <li><span>Add your first order<small>Or upload the spreadsheet you already use.</small></span></li>
          </ol>
        </div>
      </section>
    </main>
    <footer className="landing-wrap landing-footer"><Link href="/" className="brand"><span className="brand-symbol">k</span>Kanti.</Link><p>Orders, payments and deliveries for Nigerian sellers.</p><div className="landing-legal-footer"><p>© {new Date().getFullYear()} Kanti. All rights reserved.</p><nav aria-label="Legal" className="flex flex-wrap items-center gap-x-5 gap-y-2"><Link href="/terms">Terms & conditions</Link><Link href="/privacy">Privacy notice</Link><PrivacySettingsButton/><ThemePicker/></nav></div></footer>
  </LandingMotion>;
}
