import { useCallback, useEffect, useRef, useState } from 'react';
import { toJpeg, toPng } from 'html-to-image';
import { Button } from '../components/Button';
import { useToast } from '../components/Toast';
import { FORMATS, TEMPLATES } from './presets';
import { loadBrandKit, loadSavedDesigns, persistBrandKit, persistSavedDesigns } from './storage';
import { StudioCanvas } from './StudioCanvas';
import {
  ALL_LAYERS,
  DEFAULT_LAYER_STATE,
  type BrandKit,
  type FontPairing,
  type LayerId,
  type LogoShape,
  type PriceStyle,
  type QrStyle,
  type StudioDesign,
  type StudioFormat,
  type TextAlign,
  type TextureKind,
} from './types';

export interface AutoFillPreset {
  id: string;
  group: string;
  label: string;
  badge: string;
  headline: string;
  subtitle: string;
  price: string;
  itemsText: string;
  photoUrl?: string | null;
}

interface WorkspaceProps {
  scope: string;
  brandLabel: string;
  initialDesign: StudioDesign;
  qrPathFn: (url: string) => { size: number; path: string };
  autoFillPresets: AutoFillPreset[];
  photoLibrary: { label: string; url: string }[];
}

type InspectorTab = 'data' | 'templates' | 'style' | 'type' | 'media' | 'layers' | 'saved';

const TABS: { id: InspectorTab; label: string }[] = [
  { id: 'data', label: 'Data' },
  { id: 'templates', label: 'Templates' },
  { id: 'style', label: 'Style' },
  { id: 'type', label: 'Type' },
  { id: 'media', label: 'Media & QR' },
  { id: 'layers', label: 'Layers' },
  { id: 'saved', label: 'Saved' },
];

