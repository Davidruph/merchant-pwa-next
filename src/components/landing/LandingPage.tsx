import LandingMotion from './LandingMotion';
import OrderJourney from './OrderJourney';
import SetupWalkthrough from './SetupWalkthrough';
import ProductTour from './ProductTour';
import MoneyStory from './MoneyStory';
import { ThemePicker } from "@/components/theme/Theme";
import Link from 'next/link';
import { PrivacySettingsButton } from '@/components/legal/PrivacyControls';
const features = [
  ['01', 'Start with one order. Or a whole sheet.', 'Add an order yourself or upload Excel or CSV. Review the details before creating orders.', 'Orders & imports', '↗'],
  ['02', 'Give every delivery an owner.', 'Assign your riders, set their coverage and follow the delivery updates they report.', 'Riders & delivery', '↗'],
  ['03', 'Know where the money is.', 'See customer balances, review rider collections and confirm what has been handed back to the business.', 'Payments & collections', '↗'],
];
const questions = [
  ['Who is Kanti for?', 'Nigerian businesses selling clothing, food, beauty products and more. Kanti supports sellers taking individual orders through chats and teams handling spreadsheet uploads and rider deliveries.'],
  ['Does Kanti import my WhatsApp or Instagram orders?', 'Kanti does not connect directly to your chats. Add orders yourself or upload an Excel or CSV file, review the results and approve them. You can then share each order link with the customer.'],
  ['Will changes to my spreadsheet update Kanti?', 'No. Uploading creates orders after your review and approval. Later spreadsheet edits do not sync automatically. Reusing the same source label and external order references avoids creating duplicate orders.'],
  ['How do payments work?', 'Record direct transfers or cash after confirming you received the money, with no Kanti transaction fee. Optional online checkout confirms payment automatically and has processing fees plus a ₦50 Kanti fee.'],
  ['Can customers pay in instalments?', 'Yes. Record each cash or transfer payment on the order and see the amount still owed. An owner or admin can approve fulfilment on credit and add a due date. You can filter overdue balances; Kanti does not send automatic payment reminders.'],
  ['What about money owed before I started using Kanti?', 'Add an existing debt for the amount still owed. It appears in Money owed, without counting as a new sale. Record repayments against that debt as they arrive.'],
  ['Does Kanti arrange deliveries?', 'You arrange your own riders or customer pickup. In Kanti, invite riders, set coverage states and assign orders. Riders sign in to report delivery outcomes. Kanti does not book couriers or track live rider locations.'],
  ['How does cash on delivery work?', 'Operations approves delivery before payment. The rider reports the cash collected when marking the order delivered. Operations reviews that report, then records and verifies the money the rider remits. Delivered, customer payment and rider remittance are tracked separately.'],
  ['Do I need to download an app?', 'No. Use Kanti in your browser on a phone or laptop. You can also add it to your home screen. You need an internet connection.'],
];
export default function LandingPage() {
  return <LandingMotion>
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-surface focus:p-4">Skip to content</a>
    <header className="landing-nav landing-wrap">
      <Link href="/" className="brand" aria-label="Kanti home"><span className="brand-symbol">k</span>Kanti<span className="brand-dot">.</span></Link>
      <nav aria-label="Main navigation" className="landing-nav-links"><a href="#features">Features</a><a href="#money-owed">Money owed</a><a href="#how-it-works">How it works</a><a href="#questions">FAQs</a></nav>
      <div className="flex items-center gap-3 sm:gap-6"><Link href="/login" className="text-sm font-semibold">Sign in</Link><Link href="/login" className="landing-button small">Get started <span aria-hidden="true">↗</span></Link></div>
    </header>
    <main id="main-content">
      <section className="landing-hero landing-wrap">
        <div className="hero-copy">
          <p className="landing-eyebrow"><span className="status-dot"/> ORDER MANAGEMENT FOR NIGERIAN SELLERS</p>
          <h1>Know what went out.<br/><span>Know what came in.</span></h1>
          <p className="hero-description">Keep orders, deliveries and money in one place. Add a single sale or import a spreadsheet, assign your riders and see what customers and riders still owe.</p>
          <div className="hero-actions"><Link href="/login" className="landing-button">Set up my business <span aria-hidden="true">↗</span></Link><a href="#how-it-works" className="landing-text-link">See how it works <span aria-hidden="true">↓</span></a></div>
          <p className="hero-footnote">For Nigerian sellers taking orders through chats, spreadsheets and beyond.</p><div className="hero-feature-pills"><a href="#how-it-works">Excel &amp; CSV imports <span aria-hidden="true">↗</span></a><a href="#fulfilment">Riders &amp; collections <span aria-hidden="true">↗</span></a><a href="#money-owed">Customer balances <span aria-hidden="true">↗</span></a></div>
        </div>
        <div className="hero-art" aria-label="Interactive example of a customer order">
          <div className="art-orbit"/><span className="art-spark" aria-hidden="true">✳</span>
          <div className="preview-card">
            <div className="flex items-center justify-between gap-3"><span className="brand text-xl"><span className="brand-symbol small-symbol">k</span>Kanti.</span><span className="preview-label">SAMPLE ORDER</span></div>
            <div className="preview-heading"><p>Order #1024 · Ada Okafor</p><h2>2 linen shirts · ₦30,000</h2></div>
            <div className="preview-order"><span className="parcel-icon" aria-hidden="true">▧</span><div><strong>Delivery to Lekki, Lagos</strong><p>Items ₦28,000 + delivery ₦2,000</p></div></div>
            <OrderJourney/>
          </div>
        </div>
      </section>
      <section id="features" className="landing-wrap landing-section">
        <div className="section-heading"><div><p className="landing-eyebrow">WHAT KANTI DOES</p><h2>From the order list<br/>to the money received.</h2></div></div>
        <div className="feature-grid">{features.map(([number, title, description, tag, arrow]) => <article className="feature-card" key={number}><div className="feature-top"><span>{number}</span><span aria-hidden="true">{arrow}</span></div><p className="feature-tag">{tag}</p><h3>{title}</h3><p>{description}</p></article>)}</div>
      </section>
      <SetupWalkthrough/>
      <ProductTour/>
      <MoneyStory/>
      <section id="questions" className="landing-wrap landing-section landing-faq" aria-labelledby="questions-title">
        <div className="section-heading"><div><p className="landing-eyebrow">BEFORE YOU START</p><h2 id="questions-title">A few quick answers.</h2></div></div>
        <div className="landing-questions">{questions.map(([question, answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
      </section>
      <section className="landing-wrap"><div className="landing-cta"><span className="cta-spark" aria-hidden="true">✳</span><p className="landing-eyebrow">READY TO START?</p><h2>Start with your next order.<br/>Keep track until it is settled.</h2><Link href="/login" className="landing-button">Set up my business <span aria-hidden="true">↗</span></Link><p>Sign up with your email. Add an order or upload your spreadsheet.</p></div></section>
    </main>
    <footer className="landing-wrap landing-footer"><Link href="/" className="brand"><span className="brand-symbol">k</span>Kanti.</Link><p>Orders, payments and deliveries for Nigerian sellers.</p><Link href="/login">Let’s get started ↗</Link><div className="landing-legal-footer"><p>© {new Date().getFullYear()} Kanti. All rights reserved.</p><nav aria-label="Legal" className="flex flex-wrap items-center gap-x-5 gap-y-2"><Link href="/terms">Terms & conditions</Link><Link href="/privacy">Privacy notice</Link><PrivacySettingsButton/><ThemePicker/></nav></div></footer>
  </LandingMotion>;
}
