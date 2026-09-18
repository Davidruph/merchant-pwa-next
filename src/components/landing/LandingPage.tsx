import Link from 'next/link';
import { PrivacySettingsButton } from '@/components/legal/PrivacyControls';

const features = [
  ['01', 'Orders, without the loose ends.', 'Keep customer details, items and delivery steps together. Know what needs your attention next.', 'Orders & fulfilment', '↗'],
  ['02', 'Know where your money goes.', 'Record expenses and compare business activity across 7, 30 or 90 days. Make your next move with more clarity.', 'Expenses & insights', '↗'],
  ['03', 'A little more teamwork.', 'Invite your people, assign roles and give everyone a shared view of the work ahead.', 'Customers & team', '↗'],
];
export default function LandingPage() {
  return <div className="landing">
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-white focus:p-4">Skip to content</a>
    <header className="landing-nav landing-wrap">
      <Link href="/" className="brand" aria-label="Kanti home"><span className="brand-symbol">k</span>Kanti<span className="brand-dot">.</span></Link>
      <nav aria-label="Main navigation" className="landing-nav-links"><a href="#features">Why Kanti</a><a href="#how-it-works">How it works</a></nav>
      <div className="flex items-center gap-3 sm:gap-6"><Link href="/login" className="text-sm font-semibold">Sign in</Link><Link href="/login" className="landing-button small">Get started <span aria-hidden="true">↗</span></Link></div>
    </header>
    <main id="main-content">
      <section className="landing-hero landing-wrap">
        <div className="hero-copy">
          <p className="landing-eyebrow"><span className="status-dot"/> MADE FOR YOUR EVERYDAY BUSINESS</p>
          <h1>Small business.<br/>Big dreams.<br/><span>Less wahala.</span></h1>
          <p className="hero-description">From “I want to order” to “delivered.” Bring your orders, customers and daily business into one calm, organised space.</p>
          <div className="hero-actions"><Link href="/login" className="landing-button">Let’s get to business <span aria-hidden="true">↗</span></Link><a href="#how-it-works" className="landing-text-link">Take a look <span aria-hidden="true">↓</span></a></div>
          <p className="hero-footnote">Built for Nigerian merchants. Ready wherever you work.</p>
        </div>
        <div className="hero-art" aria-label="Illustration of an order moving from received to delivered">
          <div className="art-orbit"/><span className="art-spark" aria-hidden="true">✳</span>
          <div className="preview-card">
            <div className="flex items-center justify-between gap-3"><span className="brand text-xl"><span className="brand-symbol small-symbol">k</span>Kanti.</span><span className="preview-label">PRODUCT PREVIEW</span></div>
            <div className="preview-heading"><p>Your business, in motion</p><h2>Everything in its place.</h2></div>
            <div className="preview-order"><span className="parcel-icon" aria-hidden="true">▧</span><div><strong>A new order. A new possibility.</strong><p>Customer details · Items · Delivery</p></div></div>
            <ol className="order-timeline">{[['Order received', 'Every detail, captured.'], ['Preparing with care', 'Your team knows what’s next.'], ['Out for delivery', 'Keep things moving.'], ['Delivered', 'Another happy customer.']].map(([title, text], index) => <li key={title} style={{ '--step': index } as React.CSSProperties}><span className="timeline-check" aria-hidden="true">✓</span><div><strong>{title}</strong><p>{text}</p></div>{index === 3 && <span className="tiny-star" aria-hidden="true">✦</span>}</li>)}</ol>
            <div className="preview-bottom"><span className="status-dot"/> A clearer view of your working day</div>
          </div>
          <div className="floating-note note-one"><span aria-hidden="true">↗</span><div><strong>Big-picture thinking.</strong><p>Meet everyday doing.</p></div></div>
          <div className="floating-note note-two"><span className="note-check" aria-hidden="true">✓</span>One less thing on your mind.</div>
        </div>
      </section>
      <div className="landing-ribbon"><div className="landing-wrap"><span>Less chasing.</span><span aria-hidden="true">✦</span><span>More clarity.</span><span aria-hidden="true">✦</span><span>Room to grow.</span></div></div>
      <section id="features" className="landing-wrap landing-section">
        <div className="section-heading"><div><p className="landing-eyebrow">YOUR BUSINESS HAS ENOUGH MOVING PARTS</p><h2>Make the everyday<br/>feel a little lighter.</h2></div><p>You bring the ambition. Kanti helps you stay on top of the details that keep your business moving.</p></div>
        <div className="feature-grid">{features.map(([number, title, description, tag, arrow]) => <article className="feature-card" key={number}><div className="feature-top"><span>{number}</span><span aria-hidden="true">{arrow}</span></div><p className="feature-tag">{tag}</p><h3>{title}</h3><p>{description}</p></article>)}</div>
      </section>
      <section id="how-it-works" className="workflow-section"><div className="landing-wrap workflow-grid"><div><p className="landing-eyebrow">LESS ADMIN. MORE DOING.</p><h2>From first hello<br/>to final delivery.</h2><p className="workflow-intro">A simple rhythm for the work you already do. All in one place, from your first order onward.</p><Link href="/login" className="landing-text-link">Find your flow <span aria-hidden="true">↗</span></Link></div><ol className="workflow-steps">{[['Make it yours', 'Sign in and set up your business. Invite your team when you’re ready.'], ['Bring the details together', 'Add a customer, create an order and keep track of fulfilment.'], ['See what’s working', 'Review order trends, popular products and recorded expenses to plan your next move.']].map(([title, description], i) => <li key={title}><span>0{i + 1}</span><div><h3>{title}</h3><p>{description}</p></div></li>)}</ol></div></section>
      <section className="landing-wrap landing-section device-section"><div className="device-art" aria-hidden="true"><div className="device-desktop"><div className="device-toolbar"><i/><i/><i/></div><div className="device-screen"><div className="device-sidebar">k<div/><div/><div/></div><div className="device-content"><span>Your business, at a glance</span><div className="device-stats"><i/><i/><i/></div><div className="device-chart">{[35,55,42,75,62,88,100].map((height,index)=><i key={index} style={{height:`${height}%`}}/>)}</div></div></div></div><div className="device-phone"><span>k</span><i/><i/><i/><b>All together.</b></div></div><div><p className="landing-eyebrow">AT YOUR DESK. ON THE MOVE.</p><h2>Your shop doesn’t<br/>stand still.<br/><span>Neither should you.</span></h2><p>Start on your laptop. Check in on your phone. Keep your business close on the screen that works for you.</p></div></section>
      <section className="landing-wrap"><div className="landing-cta"><span className="cta-spark" aria-hidden="true">✳</span><p className="landing-eyebrow">HERE’S TO YOUR NEXT CHAPTER</p><h2>A little more organised.<br/>A lot more possible.</h2><Link href="/login" className="landing-button">Make room for what’s next <span aria-hidden="true">↗</span></Link><p>Start with your email. Build at your own pace.</p></div></section>
    </main>
    <footer className="landing-wrap landing-footer"><Link href="/" className="brand"><span className="brand-symbol">k</span>Kanti.</Link><p>Made for the business you’re building.</p><Link href="/login">Let’s get started ↗</Link><div className="landing-legal-footer"><p>© {new Date().getFullYear()} Kanti. All rights reserved.</p><nav aria-label="Legal" className="flex flex-wrap items-center gap-x-5 gap-y-2"><Link href="/terms">Terms & conditions</Link><Link href="/privacy">Privacy notice</Link><PrivacySettingsButton/></nav></div></footer>
  </div>;
}
