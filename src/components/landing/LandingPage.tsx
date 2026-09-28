import LandingMotion from './LandingMotion';
import OrderJourney from './OrderJourney';
import SetupWalkthrough from './SetupWalkthrough';
import ProductTour from './ProductTour';
import { ThemePicker } from "@/components/theme/Theme";
import Link from 'next/link';
import { PrivacySettingsButton } from '@/components/legal/PrivacyControls';
const features = [
  ['01', 'Keep every order together.', 'Save the customer, items, prices and delivery details in one order.', 'Orders', '↗'],
  ['02', 'Know who has paid.', 'Share a payment link or record a transfer or cash payment. Send an itemised receipt.', 'Payments & receipts', '↗'],
  ['03', 'See what needs to go out.', 'Track each order from preparation to delivery, with your team.', 'Delivery tracking', '↗'],
];
const questions = [
  ['Who is Kanti for?', 'Nigerian small businesses selling clothing, food, beauty products and more—especially sellers taking orders through chats.'],
  ['Does Kanti import my WhatsApp or Instagram orders?', 'No. You add orders yourself, then share the order link with your customer. Keep chatting on WhatsApp or Instagram.'],
  ['How do payments work?', 'Record direct transfers or cash after confirming you received the money, with no Kanti transaction fee. Optional Paystack checkout confirms payment automatically and has processing fees plus a ₦50 Kanti fee.'],
  ['Does Kanti arrange deliveries?', 'You arrange your own rider or customer pickup. Kanti keeps delivery details and the order status together; it does not book couriers or track live rider locations.'],
  ['Do I need to download an app?', 'No. Use Kanti in your browser on a phone or laptop. You can also add it to your home screen. You need an internet connection.'],
];
export default function LandingPage() {
  return <LandingMotion>
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-surface focus:p-4">Skip to content</a>
    <header className="landing-nav landing-wrap">
      <Link href="/" className="brand" aria-label="Kanti home"><span className="brand-symbol">k</span>Kanti<span className="brand-dot">.</span></Link>
      <nav aria-label="Main navigation" className="landing-nav-links"><a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#questions">FAQs</a></nav>
      <div className="flex items-center gap-3 sm:gap-6"><Link href="/login" className="text-sm font-semibold">Sign in</Link><Link href="/login" className="landing-button small">Get started <span aria-hidden="true">↗</span></Link></div>
    </header>
    <main id="main-content">
      <section className="landing-hero landing-wrap">
        <div className="hero-copy">
          <p className="landing-eyebrow"><span className="status-dot"/> ORDER MANAGEMENT FOR NIGERIAN SELLERS</p>
          <h1>Track orders.<br/>Track payments.<br/><span>Stay on top of deliveries.</span></h1>
          <p className="hero-description">Selling on WhatsApp or Instagram? Keep every order, payment and delivery in Kanti.</p>
          <div className="hero-actions"><Link href="/login" className="landing-button">Create my first order <span aria-hidden="true">↗</span></Link><a href="#how-it-works" className="landing-text-link">See how it works <span aria-hidden="true">↓</span></a></div>
          <p className="hero-footnote">Works in your browser. No app download needed.</p>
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
        <div className="section-heading"><div><p className="landing-eyebrow">WHAT KANTI DOES</p><h2>Orders, payments and delivery.<br/>One place to check.</h2></div></div>
        <div className="feature-grid">{features.map(([number, title, description, tag, arrow]) => <article className="feature-card" key={number}><div className="feature-top"><span>{number}</span><span aria-hidden="true">{arrow}</span></div><p className="feature-tag">{tag}</p><h3>{title}</h3><p>{description}</p></article>)}</div>
      </section>
      <SetupWalkthrough/>
      <ProductTour/>
      <section id="questions" className="landing-wrap landing-section landing-faq" aria-labelledby="questions-title">
        <div className="section-heading"><div><p className="landing-eyebrow">BEFORE YOU START</p><h2 id="questions-title">A few quick answers.</h2></div></div>
        <div className="landing-questions">{questions.map(([question, answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
      </section>
      <section className="landing-wrap"><div className="landing-cta"><span className="cta-spark" aria-hidden="true">✳</span><p className="landing-eyebrow">READY TO START?</p><h2>Put your next order in Kanti.</h2><Link href="/login" className="landing-button">Create my first order <span aria-hidden="true">↗</span></Link><p>Sign up with your email and set up your business.</p></div></section>
    </main>
    <footer className="landing-wrap landing-footer"><Link href="/" className="brand"><span className="brand-symbol">k</span>Kanti.</Link><p>Orders, payments and deliveries for Nigerian sellers.</p><Link href="/login">Let’s get started ↗</Link><div className="landing-legal-footer"><p>© {new Date().getFullYear()} Kanti. All rights reserved.</p><nav aria-label="Legal" className="flex flex-wrap items-center gap-x-5 gap-y-2"><Link href="/terms">Terms & conditions</Link><Link href="/privacy">Privacy notice</Link><PrivacySettingsButton/><ThemePicker/></nav></div></footer>
  </LandingMotion>;
}
