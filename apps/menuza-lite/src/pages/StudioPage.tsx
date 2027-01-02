import { useEffect, useMemo, useState } from 'react';
import { useBusiness } from '../auth/BusinessProvider';
import { PageHeader } from '../components/PageHeader';
import { publicOrigin } from '../config';
import { usePageTitle } from '../hooks/usePageTitle';
import { useApi } from '../services/ApiProvider';
import { TEMPLATES } from '../studio/presets';
import { StudioWorkspace, type AutoFillPreset } from '../studio/StudioWorkspace';
import { DEFAULT_LAYER_STATE, type StudioDesign } from '../studio/types';
import type { CateringPackage, Combo, MenuItem } from '../types';
import { menuPath } from '../utils/links';
import { qrPath } from '../utils/qr';

export default function StudioPage() {
  usePageTitle('Promo studio');
  const api = useApi();
  const { business } = useBusiness();

  const [items, setItems] = useState<MenuItem[]>([]);
  const [combos, setCombos] = useState<Combo[]>([]);
  const [packages, setPackages] = useState<CateringPackage[]>([]);

  useEffect(() => {
    let alive = true;
    void Promise.all([
      api.menu.listItems(business.id).catch(() => [] as MenuItem[]),
      api.menu.listCombos(business.id).catch(() => [] as Combo[]),
      api.menu.listPackages(business.id).catch(() => [] as CateringPackage[]),
    ]).then(([i, c, p]) => {
      if (!alive) return;
      setItems(i);
      setCombos(c);
      setPackages(p);
    });
    return () => { alive = false; };
  }, [api, business.id]);

  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const photoLibrary = useMemo(() => {
    const out: { label: string; url: string }[] = [];
    for (const it of items) {
      if (!it.imagePath) continue;
      const u = api.images.url(it.imagePath);
      if (u) out.push({ label: it.nameEn, url: u });
    }
    if (business.coverPath) {
      const cu = api.images.url(business.coverPath);
      if (cu) out.unshift({ label: 'Cover photo', url: cu });
    }
    return out;
  }, [api, items, business.coverPath]);

  const autoFillPresets = useMemo<AutoFillPreset[]>(() => {
    const list: AutoFillPreset[] = [];
    for (const pkg of packages) {
      const dishes = pkg.itemIds.map((id) => itemMap.get(id)).filter((x): x is MenuItem => Boolean(x));
      list.push({
        id: `pkg-${pkg.id}`,
        group: 'CATERING PACKAGE',
        label: pkg.nameEn,
        badge: 'CATERING PACKAGE',
        headline: pkg.nameEn,
        subtitle: pkg.aboutEn || `Traditional feast menu · Min. ${business.cateringMinGuests || 50} guests`,
        price: `₹${pkg.price} / plate`,
        itemsText: dishes.slice(0, 5).map((d) => `${d.foodType === 'non_veg' ? '* ' : ''}${d.nameEn}${d.nameTa ? ` | ${d.nameTa}` : ''}`).join('\n') || 'Custom dishes available',
        photoUrl: dishes.find((d) => d.imagePath)?.imagePath ? api.images.url(dishes.find((d) => d.imagePath)!.imagePath) : null,
      });
    }
    for (const cb of combos) {
      const dishes = cb.itemIds.map((id) => itemMap.get(id)).filter((x): x is MenuItem => Boolean(x));
      list.push({
        id: `combo-${cb.id}`,
        group: 'COMBO OFFER',
        label: cb.nameEn,
        badge: 'COMBO DEAL',
        headline: cb.nameEn,
        subtitle: 'Special combo value — order fresh on WhatsApp.',
        price: `₹${cb.price}`,
        itemsText: dishes.slice(0, 5).map((d) => `${d.foodType === 'non_veg' ? '* ' : ''}${d.nameEn}${d.nameTa ? ` | ${d.nameTa}` : ''}`).join('\n') || cb.nameEn,
        photoUrl: dishes.find((d) => d.imagePath)?.imagePath ? api.images.url(dishes.find((d) => d.imagePath)!.imagePath) : null,
      });
    }
    if (items.length > 0) {
      list.push({
        id: 'top-dishes',
        group: 'MENU HIGHLIGHTS',
        label: 'Top Dishes Showcase',
        badge: 'TODAY’S SPECIAL',
        headline: 'House Favorites',
        subtitle: 'Freshly prepared and ready to order via QR menu.',
        price: `From ₹${Math.min(...items.map((x) => x.price))}`,
        itemsText: items.slice(0, 5).map((d) => `${d.foodType === 'non_veg' ? '* ' : ''}${d.nameEn}${d.nameTa ? ` | ${d.nameTa}` : ''}`).join('\n'),
        photoUrl: photoLibrary[0]?.url ?? null,
      });
    }
    return list;
  }, [api, business.cateringMinGuests, combos, itemMap, items, packages, photoLibrary]);

  const initialDesign = useMemo<StudioDesign>(() => {
    const base = TEMPLATES[0]!;
    return {
      id: 'initial',
      name: 'Untitled design',
      format: 'square',
      templateId: base.id,
      content: {
        businessName: business.name,
        badge: 'WEEKEND SPECIAL',
        headline: 'Banana Leaf Catering',
        subtitle: business.description || 'Traditional South Indian feast for weddings, receptions & family events.',
        price: '₹450 / plate',
        phone: business.whatsapp || business.phone || '+91 98400 00000',
        location: business.address || `Min. ${business.cateringMinGuests || 50} guests`,
        handle: '',
        itemsText:
          'Sweet Pongal | சர்க்கரைப் பொங்கல்\nMedhu Vada | மெது வடை\nVeg Biryani | வெஜ் பிரியாணி\nGhee Roast | நெய் ரோஸ்ட்\nFilter Coffee | ஃபில்டர் காபி',
        qrUrl: `${publicOrigin()}${menuPath(business.slug)}`,
        photoUrl: null,
        logoUrl: api.images.url(business.logoPath),
        tiers: [
          { name: 'Silver', price: '₹350', note: 'Classic veg feast · 8 dishes' },
          { name: 'Gold', price: '₹500', note: 'Special leaf + sweets · 12 dishes' },
          { name: 'Royal', price: '₹750', note: 'Grand wedding spread · 18+ dishes' },
        ],
      },
      style: {
        palette: { ...base.palette, accent: business.brandColor || base.palette.accent },
        texture: base.texture,
        font: base.font,
        align: 'left',
        headlineSize: 30,
        bodySize: 13,
        letterSpacing: -0.02,
        uppercase: false,
        radius: 20,
        photoOpacity: 0.35,
        photoOverlay: 0.55,
        logoShape: 'rounded',
        logoSize: 36,
        qrStyle: 'badge',
        qrSize: 88,
        priceStyle: 'pill',
        showVegDots: true,
        showBrandFooter: true,
        showCutMarks: false,
      },
      layers: DEFAULT_LAYER_STATE(),
      elements: [],
      updatedAt: Date.now(),
    };
  }, [api, business]);

  return (
    <>
      <PageHeader title="Promo studio">
        Full design studio for posters, WhatsApp statuses, QR visiting cards, rate cards &amp; buffet tent cards — auto-filled from your menu and exportable in 2x HD PNG, JPG &amp; PDF.
      </PageHeader>
      <StudioWorkspace
        scope={`menu_${business.id}`}
        brandLabel="SeptaMenu"
        initialDesign={initialDesign}
        qrPathFn={qrPath}
        autoFillPresets={autoFillPresets}
        photoLibrary={photoLibrary}
      />
    </>
  );
}
