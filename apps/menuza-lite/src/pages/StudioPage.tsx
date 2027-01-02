import { useMemo, useRef, useState } from 'react';
import { useBusiness } from '../auth/BusinessProvider';
import { Button } from '../components/Button';
import { PageHeader } from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { publicOrigin } from '../config';
import { usePageTitle } from '../hooks/usePageTitle';
import { menuPath } from '../utils/links';
import { qrPath } from '../utils/qr';

type CategoryId = 'promo' | 'story' | 'card' | 'brochure' | 'event';

interface TemplateOption {
  id: string;
  name: string;
  swatch: string;
  accent: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  border: string;
  badgeBg: string;
  badgeInk: string;
}

const CATEGORIES: { id: CategoryId; label: string; size: string; hint: string }[] = [
  { id: 'promo', label: 'Promo Post', size: '1:1 Square', hint: 'Offers, combos & catering packages for Instagram / WhatsApp' },
  { id: 'story', label: 'Status / Story', size: '9:16 Vertical', hint: 'Weekend specials, festival menus & open booking dates' },
  { id: 'card', label: 'Visiting Card', size: 'Front & Back', hint: 'Print-ready business card with your scannable QR code' },
  { id: 'brochure', label: 'Brochure / Rate Card', size: 'A5 / A4 Print', hint: 'Compare Silver, Gold & Royal packages or menu highlights' },
  { id: 'event', label: 'Event & Buffet Kit', size: 'Print / Share', hint: 'Wedding feast menu, buffet tent cards & booking confirmation' },
];

