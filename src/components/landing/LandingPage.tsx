import LandingMotion from './LandingMotion';
import OrderJourney from './OrderJourney';
import { ThemePicker } from "@/components/theme/Theme";
import Link from 'next/link';
import { PrivacySettingsButton } from '@/components/legal/PrivacyControls';

const everydayProblems = [
  { moment: 'When an order comes through a chat', title: 'The conversation is easy. Keeping the details together isn’t.', problem: 'An item photo in one message. A delivery address further down. A price you have to scroll back to find.', help: 'Create one order with the customer, items, prices and fulfilment details, then share its link. Keep the conversation where it started and the order somewhere you can find it.' },
  { moment: 'When a customer says they have paid', title: 'A screenshot still leaves you with a job to do.', problem: 'You need to know which order the payment belongs to, whether the money arrived and what fees affect your takings.', help: 'Choose online checkout with automatic payment confirmation, or check your account and record a direct transfer or cash payment yourself. See the payment method and keep a clear receipt.' },
  { moment: 'When someone else helps with the orders', title: 'Your team shouldn’t have to ask you for every update.', problem: 'Who confirmed the payment? Is this order being prepared? Has it gone out for delivery?', help: 'Give teammates access to the orders they work on. Follow fulfilment progress and use the activity history to see who made a change.' },
  { moment: 'When it is time to plan the next week', title: 'A busy week should leave you with more than a feeling.', problem: 'You have been selling, buying supplies and paying for deliveries. Now you need to decide what to focus on next.', help: 'Review recorded sales, everyday expenses and your most-ordered products. Use those figures to guide spending and follow up on unpaid orders.' },
];
const features = [
  ['01', 'Every order. Every detail.', 'Capture items with a name, a photo or both. Keep quantities, prices, delivery fees and pickup details together, so your team knows exactly what to prepare.', 'Orders & fulfilment', '↗'],
  ['02', 'Make the next order easier.', 'Save customer names and contact details, see their order history and start their next order from their profile. Spend less time asking for the same information.', 'Customer relationships', '↗'],
  ['03', 'Send a receipt you’re proud of.', 'Create an itemised receipt with your business details, product photos and a clear total. Download it as an image, or print and save as PDF.', 'Professional receipts', '↗'],
  ['04', 'Know where the money goes.', 'Record everyday costs by category and see which expenses add up. Keep the figures close when you’re planning your next purchase or reviewing your spending.', 'Expense tracking', '↗'],
  ['05', 'Make your next move with context.', 'Compare 7, 30 or 90 days of business activity. See order trends, average order value and your most-ordered products to help decide what deserves your attention.', 'Business insights', '↗'],
  ['06', 'Give your team a shared picture.', 'Invite teammates by name, assign admin or staff roles and see who changed what in the activity history. Keep handovers clear as your business grows.', 'Team & accountability', '↗'],
];
const questions = [
  ['Who is Kanti for?', 'Kanti is built for Nigerian merchants who want a clearer way to manage customer orders. Whether you sell clothing, food, beauty products or handmade goods, you can keep items, customers and fulfilment details in one place.'],
  ['Can I use it alongside WhatsApp or Instagram?', 'Yes. Keep talking to customers where they already reach you, then add their order details to Kanti yourself. Kanti gives you a place to organise the work after the conversation; it does not automatically import messages or orders.'],
  ['Can my team work with me?', 'Yes. Invite teammates and assign roles for the work they do. Owners and admins can review business analytics and edit eligible unpaid orders, while the activity history helps you follow changes.'],
  ['Do I need to download anything?', 'Start in your browser on a phone, tablet or laptop. You can also add Kanti to your iPhone or Android home screen for quick access. An internet connection is needed to load your business data and save changes.'],
  ['Can I keep a copy of my records?', 'You can download or print individual order receipts and export your customer records from Privacy & Security in the app.'],
];
export default function LandingPage() {
  return <LandingMotion>
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-surface focus:p-4">Skip to content</a>
    <header className="landing-nav landing-wrap">
      <Link href="/" className="brand" aria-label="Kanti home"><span className="brand-symbol">k</span>Kanti<span className="brand-dot">.</span></Link>
      <nav aria-label="Main navigation" className="landing-nav-links"><a href="#our-story">Why Kanti</a><a href="#features">Features</a><a href="#how-it-works">How it works</a></nav>
      <div className="flex items-center gap-3 sm:gap-6"><Link href="/login" className="text-sm font-semibold">Sign in</Link><Link href="/login" className="landing-button small">Get started <span aria-hidden="true">↗</span></Link></div>
    </header>
    <main id="main-content">
      <section className="landing-hero landing-wrap">
        <div className="hero-copy">
          <p className="landing-eyebrow"><span className="status-dot"/> MADE FOR YOUR EVERYDAY BUSINESS</p>
          <h1>Small business.<br/>Big dreams.<br/><span>Less wahala.</span></h1>
          <p className="hero-description">Turn “I want to order” into a clear plan. Manage orders, remember your customers, create professional receipts and see how business is going—all in one place.</p>
          <div className="hero-actions"><Link href="/login" className="landing-button">Organise my business <span aria-hidden="true">↗</span></Link><a href="#how-it-works" className="landing-text-link">Take a look <span aria-hidden="true">↓</span></a></div>
          <p className="hero-footnote">Built for Nigerian merchants. For your phone, tablet and laptop.</p>
        </div>
        <div className="hero-art" aria-label="Illustration of an order moving from received to delivered">
          <div className="art-orbit"/><span className="art-spark" aria-hidden="true">✳</span>
          <div className="preview-card">
            <div className="flex items-center justify-between gap-3"><span className="brand text-xl"><span className="brand-symbol small-symbol">k</span>Kanti.</span><span className="preview-label">PRODUCT PREVIEW</span></div>
            <div className="preview-heading"><p>Your business, in motion</p><h2>Everything in its place.</h2></div>
            <div className="preview-order"><span className="parcel-icon" aria-hidden="true">▧</span><div><strong>A new order. A new possibility.</strong><p>Customer details · Items · Delivery</p></div></div>
            <OrderJourney/>
            <div className="preview-bottom"><span className="status-dot"/> A clearer view of your working day</div>
          </div>
          <div className="floating-note note-one"><span aria-hidden="true">↗</span><div><strong>Big-picture thinking.</strong><p>Meet everyday doing.</p></div></div>
          <div className="floating-note note-two"><span className="note-check" aria-hidden="true">✓</span>One less thing on your mind.</div>
        </div>
      </section>
      <div className="landing-ribbon"><div className="landing-wrap"><span>Less chasing.</span><span aria-hidden="true">✦</span><span>More clarity.</span><span aria-hidden="true">✦</span><span>Room to grow.</span></div></div>
      <section id="our-story" className="landing-wrap landing-section origin-section" aria-labelledby="origin-title">
        <div className="section-heading"><div><p className="landing-eyebrow">WHY KANTI EXISTS</p><h2 id="origin-title">The sale is just<br/>the beginning.</h2></div><p>Kanti started with a simple idea: create an order and send a payment link. That led to a bigger question: how do you keep the rest of the business organised, too?</p></div>
        <p className="origin-intro">The details after “I’ll take it” matter. Getting the right item ready. Knowing what has been paid. Keeping your team informed. Understanding what is left after costs. These are the everyday problems Kanti is built to help you handle.</p>
        <div className="origin-grid">{everydayProblems.map((story,index)=><article className="origin-card" key={story.moment}><p className="origin-moment"><span aria-hidden="true">0{index+1}</span>{story.moment}</p><h3>{story.title}</h3><p className="origin-problem">{story.problem}</p><details className="origin-answer"><summary>See how Kanti helps<span aria-hidden="true">+</span></summary><p>{story.help}</p></details></article>)}</div>
        <div className="origin-close"><p>You bring the ambition.<br/><strong>Kanti helps you keep track of the work.</strong></p><Link href="/login" className="landing-text-link">Bring your next order to Kanti <span aria-hidden="true">↗</span></Link></div>
      </section>
      <section id="features" className="landing-wrap landing-section">
        <div className="section-heading"><div><p className="landing-eyebrow">YOUR BUSINESS HAS ENOUGH MOVING PARTS</p><h2>Make the everyday<br/>feel a little lighter.</h2></div><p>Less time piecing together chats and notes. More time preparing orders, looking after customers and deciding what comes next.</p></div>
        <div className="feature-grid">{features.map(([number, title, description, tag, arrow]) => <article className="feature-card" key={number}><div className="feature-top"><span>{number}</span><span aria-hidden="true">{arrow}</span></div><p className="feature-tag">{tag}</p><h3>{title}</h3><p>{description}</p></article>)}</div>
      </section>
      <section id="how-it-works" className="workflow-section"><div className="landing-wrap workflow-grid"><div><p className="landing-eyebrow">LESS ADMIN. MORE DOING.</p><h2>From first hello<br/>to final delivery.</h2><p className="workflow-intro">A simple rhythm for the work you already do. All in one place, from your first order onward.</p><Link href="/login" className="landing-text-link">Find your flow <span aria-hidden="true">↗</span></Link></div><ol className="workflow-steps">{[['Make it yours', 'Sign in and set up your business. Invite your team when you’re ready.'], ['Bring the details together', 'Add a customer, create an order and keep track of fulfilment.'], ['See what’s working', 'Review order trends, popular products and recorded expenses to plan your next move.']].map(([title, description], i) => <li key={title}><span>0{i + 1}</span><div><h3>{title}</h3><p>{description}</p></div></li>)}</ol></div></section>
      <section className="landing-wrap landing-section device-section"><div className="device-art" aria-hidden="true"><div className="device-desktop"><div className="device-toolbar"><i/><i/><i/></div><div className="device-screen"><div className="device-sidebar">k<div/><div/><div/></div><div className="device-content"><span>Your business, at a glance</span><div className="device-stats"><i/><i/><i/></div><div className="device-chart">{[35,55,42,75,62,88,100].map((height,index)=><i key={index} style={{height:`${height}%`}}/>)}</div></div></div></div><div className="device-phone"><span>k</span><i/><i/><i/><b>All together.</b></div></div><div><p className="landing-eyebrow">AT YOUR DESK. ON THE MOVE.</p><h2>Your shop doesn’t<br/>stand still.<br/><span>Neither should you.</span></h2><p>Prepare orders at your desk, check customer details on your phone and review the bigger picture on your tablet. Add Kanti to your iPhone or Android home screen to keep your business a tap away.</p></div></section>
      <section className="landing-wrap landing-section landing-faq" aria-labelledby="questions-title">
        <div className="section-heading"><div><p className="landing-eyebrow">A FEW THINGS YOU MIGHT BE WONDERING</p><h2 id="questions-title">Built around<br/>your working day.</h2></div><p>Start with the orders you have today. Bring your team and build better routines as you go.</p></div>
        <div className="landing-questions">{questions.map(([question, answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
      </section>
      <section className="landing-wrap"><div className="landing-cta"><span className="cta-spark" aria-hidden="true">✳</span><p className="landing-eyebrow">HERE’S TO YOUR NEXT CHAPTER</p><h2>Your next order.<br/>A more organised day.</h2><Link href="/login" className="landing-button">Set up my business <span aria-hidden="true">↗</span></Link><p>Sign in with your email, set up your business and create your first order.</p></div></section>
    </main>
    <footer className="landing-wrap landing-footer"><Link href="/" className="brand"><span className="brand-symbol">k</span>Kanti.</Link><p>Made for the business you’re building.</p><Link href="/login">Let’s get started ↗</Link><div className="landing-legal-footer"><p>© {new Date().getFullYear()} Kanti. All rights reserved.</p><nav aria-label="Legal" className="flex flex-wrap items-center gap-x-5 gap-y-2"><Link href="/terms">Terms & conditions</Link><Link href="/privacy">Privacy notice</Link><PrivacySettingsButton/><ThemePicker/></nav></div></footer>
  </LandingMotion>;
}
