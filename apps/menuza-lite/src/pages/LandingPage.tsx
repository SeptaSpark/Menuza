import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { Brand } from '../components/Brand';
import { LinkButton } from '../components/Button';
import { DemoBanner } from '../components/DemoBanner';
import { QrCard } from '../components/qr/QrCard';
import { SamplePhone } from '../components/SamplePhone';
import { TryIt } from '../components/TryIt';
import { HomeRestaurants } from '../directory/HomeRestaurants';
import dosa from '../gallery/photos/ghee-roast.webp?url&no-inline';
import idli from '../gallery/photos/idli.webp?url&no-inline';
import { usePageTitle } from '../hooks/usePageTitle';
import { useApi } from '../services/ApiProvider';
import '../styles/marketing.css';
import '../styles/qr.css';
import { buildOrderMessage } from '../utils/whatsapp';

const ORDER = buildOrderMessage({
  restaurantName: 'Marina Spice Kitchen', tableCode: 'T01', note: '',
  lines: [{ name: 'Masala Dosa', quantity: 2, price: 110 }, { name: 'Filter Coffee', quantity: 2, price: 55 }],
});
const MORE = [
  { title: 'Combos at one price', text: 'Put a biryani and a drink together. Customers see what is inside and what they save.' },
  { title: 'Your colours, your name', text: 'Use your restaurant’s own colour, logo and cover photo. Text always stays easy to read.' },
  { title: 'Scan the card you have', text: 'Take a photo of your printed menu. SeptaMenu reads the dishes and prices, and you check them.' },
  { title: 'See what people look at', text: 'Menu opens, most viewed dishes and busy tables. No customer names or numbers are collected.' },
];

export default function LandingPage() {
  usePageTitle('Digital menus for restaurants');
  const { user } = useAuth();
  const isDemo = useApi().mode === 'demo';
  const start = <LinkButton variant="primary" className="hero-cta" to={user ? '/dashboard' : '/signup'}>{user ? 'Open dashboard' : 'Create your menu'}</LinkButton>;
  return (
    <div className="site">
      <DemoBanner />
      <div className="hero">
        <header className="site-top">
          <Brand light />
          <nav aria-label="Main">
            <Link to="/explore">Restaurants</Link>
            {user ? <Link to="/dashboard">Dashboard</Link> : <Link to="/login">Sign in</Link>}
          </nav>
        </header>
        <div className="hero-grid">
          <div className="hero-text">
            <h1>Your menu on every customer’s phone</h1>
            <p>In English and Tamil. Customers scan a sticker, choose their dishes and send you the order on WhatsApp.</p>
            <div className="row">
              {start}
              <Link className="hero-link" to="/explore">Browse restaurants</Link>
              {isDemo && <Link className="hero-link" to="/m/marina-spice?table=T01">See a sample menu</Link>}
            </div>
          </div>
          <div className="hero-table">
            <img src={dosa} alt="" width={1000} height={750} fetchPriority="high" />
            <SamplePhone />
          </div>
        </div>
      </div>
      <main>
        <HomeRestaurants />
        <section className="site-part try-part" aria-labelledby="try-title">
          <div className="part-head">
            <h2 id="try-title">Change it once. Every table sees it.</h2>
            <p>Try it here. This is a sample dish, and nothing is saved.</p>
          </div>
          <TryIt />
        </section>
        <section className="site-part sticker-part" aria-labelledby="sticker-title">
          <div className="part-head">
            <h2 id="sticker-title">Print the sticker once</h2>
            <p>Make one for the restaurant, or one for each table to know where an order comes from. Prices change behind the code, so you never print it again.</p>
          </div>
          <div className="sticker-sample"><QrCard url={`${window.location.origin}/${isDemo ? 'm/marina-spice?table=T01' : ''}`} title={isDemo ? 'Marina Spice Kitchen' : 'SeptaMenu'} subtitle={isDemo ? 'Table T01, sample' : 'Sample sticker'} /></div>
        </section>
        <section className="order-part" aria-labelledby="order-title">
          <div className="site-part">
            <div className="part-head">
              <h2 id="order-title">Orders arrive where you already chat</h2>
              <p>The customer sends the list from their own WhatsApp. You reply to confirm it, as you do today.</p>
            </div>
            <figure className="order-chat"><figcaption>Sample message</figcaption><p>{ORDER}</p></figure>
          </div>
        </section>
        <section className="feast-part" aria-labelledby="feast-title">
          <img src={idli} alt="" width={1000} height={750} loading="lazy" />
          <div>
            <h2 id="feast-title">Weddings and functions too</h2>
            <p>Customers enter the number of members, fill a banana leaf from your dishes and get an approximate quotation. You agree the final price with them.</p>
            {isDemo && <Link to="/m/kaveri-catering">See a sample catering menu</Link>}
          </div>
        </section>
        <section className="site-part" aria-labelledby="more-title">
          <h2 id="more-title">Also in SeptaMenu</h2>
          <dl className="features">{MORE.map((feature) => <div key={feature.title}><dt>{feature.title}</dt><dd>{feature.text}</dd></div>)}</dl>
        </section>
        <section className="start-part" aria-labelledby="start-title">
          <h2 id="start-title">Start with one dish and a price</h2>
          <p>Add Tamil, photos and the rest when you have them.</p>
          {start}
        </section>
      </main>
      <footer className="site-foot"><span>SeptaMenu, Chennai</span><Link to="/explore">Browse restaurants</Link><Link to="/privacy">Privacy</Link></footer>
    </div>
  );
}