const TEMPLATES: Record<CategoryId, TemplateOption[]> = {
  promo: [
    { id: 'peach', name: 'Warm Peach', swatch: '#ea580c', accent: '#ea580c', bg: 'linear-gradient(155deg,#fff9f5 0%,#fff1e6 55%,#ffe0cb 100%)', surface: '#ffffff', ink: '#1f1d1b', muted: '#5a4d46', border: '#eed6c8', badgeBg: '#1f1d1b', badgeInk: '#fff9f5' },
    { id: 'leaf', name: 'Banana Leaf', swatch: '#0c8a78', accent: '#e0bd74', bg: 'radial-gradient(circle at 80% 18%,#16534a 0%,#0d2e29 60%,#071b18 100%)', surface: 'rgba(255,255,255,0.08)', ink: '#f2fbf8', muted: '#b7ddd4', border: 'rgba(224,189,116,0.38)', badgeBg: '#e0bd74', badgeInk: '#1f1d1b' },
    { id: 'midnight', name: 'Midnight Gold', swatch: '#1f1d1b', accent: '#fb9a5c', bg: 'linear-gradient(155deg,#2b2320 0%,#151210 100%)', surface: 'rgba(255,249,245,0.07)', ink: '#fff9f5', muted: '#c7b8ae', border: 'rgba(251,154,92,0.35)', badgeBg: '#ea580c', badgeInk: '#fff9f5' },
  ],
  story: [
    { id: 'festive', name: 'Festive Gold', swatch: '#c99a2e', accent: '#8a6a1c', bg: 'linear-gradient(170deg,#fffaf0 0%,#faf0d2 60%,#f3e1a9 100%)', surface: '#ffffff', ink: '#241d0f', muted: '#695632', border: '#e5cf94', badgeBg: '#8a6a1c', badgeInk: '#ffffff' },
    { id: 'cream', name: 'Minimal Cream', swatch: '#ea580c', accent: '#ea580c', bg: 'linear-gradient(170deg,#fff9f5 0%,#fff3eb 100%)', surface: '#ffffff', ink: '#1f1d1b', muted: '#5a4d46', border: '#eed6c8', badgeBg: '#ea580c', badgeInk: '#ffffff' },
    { id: 'wine', name: 'Royal Wine', swatch: '#3a0b16', accent: '#e0bd74', bg: 'linear-gradient(170deg,#4c1120 0%,#26070f 100%)', surface: 'rgba(255,255,255,0.08)', ink: '#fff5f7', muted: '#dfc3cb', border: 'rgba(224,189,116,0.38)', badgeBg: '#e0bd74', badgeInk: '#26070f' },
  ],
  card: [
    { id: 'split', name: 'Classic Split', swatch: '#1f1d1b', accent: '#ea580c', bg: '#1f1d1b', surface: '#fff9f5', ink: '#fff9f5', muted: '#c7b8ae', border: '#eed6c8', badgeBg: '#ea580c', badgeInk: '#fff9f5' },
    { id: 'light', name: 'Executive Light', swatch: '#eed6c8', accent: '#c74a09', bg: '#fff9f5', surface: '#fff3eb', ink: '#1f1d1b', muted: '#5a4d46', border: '#eed6c8', badgeBg: '#1f1d1b', badgeInk: '#fff9f5' },
    { id: 'royal', name: 'Royal Emerald', swatch: '#0d2e29', accent: '#e0bd74', bg: '#0d2e29', surface: '#faf3e1', ink: '#f2fbf8', muted: '#b7ddd4', border: '#e0bd74', badgeBg: '#e0bd74', badgeInk: '#0d2e29' },
  ],
  brochure: [
    { id: 'tiers', name: '3-Tier Packages', swatch: '#8a6a1c', accent: '#ea580c', bg: '#fff9f5', surface: '#ffffff', ink: '#1f1d1b', muted: '#5a4d46', border: '#eed6c8', badgeBg: '#ea580c', badgeInk: '#ffffff' },
    { id: 'grid', name: 'Menu Highlights', swatch: '#3a0b16', accent: '#3a0b16', bg: '#fff5f2', surface: '#ffffff', ink: '#1f1d1b', muted: '#5a4d46', border: '#ecd4ce', badgeBg: '#3a0b16', badgeInk: '#ffffff' },
    { id: 'banquet', name: 'Banquet Poster', swatch: '#1f1d1b', accent: '#e0bd74', bg: 'linear-gradient(155deg,#241c18 0%,#14100e 100%)', surface: 'rgba(255,255,255,0.08)', ink: '#fff9f5', muted: '#cbbcb2', border: 'rgba(224,189,116,0.35)', badgeBg: '#e0bd74', badgeInk: '#1f1d1b' },
  ],
  event: [
    { id: 'feast', name: 'Wedding Feast Menu', swatch: '#c99a2e', accent: '#8a6a1c', bg: 'linear-gradient(160deg,#fffaf0 0%,#fdf3da 100%)', surface: '#ffffff', ink: '#241d0f', muted: '#695632', border: '#e2c985', badgeBg: '#8a6a1c', badgeInk: '#ffffff' },
    { id: 'tents', name: 'Buffet Tent Cards', swatch: '#166534', accent: '#166534', bg: '#fff9f5', surface: '#ffffff', ink: '#1f1d1b', muted: '#5a4d46', border: '#eed6c8', badgeBg: '#166534', badgeInk: '#ffffff' },
    { id: 'slip', name: 'Booking Confirmed', swatch: '#ea580c', accent: '#ea580c', bg: '#fff9f5', surface: '#fff3eb', ink: '#1f1d1b', muted: '#5a4d46', border: '#eed6c8', badgeBg: '#166534', badgeInk: '#ffffff' },
  ],
};

function QrBox({ url, size = 104, bg = '#fff', fg = '#1f1d1b' }: { url: string; size?: number; bg?: string; fg?: string }) {
  const { size: vb, path } = useMemo(() => qrPath(url), [url]);
  return (
    <div style={{ background: bg, padding: 6, borderRadius: 10, display: 'inline-flex', border: '1px solid rgba(0,0,0,0.08)' }}>
      <svg viewBox={`0 0 ${vb} ${vb}`} width={size} height={size} role="img" aria-label="Scannable QR code">
        <rect width={vb} height={vb} fill={bg} />
        <path d={path} fill={fg} />
      </svg>
    </div>
  );
}

