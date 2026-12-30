import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { Brand } from '../components/Brand';
import { LinkButton } from '../components/Button';
import { DemoBanner } from '../components/DemoBanner';
import { Kolam } from '../components/Kolam';
import { SamplePhone } from '../components/SamplePhone';
import { usePageTitle } from '../hooks/usePageTitle';
import { useApi } from '../services/ApiProvider';
import '../styles/marketing.css';

const STEPS = [
  { title: 'Add your dishes', text: 'Type the name and price. Add Tamil, a photo and a description when you have them.' },
  { title: 'Print your QR code', text: 'One for the restaurant, and one for each table if you want to know where an order comes from.' },
  { title: 'Get order requests on WhatsApp', text: 'Customers pick dishes and send you the list. You confirm it in the chat, as you do today.' },
];
const FEATURES = [
  { icon: 'M4 20h4L19 9l-4-4L4 16ZM13 7l4 4', title: 'Change a price in seconds', text: 'The next customer to open your menu sees the new price. Nothing to reprint.' },
  { icon: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M6.500 6.500l11 11', title: 'Mark a dish sold out', text: 'It stays on the menu, clearly marked, and cannot be added to an order.' },
  { icon: 'M4 5h16v11h-9l-4 4v-4H4ZM8 9h8M8 12h5', title: 'English and Tamil', text: 'Customers choose. You write the Tamil yourself, so it reads the way you speak.' },
  { icon: 'M4 4h11v11H4ZM9 19h11V8', title: 'Combos at one price', text: 'Put a biryani and a drink together. Customers see what is inside and what they save.' },
  { icon: 'M12 4c4 4.500 6 7.300 6 10a6 6 0 0 1-12 0c0-2.700 2-5.500 6-10Z', title: 'Your colours, your name', text: 'Use your restaurant’s own colour, logo and cover photo. Text always stays easy to read.' },
  { icon: 'M5 20v-7M12 20V5M19 20v-10', title: 'See what people look at', text: 'Menu opens, most viewed dishes and busy tables. No customer names or numbers are collected.' },
];

export default function LandingPage() {
  usePageTitle('Digital menus for restaurants');
  const { user } = useAuth();
  const isDemo = useApi().mode === 'demo';
  return (
    <div className="site">
      <DemoBanner />
      <div className="hero">
        <Kolam className="hero-kolam" />
        <header className="site-top">
          <Brand light />
          <nav aria-label="Account">
            {user ? <Link to="/dashboard">Dashboard</Link> : <Link to="/login">Sign in</Link>}
          </nav>
        </header>
        <div className="hero-grid">
          <div className="hero-text">
            <h1>Your menu on every customer’s phone, in English and Tamil</h1>
            <p>Give your customers a better way to explore your menu, make it easier to order through WhatsApp, and manage your restaurant menu from one simple dashboard.</p>
            <div className="row">
              <LinkButton variant="primary" className="hero-cta" to={user ? '/dashboard' : '/signup'}>{user ? 'Open dashboard' : 'Create your menu'}</LinkButton>
              {isDemo && <Link className="hero-link" to="/m/marina-spice?table=T01">See a sample menu</Link>}
            </div>
          </div>
          <SamplePhone />
        </div>
      </div>
      <main className="site-main">
        <section aria-labelledby="steps-title">
          <h2 id="steps-title">How it works</h2>
          <ol className="steps">{STEPS.map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.text}</p></li>)}</ol>
        </section>
        <section aria-labelledby="features-title">
          <h2 id="features-title">Made for running a small restaurant</h2>
          <dl className="features">{FEATURES.map((feature) => <div key={feature.title}><dt><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={feature.icon} /></svg>{feature.title}</dt><dd>{feature.text}</dd></div>)}</dl>
        </section>
      </main>
      <footer className="site-foot"><span>Menuza, Chennai</span><Link to="/privacy">Privacy</Link></footer>
    </div>
  );
}