export function StudioWorkspace({
  scope,
  brandLabel,
  initialDesign,
  qrPathFn,
  autoFillPresets,
  photoLibrary,
}: WorkspaceProps) {
  const notify = useToast();
  const exportRef = useRef<HTMLDivElement>(null);

  const [design, setDesign] = useState<StudioDesign>(initialDesign);
  const [past, setPast] = useState<StudioDesign[]>([]);
  const [future, setFuture] = useState<StudioDesign[]>([]);
  const [tab, setTab] = useState<InspectorTab>('data');
  const [selectedLayer, setSelectedLayer] = useState<LayerId | null>(null);
  const [dragEnabled, setDragEnabled] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [exporting, setExporting] = useState<'png' | 'jpg' | null>(null);
  const [draftName, setDraftName] = useState('');
  const [savedDesigns, setSavedDesigns] = useState<StudioDesign[]>(() => loadSavedDesigns(scope));
  const [brandKit, setBrandKit] = useState<BrandKit | null>(() => loadBrandKit(scope));

  const commit = useCallback((updater: (prev: StudioDesign) => StudioDesign) => {
    setDesign((prev) => {
      const next = updater(prev);
      setPast((p) => [...p.slice(-24), { ...prev, updatedAt: Date.now() }]);
      setFuture([]);
      return { ...next, updatedAt: Date.now() };
    });
  }, []);

  const undo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1]!;
      setFuture((f) => [design, ...f.slice(0, 24)]);
      setDesign(previous);
      return p.slice(0, -1);
    });
  }, [design]);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0]!;
      setPast((p) => [...p.slice(-24), design]);
      setDesign(next);
      return f.slice(1);
    });
  }, [design]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  const updateContent = (patch: Partial<StudioDesign['content']>) => commit((d) => ({ ...d, content: { ...d.content, ...patch } }));
  const updateStyle = (patch: Partial<StudioDesign['style']>) => commit((d) => ({ ...d, style: { ...d.style, ...patch } }));
  const updatePalette = (patch: Partial<StudioDesign['style']['palette']>) =>
    commit((d) => ({ ...d, style: { ...d.style, palette: { ...d.style.palette, ...patch } } }));

  const applyTemplate = (tplId: string) => {
    const tpl = TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    commit((d) => ({
      ...d,
      templateId: tpl.id,
      style: { ...d.style, palette: { ...tpl.palette }, texture: tpl.texture, font: tpl.font },
    }));
  };

  const applyAutoFill = (p: AutoFillPreset) => {
    commit((d) => ({
      ...d,
      content: {
        ...d.content,
        badge: p.badge,
        headline: p.headline,
        subtitle: p.subtitle,
        price: p.price,
        itemsText: p.itemsText,
        photoUrl: p.photoUrl ?? d.content.photoUrl,
      },
    }));
    notify(`Auto-filled "${p.label}".`);
  };

  const handleFileUpload = (field: 'photoUrl' | 'logoUrl', file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') updateContent({ [field]: reader.result });
    };
    reader.readAsDataURL(file);
  };

  const downloadImage = async (kind: 'png' | 'jpg') => {
    const node = exportRef.current;
    if (!node) return;
    setSelectedLayer(null);
    setExporting(kind);
    try {
      await new Promise((r) => setTimeout(r, 60));
      const opts = { pixelRatio: 2, cacheBust: true, backgroundColor: kind === 'jpg' ? '#ffffff' : undefined };
      const dataUrl = kind === 'png' ? await toPng(node, opts) : await toJpeg(node, { ...opts, quality: 0.94 });
      const link = document.createElement('a');
      link.download = `${design.content.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'promo'}-${design.format}.${kind}`;
      link.href = dataUrl;
      link.click();
      notify(`${kind.toUpperCase()} downloaded (2x HD).`);
    } catch {
      notify('Could not export image. Try removing external photos or using Print / PDF.', 'error');
    } finally {
      setExporting(null);
    }
  };

  const copyCaption = async () => {
    const lines = design.content.itemsText.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 5);
    const text = `${design.content.headline}${design.content.price ? ` — ${design.content.price}` : ''}\n${design.content.subtitle}\n\n${lines.map((l) => `• ${l.replace(/^\*\s*/, '')}`).join('\n')}\n\n${design.content.qrUrl}\nWhatsApp: ${design.content.phone}`;
    try {
      await navigator.clipboard.writeText(text);
      notify('WhatsApp caption copied.');
    } catch {
      notify('Could not copy caption.', 'error');
    }
  };

  const saveDraft = () => {
    const name = draftName.trim() || `${design.content.headline.slice(0, 22)} (${design.format})`;
    const entry: StudioDesign = { ...design, id: `d_${Date.now()}`, name, updatedAt: Date.now() };
    const next = [entry, ...savedDesigns];
    setSavedDesigns(next);
    persistSavedDesigns(scope, next);
    setDraftName('');
    notify(`Saved "${name}".`);
  };

  const deleteDraft = (id: string) => {
    const next = savedDesigns.filter((d) => d.id !== id);
    setSavedDesigns(next);
    persistSavedDesigns(scope, next);
  };

  const saveBrandKit = () => {
    const kit: BrandKit = {
      businessName: design.content.businessName,
      phone: design.content.phone,
      location: design.content.location,
      handle: design.content.handle,
      logoUrl: design.content.logoUrl,
      accent: design.style.palette.accent,
      bg1: design.style.palette.bg1,
      bg2: design.style.palette.bg2,
      ink: design.style.palette.ink,
      font: design.style.font,
    };
    setBrandKit(kit);
    persistBrandKit(scope, kit);
    notify('Brand Kit saved for future designs.');
  };

  const applyBrandKit = () => {
    if (!brandKit) return;
    commit((d) => ({
      ...d,
      content: {
        ...d.content,
        businessName: brandKit.businessName,
        phone: brandKit.phone,
        location: brandKit.location,
        handle: brandKit.handle,
        logoUrl: brandKit.logoUrl,
      },
      style: {
        ...d.style,
        font: brandKit.font,
        palette: { ...d.style.palette, accent: brandKit.accent, bg1: brandKit.bg1, bg2: brandKit.bg2, ink: brandKit.ink },
      },
    }));
    notify('Brand Kit applied.');
  };

  const setLayerField = (id: LayerId, patch: Partial<StudioDesign['layers'][LayerId]>) =>
    commit((d) => ({ ...d, layers: { ...d.layers, [id]: { ...d.layers[id], ...patch } } }));

  const activeFormat = FORMATS.find((f) => f.id === design.format) ?? FORMATS[0]!;

  return (
    <>
      <style>{`
        .pro-studio { display: grid; gap: 14px; }
        .pro-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; background: #fff; border: 1px solid #e6d7cb; border-radius: 14px; padding: 10px 12px; }
        .pro-formats { display: flex; flex-wrap: wrap; gap: 6px; }
        .pro-fmt-btn { padding: 6px 11px; border-radius: 10px; border: 1px solid #e6d7cb; background: #fff; color: #1f1d1b; font-size: 12px; font-weight: 700; cursor: pointer; }
        .pro-fmt-btn.is-on { background: #1f1d1b; color: #fff9f5; border-color: #1f1d1b; }
        .pro-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        .pro-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: start; }
        @media (min-width: 980px) { .pro-grid { grid-template-columns: 350px minmax(0, 1fr); } }
        .pro-panel { background: #fff; border: 1px solid #e6d7cb; border-radius: 16px; overflow: hidden; }
        .pro-tabs { display: flex; flex-wrap: wrap; gap: 4px; padding: 8px; background: #faf3ec; border-bottom: 1px solid #e6d7cb; }
        .pro-tab { padding: 6px 9px; border-radius: 8px; border: 0; background: transparent; color: #5a4d46; font-size: 11.5px; font-weight: 700; cursor: pointer; }
        .pro-tab.is-on { background: #1f1d1b; color: #fff9f5; }
        .pro-body { padding: 14px; display: grid; gap: 11px; max-height: 640px; overflow-y: auto; }
        .pro-field { display: grid; gap: 4px; font-size: 12px; font-weight: 700; color: #3a302b; }
        .pro-input { width: 100%; border: 1px solid #d9bfae; border-radius: 9px; padding: 7px 10px; font-size: 13px; background: #fffcf9; color: #1f1d1b; }
        .pro-row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .pro-row3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
        .pro-chip { padding: 7px 10px; border-radius: 10px; border: 1px solid #e6d7cb; background: #fff; font-size: 11.5px; font-weight: 700; cursor: pointer; text-align: left; }
        .pro-chip:hover { border-color: #ea580c; background: #fff9f5; }
        .pro-stage { background: #eee6de; border: 1px solid #dfd3c8; border-radius: 16px; padding: 18px; display: grid; gap: 12px; }
        .pro-stage-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; color: #5a4d46; font-weight: 600; }
        .pro-canvas-wrap { display: flex; justify-content: center; align-items: center; min-height: 440px; overflow: auto; padding: 12px 4px; }
        .pro-tpl { border: 1.5px solid #e6d7cb; border-radius: 12px; padding: 8px; background: #fff; cursor: pointer; display: grid; gap: 5px; text-align: left; }
        .pro-tpl.is-on { border-color: #1f1d1b; box-shadow: 0 0 0 2px rgba(234,88,12,0.28); }
        .pro-layer { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 7px 9px; border-radius: 9px; border: 1px solid #e6d7cb; font-size: 12px; background: #fff; }
        .pro-layer.is-on { border-color: #ea580c; background: #fff5ee; }
        .pro-mini { border: 1px solid #d9bfae; background: #fff; border-radius: 7px; padding: 3px 7px; font-size: 11px; font-weight: 700; cursor: pointer; }
        .pro-color { width: 100%; height: 32px; border: 1px solid #d9bfae; border-radius: 8px; padding: 2px; background: #fff; cursor: pointer; }
        @media print {
          body * { visibility: hidden !important; }
          #pro-print-target, #pro-print-target * { visibility: visible !important; }
          #pro-print-target { position: fixed !important; left: 0; top: 0; width: 100%; display: flex; justify-content: center; padding: 16px; background: #fff !important; }
        }
      `}</style>

      <div className="pro-studio">
        {/* Top Toolbar */}
        <div className="pro-toolbar">
          <div className="pro-formats" role="tablist" aria-label="Canvas format">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`pro-fmt-btn ${design.format === f.id ? 'is-on' : ''}`}
                onClick={() => commit((d) => ({ ...d, format: f.id as StudioFormat }))}
                title={f.hint}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="pro-actions">
            <button type="button" className="pro-mini" disabled={past.length === 0} onClick={undo} title="Undo (Ctrl+Z)">Undo</button>
            <button type="button" className="pro-mini" disabled={future.length === 0} onClick={redo} title="Redo (Ctrl+Y)">Redo</button>
            <select
              className="pro-mini"
              aria-label="Zoom"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            >
              <option value={0.75}>75%</option>
              <option value={1}>100%</option>
              <option value={1.15}>115%</option>
            </select>
            <button
              type="button"
              className="pro-mini"
              onClick={() => setDragEnabled((v) => !v)}
              style={{ background: dragEnabled ? '#1f1d1b' : '#fff', color: dragEnabled ? '#fff' : '#1f1d1b' }}
            >
              {dragEnabled ? 'Drag: ON' : 'Drag: OFF'}
            </button>
          </div>
        </div>

        {/* Main Split Workspace */}
        <div className="pro-grid">
          {/* Left Inspector */}
          <aside className="pro-panel">
            <div className="pro-tabs" role="tablist" aria-label="Inspector sections">
              {TABS.map((t) => (
                <button key={t.id} type="button" className={`pro-tab ${tab === t.id ? 'is-on' : ''}`} onClick={() => setTab(t.id)}>
                  {t.label}
                </button>
              ))}
            </div>

            <div className="pro-body">
              {tab === 'data' && (
                <>
                  {autoFillPresets.length > 0 && (
                    <div className="pro-field">
                      <span>1-Click Auto-Fill from Your Data</span>
                      <div style={{ display: 'grid', gap: 5, maxHeight: 150, overflowY: 'auto' }}>
                        {autoFillPresets.map((p) => (
                          <button key={p.id} type="button" className="pro-chip" onClick={() => applyAutoFill(p)}>
                            <span style={{ color: '#ea580c', fontSize: 10, display: 'block' }}>{p.group}</span>
                            {p.label} {p.price ? `· ${p.price}` : ''}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <label className="pro-field">Business name<input className="pro-input" value={design.content.businessName} onChange={(e) => updateContent({ businessName: e.target.value })} /></label>
                  <label className="pro-field">Badge / top label<input className="pro-input" value={design.content.badge} onChange={(e) => updateContent({ badge: e.target.value })} /></label>
                  <label className="pro-field">Headline<input className="pro-input" value={design.content.headline} onChange={(e) => updateContent({ headline: e.target.value })} /></label>
                  <label className="pro-field">Description<textarea className="pro-input" rows={2} value={design.content.subtitle} onChange={(e) => updateContent({ subtitle: e.target.value })} /></label>
                  <div className="pro-row2">
                    <label className="pro-field">Offer / Rate<input className="pro-input" value={design.content.price} onChange={(e) => updateContent({ price: e.target.value })} /></label>
                    <label className="pro-field">WhatsApp<input className="pro-input" value={design.content.phone} onChange={(e) => updateContent({ phone: e.target.value })} /></label>
                  </div>
                  <div className="pro-row2">
                    <label className="pro-field">Location / Dates<input className="pro-input" value={design.content.location} onChange={(e) => updateContent({ location: e.target.value })} /></label>
                    <label className="pro-field">IG Handle<input className="pro-input" value={design.content.handle} onChange={(e) => updateContent({ handle: e.target.value })} /></label>
                  </div>
                  <label className="pro-field">
                    <span>Items (use | for தமிழ், prefix * for Non-Veg)</span>
                    <textarea className="pro-input" rows={4} value={design.content.itemsText} onChange={(e) => updateContent({ itemsText: e.target.value })} />
                  </label>
                  {design.format === 'brochure' && (
                    <div className="pro-field">
                      <span>3-Tier Rate Card Packages</span>
                      {design.content.tiers.map((tier, idx) => (
                        <div key={idx} className="pro-row3">
                          <input className="pro-input" value={tier.name} onChange={(e) => {
                            const tiers = design.content.tiers.map((t, i) => (i === idx ? { ...t, name: e.target.value } : t));
                            updateContent({ tiers });
                          }} />
                          <input className="pro-input" value={tier.price} onChange={(e) => {
                            const tiers = design.content.tiers.map((t, i) => (i === idx ? { ...t, price: e.target.value } : t));
                            updateContent({ tiers });
                          }} />
                          <input className="pro-input" value={tier.note} onChange={(e) => {
                            const tiers = design.content.tiers.map((t, i) => (i === idx ? { ...t, note: e.target.value } : t));
                            updateContent({ tiers });
                          }} />
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {tab === 'templates' && (
                <div className="pro-row2">
                  {TEMPLATES.map((tpl) => (
                    <button key={tpl.id} type="button" className={`pro-tpl ${design.templateId === tpl.id ? 'is-on' : ''}`} onClick={() => applyTemplate(tpl.id)}>
                      <div style={{ height: 50, borderRadius: 8, background: `linear-gradient(${tpl.palette.angle}deg, ${tpl.palette.bg1}, ${tpl.palette.bg2})`, border: `1px solid ${tpl.palette.border}`, display: 'flex', alignItems: 'flex-end', padding: 6 }}>
                        <span style={{ padding: '2px 7px', borderRadius: 99, fontSize: 9, fontWeight: 800, background: tpl.palette.badgeBg, color: tpl.palette.badgeInk }}>{tpl.tag}</span>
                      </div>
                      <strong style={{ fontSize: 12, color: '#1f1d1b' }}>{tpl.name}</strong>
                    </button>
                  ))}
                </div>
              )}

              {tab === 'style' && (
                <>
                  <div className="pro-row2">
                    <label className="pro-field">Bg start<input type="color" className="pro-color" value={design.style.palette.bg1} onChange={(e) => updatePalette({ bg1: e.target.value })} /></label>
                    <label className="pro-field">Bg end<input type="color" className="pro-color" value={design.style.palette.bg2} onChange={(e) => updatePalette({ bg2: e.target.value })} /></label>
                    <label className="pro-field">Accent<input type="color" className="pro-color" value={design.style.palette.accent} onChange={(e) => updatePalette({ accent: e.target.value })} /></label>
                    <label className="pro-field">Text color<input type="color" className="pro-color" value={design.style.palette.ink} onChange={(e) => updatePalette({ ink: e.target.value })} /></label>
                    <label className="pro-field">Badge bg<input type="color" className="pro-color" value={design.style.palette.badgeBg} onChange={(e) => updatePalette({ badgeBg: e.target.value })} /></label>
                    <label className="pro-field">Badge text<input type="color" className="pro-color" value={design.style.palette.badgeInk} onChange={(e) => updatePalette({ badgeInk: e.target.value })} /></label>
                  </div>
                  <label className="pro-field">Gradient angle ({design.style.palette.angle}°)<input type="range" min={0} max={360} value={design.style.palette.angle} onChange={(e) => updatePalette({ angle: Number(e.target.value) })} /></label>
                  <label className="pro-field">Corner radius ({design.style.radius}px)<input type="range" min={0} max={32} value={design.style.radius} onChange={(e) => updateStyle({ radius: Number(e.target.value) })} /></label>
                  <label className="pro-field">
                    Background texture
                    <select className="pro-input" value={design.style.texture} onChange={(e) => updateStyle({ texture: e.target.value as TextureKind })}>
                      <option value="none">None (Clean)</option>
                      <option value="dots">Soft Dots</option>
                      <option value="grid">Editorial Grid</option>
                      <option value="double">Double Festive Frame</option>
                      <option value="corners">Corner Brackets</option>
                    </select>
                  </label>
                  <label className="pro-field">
                    Price badge style
                    <select className="pro-input" value={design.style.priceStyle} onChange={(e) => updateStyle({ priceStyle: e.target.value as PriceStyle })}>
                      <option value="text">Bold Text</option>
                      <option value="pill">Solid Pill</option>
                      <option value="tag">Outlined Tag</option>
                    </select>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                    <input type="checkbox" checked={design.style.showVegDots} onChange={(e) => updateStyle({ showVegDots: e.target.checked })} /> Show Veg / Non-Veg dots
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                    <input type="checkbox" checked={design.style.showCutMarks} onChange={(e) => updateStyle({ showCutMarks: e.target.checked })} /> Show print cut border
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                    <input type="checkbox" checked={design.style.showBrandFooter} onChange={(e) => updateStyle({ showBrandFooter: e.target.checked })} /> Powered-by footer
                  </label>
                </>
              )}

              {tab === 'type' && (
                <>
                  <label className="pro-field">
                    Font pairing (EN + தமிழ்)
                    <select className="pro-input" value={design.style.font} onChange={(e) => updateStyle({ font: e.target.value as FontPairing })}>
                      <option value="bricolage">Modern Sans (Anek Tamil + Marcellus)</option>
                      <option value="tamil-sans">Clean Tamil Sans (Anek Tamil)</option>
                      <option value="tamil-serif">Royal Wedding Serif (Noto Serif Tamil)</option>
                      <option value="classic">Classic Editorial Serif</option>
                    </select>
                  </label>
                  <label className="pro-field">Headline size ({design.style.headlineSize}px)<input type="range" min={18} max={44} value={design.style.headlineSize} onChange={(e) => updateStyle({ headlineSize: Number(e.target.value) })} /></label>
                  <label className="pro-field">Body text size ({design.style.bodySize}px)<input type="range" min={10} max={18} value={design.style.bodySize} onChange={(e) => updateStyle({ bodySize: Number(e.target.value) })} /></label>
                  <label className="pro-field">Letter spacing ({design.style.letterSpacing}em)<input type="range" min={-0.05} max={0.12} step={0.01} value={design.style.letterSpacing} onChange={(e) => updateStyle({ letterSpacing: Number(e.target.value) })} /></label>
                  <div className="pro-field">
                    Alignment
                    <div className="pro-row3">
                      {(['left', 'center', 'right'] as TextAlign[]).map((a) => (
                        <button key={a} type="button" className="pro-mini" onClick={() => updateStyle({ align: a })} style={{ background: design.style.align === a ? '#1f1d1b' : '#fff', color: design.style.align === a ? '#fff' : '#1f1d1b', textTransform: 'capitalize' }}>{a}</button>
                      ))}
                    </div>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                    <input type="checkbox" checked={design.style.uppercase} onChange={(e) => updateStyle({ uppercase: e.target.checked })} /> Uppercase headline
                  </label>
                </>
              )}

              {tab === 'media' && (
                <>
                  <label className="pro-field">
                    Upload background photo
                    <input type="file" accept="image/*" onChange={(e) => handleFileUpload('photoUrl', e.target.files?.[0])} />
                  </label>
                  {photoLibrary.length > 0 && (
                    <div className="pro-field">
                      <span>Or pick from your photo library</span>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
                        {photoLibrary.slice(0, 8).map((ph) => (
                          <button key={ph.label} type="button" title={ph.label} onClick={() => updateContent({ photoUrl: ph.url })} style={{ padding: 0, border: design.content.photoUrl === ph.url ? '2px solid #ea580c' : '1px solid #e6d7cb', borderRadius: 7, overflow: 'hidden', cursor: 'pointer', aspectRatio: '1' }}>
                            <img src={ph.url} alt={ph.label} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {design.content.photoUrl && (
                    <>
                      <button type="button" className="pro-mini" onClick={() => updateContent({ photoUrl: null })}>Remove photo</button>
                      <label className="pro-field">Photo opacity ({Math.round(design.style.photoOpacity * 100)}%)<input type="range" min={0} max={1} step={0.05} value={design.style.photoOpacity} onChange={(e) => updateStyle({ photoOpacity: Number(e.target.value) })} /></label>
                      <label className="pro-field">Color overlay scrim ({Math.round(design.style.photoOverlay * 100)}%)<input type="range" min={0} max={0.95} step={0.05} value={design.style.photoOverlay} onChange={(e) => updateStyle({ photoOverlay: Number(e.target.value) })} /></label>
                    </>
                  )}
                  <label className="pro-field">
                    Upload logo
                    <input type="file" accept="image/*" onChange={(e) => handleFileUpload('logoUrl', e.target.files?.[0])} />
                  </label>
                  <div className="pro-row2">
                    <label className="pro-field">
                      Logo shape
                      <select className="pro-input" value={design.style.logoShape} onChange={(e) => updateStyle({ logoShape: e.target.value as LogoShape })}>
                        <option value="rounded">Rounded</option>
                        <option value="circle">Circle</option>
                        <option value="square">Square</option>
                      </select>
                    </label>
                    <label className="pro-field">Logo size ({design.style.logoSize}px)<input type="range" min={24} max={64} value={design.style.logoSize} onChange={(e) => updateStyle({ logoSize: Number(e.target.value) })} /></label>
                  </div>
                  <label className="pro-field">QR target URL<input className="pro-input" value={design.content.qrUrl} onChange={(e) => updateContent({ qrUrl: e.target.value })} /></label>
                  <div className="pro-row2">
                    <label className="pro-field">
                      QR frame style
                      <select className="pro-input" value={design.style.qrStyle} onChange={(e) => updateStyle({ qrStyle: e.target.value as QrStyle })}>
                        <option value="card">White Card</option>
                        <option value="badge">Scan Me Badge</option>
                        <option value="dark">Dark Frame</option>
                        <option value="plain">Plain Minimal</option>
                      </select>
                    </label>
                    <label className="pro-field">QR size ({design.style.qrSize}px)<input type="range" min={56} max={132} value={design.style.qrSize} onChange={(e) => updateStyle({ qrSize: Number(e.target.value) })} /></label>
                  </div>
                </>
              )}

              {tab === 'layers' && (
                <>
                  <p style={{ fontSize: 11, color: '#5a4d46', margin: 0 }}>Click any block on the canvas or here. Enable Drag to move freely.</p>
                  {ALL_LAYERS.map(({ id, label }) => {
                    const l = design.layers[id];
                    const isSel = selectedLayer === id;
                    return (
                      <div key={id} className={`pro-layer ${isSel ? 'is-on' : ''}`} onClick={() => setSelectedLayer(id)}>
                        <span style={{ fontWeight: 700, opacity: l.visible ? 1 : 0.45 }}>{label}</span>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button type="button" className="pro-mini" onClick={(e) => { e.stopPropagation(); setLayerField(id, { visible: !l.visible }); }}>
                            {l.visible ? 'Hide' : 'Show'}
                          </button>
                          <button type="button" className="pro-mini" onClick={(e) => { e.stopPropagation(); setLayerField(id, { locked: !l.locked }); }}>
                            {l.locked ? 'Unlock' : 'Lock'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {selectedLayer && (
                    <div className="pro-field" style={{ borderTop: '1px solid #e6d7cb', paddingTop: 10 }}>
                      <span>Scale: {selectedLayer} ({Math.round(design.layers[selectedLayer].scale * 100)}%)</span>
                      <input type="range" min={0.6} max={1.5} step={0.05} value={design.layers[selectedLayer].scale} onChange={(e) => setLayerField(selectedLayer, { scale: Number(e.target.value) })} />
                      <button type="button" className="pro-mini" onClick={() => setLayerField(selectedLayer, { x: 0, y: 0, scale: 1 })}>Reset this layer</button>
                    </div>
                  )}
                  <button type="button" className="pro-mini" onClick={() => commit((d) => ({ ...d, layers: DEFAULT_LAYER_STATE() }))}>Reset all layer positions</button>
                </>
              )}

              {tab === 'saved' && (
                <>
                  <div className="pro-field" style={{ borderBottom: '1px solid #e6d7cb', paddingBottom: 10 }}>
                    <span>Brand Kit</span>
                    <div className="pro-row2">
                      <button type="button" className="pro-mini" onClick={saveBrandKit}>Save Brand Kit</button>
                      <button type="button" className="pro-mini" disabled={!brandKit} onClick={applyBrandKit}>Apply Brand Kit</button>
                    </div>
                  </div>
                  <div className="pro-field">
                    <span>Save current design</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input className="pro-input" placeholder="e.g. Friday Biryani Offer" value={draftName} onChange={(e) => setDraftName(e.target.value)} />
                      <button type="button" className="pro-mini" onClick={saveDraft}>Save</button>
                    </div>
                  </div>
                  {savedDesigns.length === 0 ? (
                    <p style={{ fontSize: 12, color: '#5a4d46', margin: 0 }}>No saved designs yet. Save one to reuse it anytime.</p>
                  ) : (
                    savedDesigns.map((sd) => (
                      <div key={sd.id} className="pro-layer">
                        <div style={{ display: 'grid', cursor: 'pointer' }} onClick={() => { setDesign(sd); notify(`Loaded "${sd.name}".`); }}>
                          <strong style={{ fontSize: 12 }}>{sd.name}</strong>
                          <span style={{ fontSize: 10, color: '#5a4d46' }}>{sd.format}</span>
                        </div>
                        <button type="button" className="pro-mini" onClick={() => deleteDraft(sd.id)}>Delete</button>
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          </aside>

          {/* Live Stage + Exports */}
          <section className="pro-stage">
            <div className="pro-stage-bar">
              <span><strong>{activeFormat.label}</strong> ({activeFormat.size}) — {activeFormat.hint}</span>
              <span>{selectedLayer ? `Selected: ${selectedLayer} (drag to move)` : 'Click any block to select & drag'}</span>
            </div>

            <div className="pro-canvas-wrap">
              <div id="pro-print-target" style={{ transform: `scale(${zoom})`, transformOrigin: 'top center', transition: 'transform 0.15s ease', width: '100%' }}>
                <StudioCanvas
                  design={design}
                  qrPathFn={qrPathFn}
                  selectedLayer={selectedLayer}
                  dragEnabled={dragEnabled}
                  onSelectLayer={setSelectedLayer}
                  onMoveLayer={(id, x, y) => setDesign((d) => ({ ...d, layers: { ...d.layers, [id]: { ...d.layers[id], x, y } } }))}
                  exportRef={exportRef}
                  brandLabel={brandLabel}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
              <Button variant="primary" busy={exporting === 'png'} disabled={exporting !== null} onClick={() => void downloadImage('png')}>
                Download PNG (2x HD)
              </Button>
              <Button busy={exporting === 'jpg'} disabled={exporting !== null} onClick={() => void downloadImage('jpg')}>
                Download JPG
              </Button>
              <Button onClick={() => window.print()}>Print / PDF</Button>
              <Button onClick={() => void copyCaption()}>Copy Caption</Button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
