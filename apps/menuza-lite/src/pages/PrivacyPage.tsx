import { Link } from 'react-router';
import { Brand } from '../components/Brand';
import { DemoBanner } from '../components/DemoBanner';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/marketing.css';

export default function PrivacyPage() {
  usePageTitle('Privacy');
  return (
    <><DemoBanner />
    <main className="prose">
      <Link to="/" aria-label="SeptaMenu home"><Brand /></Link>
      <h1>Privacy</h1>
      <h2>When you look at a restaurant’s menu</h2>
      <p>SeptaMenu counts four things so the restaurant can see how its menu is used: the menu was opened, a dish was opened, the language was changed, and the WhatsApp button was tapped. Each record holds the restaurant, the date and time, the language, the dish if there is one, and the table number if you scanned a table’s code.</p>
      <p>These records do not include your name, phone number, location, IP address or anything that identifies your phone. We set no advertising or tracking cookies.</p>
      <p>When a page fails, we record the technical message, the page’s address and the time, so that we can repair it. We do not add who you are, and we remove email addresses and phone numbers from the message.</p>
      <p>Your chosen language, your selected dishes and your note stay in your browser tab until you close it. They are not sent to SeptaMenu.</p>
      <h2>When you order on WhatsApp</h2>
      <p>The button opens WhatsApp with your order written out. You decide whether to send it. The message goes to the restaurant under WhatsApp’s own privacy policy, and SeptaMenu does not receive a copy.</p>
      <h2>When you own a restaurant on SeptaMenu</h2>
      <p>We store your name, your email, your restaurant’s details and your menu. The menu, address, phone and WhatsApp number are public once you publish. If you turn on “Show my restaurant” in Settings, your restaurant’s name, description, address, hours and pictures also appear in our public restaurant list and on our home page. You can turn it off again at any time. The SeptaMenu team can see your name, email, phone and how often your menu is used, to support you. Your email is never shown to customers. When you raise a support ticket, we keep it with our reply; only you and the SeptaMenu team can read it. Passwords are handled by our sign-in provider, Supabase, and are not readable by us.</p>
      <h2>Technical providers</h2>
      <p>The web host and Supabase process connection details, such as IP addresses, to deliver pages and protect the service.</p>
      <p lang="ta"><strong>சுருக்கமாக:</strong> மெனு எத்தனை முறை திறக்கப்பட்டது போன்ற எண்ணிக்கையும், பக்கம் வேலை செய்யாதபோது அதன் தொழில்நுட்பப் பிழையும் மட்டுமே பதிவாகும். உங்கள் பெயரோ தொலைபேசி எண்ணோ பதிவாகாது.</p>
    </main></>
  );
}