export default function StudioPage() {
  usePageTitle('Promo studio');
  const notify = useToast();
  const { business } = useBusiness();
  const printRef = useRef<HTMLDivElement>(null);

  const [category, setCategory] = useState<CategoryId>('promo');
  const [templateIdx, setTemplateIdx] = useState<Record<CategoryId, number>>({ promo: 0, story: 0, card: 0, brochure: 0, event: 0 });

  const [badge, setBadge] = useState('WEEKEND SPECIAL');
  const [headline, setHeadline] = useState('Banana Leaf Catering');
  const [subtitle, setSubtitle] = useState('Traditional South Indian feast for weddings, receptions & family events.');
  const [price, setPrice] = useState('₹450 / plate');
  const [phone, setPhone] = useState(business.whatsapp || '+91 98400 00000');
  const [area, setArea] = useState('Chennai · Min. 50 guests');
  const [itemsText, setItemsText] = useState(
    'Sweet Pongal | சர்க்கரைப் பொங்கல்\nMedhu Vada | மெது வடை\nVeg Biryani | வெஜ் பிரியாணி\nGhee Roast | நெய் ரோஸ்ட்\nFilter Coffee | ஃபில்டர் காபி',
  );
  const [showQr, setShowQr] = useState(true);
  const [showBrand, setShowBrand] = useState(true);

  const activeTemplate: TemplateOption = TEMPLATES[category][templateIdx[category]] ?? TEMPLATES[category][0]!;
  const publicUrl = `${publicOrigin()}${menuPath(business.slug)}`;
  const items = itemsText.split('\n').map((s) => s.trim()).filter(Boolean);

  const printDesign = () => {
    window.print();
  };

  const copyShareText = async () => {
    const text = `${headline} — ${price}\n${subtitle}\n\n${items.slice(0, 4).map((i) => `• ${i}`).join('\n')}\n\nOrder / Quote: ${publicUrl}\nWhatsApp: ${phone}`;
    try {
      await navigator.clipboard.writeText(text);
      notify('WhatsApp caption copied.');
    } catch {
      notify('Could not copy automatically.', 'error');
    }
  };

  const selectCategory = (id: CategoryId) => {
    setCategory(id);
    if (id === 'story') setBadge('NOW BOOKING 2027');
    if (id === 'promo') setBadge('WEEKEND SPECIAL');
    if (id === 'card') setBadge('CATERING & MENU');
    if (id === 'brochure') setBadge('PACKAGE RATE CARD');
    if (id === 'event') setBadge('WEDDING FEAST');
  };

  return (
    <>
      <style>{`
        .studio-tabs { display: flex; flex-wrap: wrap; gap: 8px; }
        .studio-layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; align-items: start; }
        @media (min-width: 960px) { .studio-layout { grid-template-columns: minmax(0, 1fr) 360px; } }
        .studio-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .studio-toggles { display: flex; flex-wrap: wrap; gap: 16px; font-size: 13px; font-weight: 600; }
        .studio-meta { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
        .studio-pills { display: flex; flex-wrap: wrap; gap: 6px; }
        @media print {
          body * { visibility: hidden !important; }
          #studio-print-area, #studio-print-area * { visibility: visible !important; }
          #studio-print-area { position: fixed !important; left: 0; top: 0; width: 100%; display: flex; justify-content: center; padding: 16px; background: #fff !important; }
        }
      `}</style>
      <PageHeader title="Promo studio">
        Create posters, WhatsApp statuses, visiting cards with QR, brochures, and buffet tent cards — auto-filled with your menu link.
      </PageHeader>

      <div className="stack">
        {/* Category selector */}
        <div className="studio-tabs" role="tablist" aria-label="Studio formats">
          {CATEGORIES.map((c) => {
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectCategory(c.id)}
                style={{
                  padding: '9px 14px',
                  borderRadius: 12,
                  border: active ? '1.5px solid var(--brand, #c74a09)' : '1px solid rgba(0,0,0,0.12)',
                  background: active ? '#1f1d1b' : '#fff',
                  color: active ? '#fff9f5' : '#1f1d1b',
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span>{c.label}</span>
                <span style={{ opacity: 0.7, fontWeight: 500, fontSize: 11 }}>{c.size}</span>
              </button>
            );
          })}
        </div>

        <div className="studio-layout">
          {/* Live Preview */}
          <div className="card stack" style={{ background: '#f5efe9', padding: 20 }}>
            <div className="studio-meta">
              <div style={{ fontSize: 12, fontWeight: 700, color: '#5a4d46' }}>
                {CATEGORIES.find((c) => c.id === category)?.hint}
              </div>
              <div className="studio-pills">
                {TEMPLATES[category].map((t, idx) => {
                  const active = templateIdx[category] === idx;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTemplateIdx((prev) => ({ ...prev, [category]: idx }))}
                      style={{
                        padding: '5px 10px',
                        borderRadius: 99,
                        border: active ? '2px solid #1f1d1b' : '1px solid #d9bfae',
                        background: '#fff',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <span style={{ width: 10, height: 10, borderRadius: 99, background: t.swatch, display: 'inline-block' }} />
                      {t.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div id="studio-print-area" ref={printRef} style={{ display: 'flex', justifyContent: 'center', padding: '12px 0' }}>
              {category === 'promo' && (
                <div style={{
                  width: '100%', maxWidth: 460, aspectRatio: '1 / 1', borderRadius: 20, padding: 28,
                  background: activeTemplate.bg, color: activeTemplate.ink, border: `1px solid ${activeTemplate.border}`,
                  display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 20px 44px -18px rgba(31,29,27,0.32)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 800, fontSize: 15 }}>{business.name}</span>
                    <span style={{ padding: '4px 10px', borderRadius: 99, fontSize: 10, fontWeight: 800, letterSpacing: '0.06em', background: activeTemplate.badgeBg, color: activeTemplate.badgeInk }}>{badge}</span>
                  </div>
                  <div style={{ display: 'grid', gap: 10 }}>
                    <div style={{ fontSize: 30, fontWeight: 900, lineHeight: 1.06, letterSpacing: '-0.03em' }}>{headline}</div>
                    <div style={{ fontSize: 13, color: activeTemplate.muted, lineHeight: 1.45 }}>{subtitle}</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'end', marginTop: 4 }}>
                      <div style={{ display: 'grid', gap: 5 }}>
                        {items.slice(0, 4).map((it, i) => (
                          <div key={i} style={{ fontSize: 12, fontWeight: 600, padding: '5px 9px', borderRadius: 8, background: activeTemplate.surface, border: `1px solid ${activeTemplate.border}` }}>
                            {it}
                          </div>
                        ))}
                      </div>
                      {showQr && <QrBox url={publicUrl} size={92} />}
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: `1px solid ${activeTemplate.border}`, paddingTop: 10 }}>
                    <span style={{ fontWeight: 900, fontSize: 19, color: activeTemplate.accent }}>{price}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: activeTemplate.muted }}>
                      {phone}{showBrand ? ' · SeptaMenu' : ''}
                    </span>
                  </div>
                </div>
              )}

              {category === 'story' && (
                <div style={{
                  width: '100%', maxWidth: 320, aspectRatio: '9 / 16', borderRadius: 24, padding: 26,
                  background: activeTemplate.bg, color: activeTemplate.ink, border: `1px solid ${activeTemplate.border}`,
                  display: 'flex', flexDirection: 'column', justifyContent: 'space-between', textAlign: 'center',
                  boxShadow: '0 22px 44px -16px rgba(31,29,27,0.35)',
                }}>
                  <div style={{ display: 'grid', gap: 8, justifyItems: 'center' }}>
                    <span style={{ padding: '4px 12px', borderRadius: 99, fontSize: 10, fontWeight: 800, letterSpacing: '0.08em', background: activeTemplate.badgeBg, color: activeTemplate.badgeInk }}>{badge}</span>
                    <div style={{ fontWeight: 800, fontSize: 14, opacity: 0.9 }}>{business.name}</div>
                  </div>
                  <div style={{ display: 'grid', gap: 12 }}>
                    <div style={{ fontSize: 28, fontWeight: 900, lineHeight: 1.06, letterSpacing: '-0.03em' }}>{headline}</div>
                    <div style={{ fontSize: 13, color: activeTemplate.muted, lineHeight: 1.45 }}>{subtitle}</div>
                    <div style={{ display: 'inline-block', margin: '4px auto', padding: '10px 20px', borderRadius: 99, background: activeTemplate.badgeBg, color: activeTemplate.badgeInk, fontWeight: 900, fontSize: 18 }}>
                      {price}
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: activeTemplate.muted }}>{area}</div>
                  </div>
                  <div style={{ display: 'grid', gap: 8, justifyItems: 'center' }}>
                    {showQr && <QrBox url={publicUrl} size={104} />}
                    <div style={{ fontSize: 12, fontWeight: 700 }}>WhatsApp: {phone}</div>
                    {showBrand && <div style={{ fontSize: 10, color: activeTemplate.muted }}>Powered by SeptaMenu</div>}
                  </div>
                </div>
              )}

              {category === 'card' && (
                <div style={{ display: 'grid', gap: 16, width: '100%', maxWidth: 460 }}>
                  {/* Front */}
                  <div style={{
                    aspectRatio: '1.75 / 1', borderRadius: 14, padding: 24,
                    background: activeTemplate.bg, color: activeTemplate.ink, border: `1px solid ${activeTemplate.border}`,
                    display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 14px 30px -14px rgba(0,0,0,0.35)',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', color: activeTemplate.accent }}>{badge}</span>
                      <span style={{ fontSize: 10, color: activeTemplate.muted }}>{area}</span>
                    </div>
                    <div>
                      <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: '-0.02em' }}>{business.name}</div>
                      <div style={{ fontSize: 12, color: activeTemplate.muted, marginTop: 4 }}>{headline}</div>
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: activeTemplate.accent }}>{phone}</div>
                  </div>
                  {/* Back with QR */}
                  <div style={{
                    aspectRatio: '1.75 / 1', borderRadius: 14, padding: 20,
                    background: activeTemplate.surface, color: '#1f1d1b', border: `1px solid ${activeTemplate.border}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 18, boxShadow: '0 14px 30px -14px rgba(0,0,0,0.2)',
                  }}>
                    <div style={{ display: 'grid', gap: 6 }}>
                      <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', color: activeTemplate.accent }}>SCAN FOR MENU &amp; QUOTES</div>
                      <div style={{ fontSize: 18, fontWeight: 900, lineHeight: 1.15 }}>{business.name}</div>
                      <div style={{ fontSize: 12, color: '#5a4d46' }}>{subtitle.slice(0, 72)}</div>
                      <div style={{ fontSize: 11, fontWeight: 700, marginTop: 4 }}>{phone}</div>
                    </div>
                    {showQr && <QrBox url={publicUrl} size={112} />}
                  </div>
                </div>
              )}

              {category === 'brochure' && (
                <div style={{
                  width: '100%', maxWidth: 480, borderRadius: 18, padding: 24,
                  background: activeTemplate.bg, color: activeTemplate.ink, border: `1px solid ${activeTemplate.border}`,
                  display: 'grid', gap: 16, boxShadow: '0 18px 36px -16px rgba(0,0,0,0.25)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${activeTemplate.border}`, paddingBottom: 12 }}>
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.09em', color: activeTemplate.accent }}>{badge}</div>
                      <div style={{ fontSize: 22, fontWeight: 900, marginTop: 2 }}>{business.name}</div>
                    </div>
                    {showQr && <QrBox url={publicUrl} size={68} />}
                  </div>
                  {activeTemplate.id === 'tiers' ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                      {[
                        { name: 'Silver', rate: '₹350', desc: 'Classic veg feast · 8 dishes' },
                        { name: 'Gold', rate: '₹500', desc: 'Special leaf + sweets · 12 dishes' },
                        { name: 'Royal', rate: '₹750', desc: 'Grand wedding spread · 18+ dishes' },
                      ].map((tier, i) => (
                        <div key={tier.name} style={{ padding: 12, borderRadius: 12, background: activeTemplate.surface, border: i === 1 ? `2px solid ${activeTemplate.accent}` : `1px solid ${activeTemplate.border}`, display: 'grid', gap: 4 }}>
                          <div style={{ fontSize: 11, fontWeight: 800, color: activeTemplate.accent }}>{tier.name.toUpperCase()}</div>
                          <div style={{ fontSize: 20, fontWeight: 900 }}>{tier.rate}</div>
                          <div style={{ fontSize: 10, color: activeTemplate.muted, lineHeight: 1.35 }}>{tier.desc}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      {items.map((it, i) => (
                        <div key={i} style={{ padding: '8px 10px', borderRadius: 10, background: activeTemplate.surface, border: `1px solid ${activeTemplate.border}`, fontSize: 12, fontWeight: 600 }}>
                          {it}
                        </div>
                      ))}
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, fontWeight: 700, paddingTop: 10, borderTop: `1px solid ${activeTemplate.border}` }}>
                    <span>{area}</span>
                    <span style={{ color: activeTemplate.accent }}>Call / WhatsApp: {phone}</span>
                  </div>
                </div>
              )}

              {category === 'event' && activeTemplate.id === 'tents' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, width: '100%', maxWidth: 480 }}>
                  {items.slice(0, 4).map((it, i) => {
                    const [en, ta] = it.split('|').map((s) => s.trim());
                    return (
                      <div key={i} style={{ background: '#fff', border: '1.5px solid #e2c985', borderRadius: 12, padding: 14, textAlign: 'center', display: 'grid', gap: 6, boxShadow: '0 8px 20px -12px rgba(0,0,0,0.18)' }}>
                        <div style={{ borderBottom: '1px dashed #d9bfae', paddingBottom: 4, fontSize: 9, fontWeight: 700, color: '#8a6a1c', letterSpacing: '0.1em' }}>FOLD HERE</div>
                        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                          <span style={{ width: 10, height: 10, border: '1.5px solid #166534', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                            <span style={{ width: 5, height: 5, borderRadius: 99, background: '#166534' }} />
                          </span>
                          <strong style={{ fontSize: 14, color: '#1f1d1b' }}>{en}</strong>
                        </div>
                        {ta && <div style={{ fontSize: 12, color: '#5a4d46' }}>{ta}</div>}
                        <div style={{ fontSize: 9, color: '#8a6a1c', fontWeight: 700 }}>{business.name}</div>
                      </div>
                    );
                  })}
                </div>
              )}

              {category === 'event' && activeTemplate.id !== 'tents' && (
                <div style={{
                  width: '100%', maxWidth: 420, borderRadius: 18, padding: 26,
                  background: activeTemplate.bg, color: activeTemplate.ink, border: `2px solid ${activeTemplate.border}`,
                  textAlign: 'center', display: 'grid', gap: 14, boxShadow: '0 18px 36px -16px rgba(0,0,0,0.22)',
                }}>
                  <span style={{ margin: '0 auto', padding: '4px 12px', borderRadius: 99, fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', background: activeTemplate.badgeBg, color: activeTemplate.badgeInk }}>
                    {activeTemplate.id === 'slip' ? 'BOOKING CONFIRMED' : badge}
                  </span>
                  <div>
                    <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: '-0.02em' }}>{headline}</div>
                    <div style={{ fontSize: 12, color: activeTemplate.muted, marginTop: 4 }}>{area}</div>
                  </div>
                  <div style={{ display: 'grid', gap: 6, borderTop: `1px solid ${activeTemplate.border}`, borderBottom: `1px solid ${activeTemplate.border}`, padding: '12px 0' }}>
                    {items.map((it, i) => (
                      <div key={i} style={{ fontSize: 13, fontWeight: 600 }}>{it}</div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ fontSize: 10, color: activeTemplate.muted, fontWeight: 700 }}>RATE / PACKAGE</div>
                      <div style={{ fontSize: 18, fontWeight: 900, color: activeTemplate.accent }}>{price}</div>
                    </div>
                    {showQr && <QrBox url={publicUrl} size={64} />}
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: activeTemplate.muted }}>{business.name} · {phone}</div>
                </div>
              )}
            </div>

            <div className="row" style={{ justifyContent: 'center' }}>
              <Button variant="primary" onClick={printDesign}>Print / Save as PDF</Button>
              <Button onClick={() => void copyShareText()}>Copy WhatsApp Caption</Button>
            </div>
          </div>

          {/* Controls */}
          <div className="card stack">
            <h2 style={{ fontSize: 16, fontWeight: 800 }}>Customize details</h2>
            <label className="field"><span>Badge / Top label</span><input className="input" value={badge} onChange={(e) => setBadge(e.target.value)} /></label>
            <label className="field"><span>Headline / Package name</span><input className="input" value={headline} onChange={(e) => setHeadline(e.target.value)} /></label>
            <label className="field"><span>Short description</span><textarea className="input" rows={2} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} /></label>
            <div className="studio-row-2">
              <label className="field"><span>Offer / Rate</span><input className="input" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
              <label className="field"><span>WhatsApp / Phone</span><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
            </div>
            <label className="field"><span>Location / Dates / Guest note</span><input className="input" value={area} onChange={(e) => setArea(e.target.value)} /></label>
            <label className="field">
              <span>Dishes / Highlights (use | for Tamil)</span>
              <textarea className="input" rows={4} value={itemsText} onChange={(e) => setItemsText(e.target.value)} />
            </label>
            <div className="studio-toggles">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={showQr} onChange={(e) => setShowQr(e.target.checked)} /> Include QR code
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={showBrand} onChange={(e) => setShowBrand(e.target.checked)} /> Powered-by badge
              </label>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
