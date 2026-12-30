import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Brand } from '../components/Brand';
import { DemoBanner } from '../components/DemoBanner';
import { Kolam } from '../components/Kolam';
import { SamplePhone } from '../components/SamplePhone';
import '../styles/marketing.css';

export function AuthLayout({ title, intro, children, footer }: { title: string; intro?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="auth">
      <DemoBanner />
      <div className="auth-band"><Kolam className="hero-kolam" /><Link to="/" aria-label="Menuza home"><Brand light /></Link>
        <div className="auth-welcome">
          <p>Your menu on every customer’s phone, in English and Tamil</p>
          <SamplePhone />
        </div>
      </div>
      <main className="auth-card">
        <div><h1>{title}</h1>{intro && <p className="muted">{intro}</p>}</div>
        {children}
        {footer && <div className="auth-foot">{footer}</div>}
      </main>
    </div>
  );
}
