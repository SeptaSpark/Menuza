import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toJpeg, toPng } from 'html-to-image';
import { Button } from '../components/Button';
import { useToast } from '../components/Toast';
import {
  ELEMENT_PRESETS,
  FORMATS,
  OCCASION_GROUPS,
  TEMPLATES,
  TONE_FILTERS,
  type ElementPreset,
  type OccasionGroup,
  type ToneFilter,
} from './presets';
import { loadBrandKit, loadSavedDesigns, persistBrandKit, persistSavedDesigns } from './storage';
import { StudioCanvas } from './StudioCanvas';
import {
  ALL_LAYERS,
  DEFAULT_LAYER_STATE,
  readableOn,
  type BrandKit,
  type CustomElement,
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

type InspectorTab = 'data' | 'templates' | 'elements' | 'style' | 'type' | 'media' | 'layers' | 'saved';

const TABS: { id: InspectorTab; label: string; icon: string }[] = [
  { id: 'data', label: 'Data', icon: 'M4 6h16M4 12h16M4 18h10' },
  { id: 'templates', label: 'Occasions', icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
  { id: 'elements', label: 'Elements', icon: 'M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z' },
  { id: 'style', label: 'Style', icon: 'M12 3a9 9 0 1 0 0 18 2 2 0 0 0 2-2 2 2 0 0 1 2-2h2a3 3 0 0 0 3-3 9 9 0 0 0-9-9z' },
  { id: 'type', label: 'Type', icon: 'M5 6h14M12 6v12M9 18h6' },
  { id: 'media', label: 'Media', icon: 'M4 5h16v14H4zM8 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm-4 7l5-5 4 4 3-3 4 4' },
  { id: 'layers', label: 'Layers', icon: 'M12 3l9 5-9 5-9-5 9-5zm-9 10l9 5 9-5' },
  { id: 'saved', label: 'Saved', icon: 'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z' },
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

  const [design, setDesign] = useState<StudioDesign>(() => ({
    ...initialDesign,
    elements: initialDesign.elements ?? [],
  }));
  const [past, setPast] = useState<StudioDesign[]>([]);
  const [future, setFuture] = useState<StudioDesign[]>([]);
  const [tab, setTab] = useState<InspectorTab>('templates');
  const [selectedLayer, setSelectedLayer] = useState<LayerId | null>(null);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [dragEnabled, setDragEnabled] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [exporting, setExporting] = useState<'png' | 'jpg' | null>(null);

  // Template Filters
  const [occasionFilter, setOccasionFilter] = useState<OccasionGroup>('all');
  const [toneFilter, setToneFilter] = useState<ToneFilter>('all');
  const [tplSearch, setTplSearch] = useState('');
  const [applyCopyToo, setApplyCopyToo] = useState(true);

  const [draftName, setDraftName] = useState('');
  const [savedDesigns, setSavedDesigns] = useState<StudioDesign[]>(() => loadSavedDesigns(scope));
  const [brandKit, setBrandKit] = useState<BrandKit | null>(() => loadBrandKit(scope));

  const commit = useCallback((updater: (prev: StudioDesign) => StudioDesign) => {
    setDesign((prev) => {
      const next = updater(prev);
      setPast((p) => [...p.slice(-24), { ...prev, updatedAt: Date.now() }]);
      setFuture([]);
      return { ...next, elements: next.elements ?? [], updatedAt: Date.now() };
    });
  }, []);

  const undo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1]!;
      setFuture((f) => [design, ...f.slice(0, 24)]);
      setDesign({ ...previous, elements: previous.elements ?? [] });
      return p.slice(0, -1);
    });
  }, [design]);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0]!;
      setPast((p) => [...p.slice(-24), design]);
      setDesign({ ...next, elements: next.elements ?? [] });
      return f.slice(1);
    });
  }, [design]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement | null)?.isContentEditable) return;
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

  const filteredTemplates = useMemo(() => {
    const q = tplSearch.trim().toLowerCase();
    return TEMPLATES.filter((t) => {
      if (occasionFilter !== 'all' && t.occasion !== occasionFilter) return false;
      if (toneFilter !== 'all' && t.tone !== toneFilter) return false;
      if (q && !`${t.name} ${t.tag} ${t.occasion} ${t.tone}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [occasionFilter, toneFilter, tplSearch]);

  const applyTemplate = (tplId: string) => {
    const tpl = TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    commit((d) => ({
      ...d,
      templateId: tpl.id,
      content: applyCopyToo
        ? {
            ...d.content,
            badge: tpl.sampleBadge ?? d.content.badge,
            headline: tpl.sampleHeadline ?? d.content.headline,
            subtitle: tpl.sampleSubtitle ?? d.content.subtitle,
          }
        : d.content,
      style: {
        ...d.style,
        palette: { ...tpl.palette, badgeInk: readableOn(tpl.palette.badgeBg) },
        texture: tpl.texture,
        font: tpl.font,
      },
    }));
  };

  const addElement = (preset: ElementPreset) => {
    const el: CustomElement = {
      id: `el_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: preset.kind,
      text: preset.text,
      x: 50,
      y: preset.kind === 'coupon' ? 80 : preset.kind === 'divider' ? 50 : 22,
      scale: 1,
      rotation: preset.rotation,
      bg: preset.bg,
      color: preset.color,
      locked: false,
    };
    commit((d) => ({ ...d, elements: [...(d.elements ?? []), el] }));
    setSelectedLayer(null);
    setSelectedElementId(el.id);
    notify(`Added "${preset.label}" — drag to move, double-click to edit.`);
  };

  const updateElement = (id: string, patch: Partial<CustomElement>) =>
    commit((d) => ({ ...d, elements: d.elements.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));

  const deleteElement = (id: string) => {
    commit((d) => ({ ...d, elements: d.elements.filter((e) => e.id !== id) }));
    if (selectedElementId === id) setSelectedElementId(null);
  };

  const duplicateElement = (id: string) => {
    const found = design.elements.find((e) => e.id === id);
    if (!found) return;
    const copy: CustomElement = { ...found, id: `el_${Date.now()}`, x: Math.min(90, found.x + 6), y: Math.min(90, found.y + 6) };
    commit((d) => ({ ...d, elements: [...d.elements, copy] }));
    setSelectedElementId(copy.id);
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
    setSelectedElementId(null);
    setExporting(kind);
    try {
      await new Promise((r) => setTimeout(r, 70));
      const opts = { pixelRatio: 2, cacheBust: true, backgroundColor: kind === 'jpg' ? '#ffffff' : undefined };
      const dataUrl = kind === 'png' ? await toPng(node, opts) : await toJpeg(node, { ...opts, quality: 0.94 });
      const link = document.createElement('a');
      link.download = `${design.content.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'promo'}-${design.format}.${kind}`;
      link.href = dataUrl;
      link.click();
      notify(`${kind.toUpperCase()} downloaded (2x HD).`);
    } catch {
      notify('Could not export image. Try Print / PDF if a photo blocks export.', 'error');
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
    notify('Brand Kit saved.');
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
  const selectedEl = selectedElementId ? design.elements.find((e) => e.id === selectedElementId) ?? null : null;

  return (
    <>
      <style>{`
        .st2 { display: grid; gap: 12px; }
        .st2-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; background: #fff; border: 1px solid #e7d9ce; border-radius: 14px; padding: 9px 12px; }
        .st2-fmts { display: flex; flex-wrap: wrap; gap: 5px; }
        .st2-fmt { padding: 6px 10px; border-radius: 9px; border: 1px solid #e7d9ce; background: #fff; color: #1f1d1b; font-size: 11.5px; font-weight: 700; cursor: pointer; }
        .st2-fmt:hover { border-color: #ea580c; }
        .st2-fmt.on { background: #1f1d1b; color: #fff9f5; border-color: #1f1d1b; }
        .st2-shell { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; align-items: start; }
        @media (min-width: 1020px) { .st2-shell { grid-template-columns: 74px 310px minmax(0, 1fr); } }
        .st2-rail { display: flex; flex-wrap: wrap; gap: 4px; background: #1f1d1b; padding: 6px; border-radius: 14px; }
        @media (min-width: 1020px) { .st2-rail { flex-direction: column; } }
        .st2-rail-btn { border: 0; background: transparent; color: #d6c8be; border-radius: 10px; padding: 8px 6px; display: grid; justify-items: center; gap: 3px; font-size: 10px; font-weight: 700; cursor: pointer; }
        .st2-rail-btn:hover { background: rgba(255,255,255,0.08); color: #fff; }
        .st2-rail-btn.on { background: #ea580c; color: #fff; }
        .st2-drawer { background: #fff; border: 1px solid #e7d9ce; border-radius: 14px; padding: 14px; display: grid; gap: 11px; max-height: 670px; overflow-y: auto; align-content: start; }
        .st2-field { display: grid; gap: 4px; font-size: 12px; font-weight: 700; color: #3a302b; }
        .st2-input { width: 100%; border: 1px solid #d9bfae; border-radius: 9px; padding: 7px 10px; font-size: 12.5px; background: #fffcf9; color: #1f1d1b; }
        .st2-r2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .st2-r3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
        .st2-chip { padding: 6px 10px; border-radius: 99px; border: 1px solid #e7d9ce; background: #fff; font-size: 11px; font-weight: 700; cursor: pointer; color: #3a302b; }
        .st2-chip.on { background: #1f1d1b; color: #fff9f5; border-color: #1f1d1b; }
        .st2-cardbtn { padding: 7px 9px; border-radius: 10px; border: 1px solid #e7d9ce; background: #fff; font-size: 11.5px; font-weight: 700; cursor: pointer; text-align: left; }
        .st2-cardbtn:hover { border-color: #ea580c; background: #fff8f3; }
        .st2-tpl { border: 1.5px solid #e7d9ce; border-radius: 11px; padding: 6px; background: #fff; cursor: pointer; display: grid; gap: 4px; text-align: left; }
        .st2-tpl:hover { border-color: #ea580c; }
        .st2-tpl.on { border-color: #1f1d1b; box-shadow: 0 0 0 2px rgba(234,88,12,0.28); }
        .st2-stage { background: #eae2da; background-image: radial-gradient(rgba(90,77,70,0.16) 1px, transparent 1px); background-size: 16px 16px; border: 1px solid #d9cec3; border-radius: 16px; padding: 14px; display: grid; gap: 10px; }
        .st2-float { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px; background: #1f1d1b; color: #fff9f5; padding: 6px 10px; border-radius: 99px; font-size: 11.5px; font-weight: 700; margin: 0 auto; box-shadow: 0 10px 22px -10px rgba(0,0,0,0.45); }
        .st2-fbtn { border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.1); color: #fff; border-radius: 99px; padding: 2px 8px; font-size: 11px; font-weight: 700; cursor: pointer; }
        .st2-fbtn:hover { background: rgba(255,255,255,0.22); }
        .st2-mini { border: 1px solid #d9bfae; background: #fff; border-radius: 7px; padding: 3px 7px; font-size: 11px; font-weight: 700; cursor: pointer; color: #1f1d1b; }
        .st2-color { width: 100%; height: 32px; border: 1px solid #d9bfae; border-radius: 8px; padding: 2px; background: #fff; cursor: pointer; }
        .st2-layer { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 6px 8px; border-radius: 9px; border: 1px solid #e7d9ce; font-size: 11.5px; background: #fff; cursor: pointer; }
        .st2-layer.on { border-color: #ea580c; background: #fff5ee; }
        @media print {
          body * { visibility: hidden !important; }
          #pro-print-target, #pro-print-target * { visibility: visible !important; }
          #pro-print-target { position: fixed !important; left: 0; top: 0; width: 100%; display: flex; justify-content: center; padding: 16px; background: #fff !important; }
        }
      `}</style>

      <div className="st2">
        {/* Top Format & Controls Bar */}
        <div className="st2-bar">
          <div className="st2-fmts" role="tablist" aria-label="Canvas format">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`st2-fmt ${design.format === f.id ? 'on' : ''}`}
                onClick={() => commit((d) => ({ ...d, format: f.id as StudioFormat }))}
                title={f.hint}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
            <button type="button" className="st2-mini" disabled={past.length === 0} onClick={undo} title="Undo (Ctrl+Z)">Undo</button>
            <button type="button" className="st2-mini" disabled={future.length === 0} onClick={redo} title="Redo (Ctrl+Y)">Redo</button>
            <select className="st2-mini" aria-label="Zoom" value={zoom} onChange={(e) => setZoom(Number(e.target.value))}>
              <option value={0.75}>75%</option>
              <option value={1}>100%</option>
              <option value={1.15}>115%</option>
            </select>
            <button
              type="button"
              className="st2-mini"
              onClick={() => setDragEnabled((v) => !v)}
              style={{ background: dragEnabled ? '#1f1d1b' : '#fff', color: dragEnabled ? '#fff' : '#1f1d1b' }}
            >
              {dragEnabled ? 'Drag: ON' : 'Drag: OFF'}
            </button>
          </div>
        </div>

        {/* 3-Column Canva-style Workspace */}
        <div className="st2-shell">
          {/* Icon Rail */}
          <nav className="st2-rail" aria-label="Studio tools">
            {TABS.map((t) => (
              <button key={t.id} type="button" className={`st2-rail-btn ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={t.icon} />
                </svg>
                <span>{t.label}</span>
              </button>
            ))}
          </nav>

          {/* Inspector Drawer */}
          <aside className="st2-drawer">
            {tab === 'templates' && (
              <>
                <input
                  className="st2-input"
                  placeholder="Search occasion (Pongal, Muhurtham, Biryani...)"
                  value={tplSearch}
                  onChange={(e) => setTplSearch(e.target.value)}
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {OCCASION_GROUPS.map((g) => (
                    <button key={g.id} type="button" className={`st2-chip ${occasionFilter === g.id ? 'on' : ''}`} onClick={() => setOccasionFilter(g.id)}>
                      {g.label}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {TONE_FILTERS.map((t) => (
                    <button key={t.id} type="button" className={`st2-chip ${toneFilter === t.id ? 'on' : ''}`} onClick={() => setToneFilter(t.id)}>
                      {t.label}
                    </button>
                  ))}
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: '#5a4d46', cursor: 'pointer' }}>
                  <input type="checkbox" checked={applyCopyToo} onChange={(e) => setApplyCopyToo(e.target.checked)} />
                  Also update headline &amp; badge copy
                </label>
                <div className="st2-r2">
                  {filteredTemplates.map((tpl) => (
                    <button key={tpl.id} type="button" className={`st2-tpl ${design.templateId === tpl.id ? 'on' : ''}`} onClick={() => applyTemplate(tpl.id)}>
                      <div style={{ height: 48, borderRadius: 7, background: `linear-gradient(${tpl.palette.angle}deg, ${tpl.palette.bg1}, ${tpl.palette.bg2})`, border: `1px solid ${tpl.palette.border}`, display: 'flex', alignItems: 'flex-end', padding: 5 }}>
                        <span style={{ padding: '2px 6px', borderRadius: 99, fontSize: 8.5, fontWeight: 800, background: tpl.palette.badgeBg, color: readableOn(tpl.palette.badgeBg) }}>{tpl.tag}</span>
                      </div>
                      <strong style={{ fontSize: 11.5, color: '#1f1d1b' }}>{tpl.name}</strong>
                    </button>
                  ))}
                </div>
                {filteredTemplates.length === 0 && (
                  <p style={{ fontSize: 12, color: '#5a4d46', margin: 0 }}>No templates match your filter.</p>
                )}
              </>
            )}

            {tab === 'elements' && (
              <>
                <p style={{ fontSize: 11.5, color: '#5a4d46', margin: 0 }}>
                  Click any badge, trust chip, coupon box, or divider to drop it onto the poster. Drag freely &amp; double-click to edit text.
                </p>
                <div className="st2-field">
                  <span>Promo Stamps</span>
                  <div className="st2-r2">
                    {ELEMENT_PRESETS.filter((e) => e.kind === 'stamp').map((preset) => (
                      <button key={preset.label} type="button" className="st2-cardbtn" onClick={() => addElement(preset)} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ width: 10, height: 10, borderRadius: 3, background: preset.bg, flexShrink: 0 }} />
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="st2-field">
                  <span>Trust &amp; Rating Badges</span>
                  <div style={{ display: 'grid', gap: 5 }}>
                    {ELEMENT_PRESETS.filter((e) => e.kind === 'trust').map((preset) => (
                      <button key={preset.label} type="button" className="st2-cardbtn" onClick={() => addElement(preset)}>
                        + {preset.text}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="st2-field">
                  <span>Coupon, Text &amp; Dividers</span>
                  <div style={{ display: 'grid', gap: 5 }}>
                    {ELEMENT_PRESETS.filter((e) => e.kind === 'coupon' || e.kind === 'text' || e.kind === 'divider').map((preset) => (
                      <button key={preset.label} type="button" className="st2-cardbtn" onClick={() => addElement(preset)}>
                        + {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'data' && (
              <>
                {autoFillPresets.length > 0 && (
                  <div className="st2-field">
                    <span>1-Click Auto-Fill from Your Data</span>
                    <div style={{ display: 'grid', gap: 5, maxHeight: 150, overflowY: 'auto' }}>
                      {autoFillPresets.map((p) => (
                        <button key={p.id} type="button" className="st2-cardbtn" onClick={() => applyAutoFill(p)}>
                          <span style={{ color: '#ea580c', fontSize: 9.5, display: 'block' }}>{p.group}</span>
                          {p.label} {p.price ? `· ${p.price}` : ''}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <label className="st2-field">Business name<input className="st2-input" value={design.content.businessName} onChange={(e) => updateContent({ businessName: e.target.value })} /></label>
                <label className="st2-field">Badge / top label<input className="st2-input" value={design.content.badge} onChange={(e) => updateContent({ badge: e.target.value })} /></label>
                <label className="st2-field">Headline<input className="st2-input" value={design.content.headline} onChange={(e) => updateContent({ headline: e.target.value })} /></label>
                <label className="st2-field">Description<textarea className="st2-input" rows={2} value={design.content.subtitle} onChange={(e) => updateContent({ subtitle: e.target.value })} /></label>
                <div className="st2-r2">
                  <label className="st2-field">Offer / Rate<input className="st2-input" value={design.content.price} onChange={(e) => updateContent({ price: e.target.value })} /></label>
                  <label className="st2-field">WhatsApp<input className="st2-input" value={design.content.phone} onChange={(e) => updateContent({ phone: e.target.value })} /></label>
                </div>
                <div className="st2-r2">
                  <label className="st2-field">Location / Dates<input className="st2-input" value={design.content.location} onChange={(e) => updateContent({ location: e.target.value })} /></label>
                  <label className="st2-field">IG Handle<input className="st2-input" value={design.content.handle} onChange={(e) => updateContent({ handle: e.target.value })} /></label>
                </div>
                <label className="st2-field">
                  <span>Items (| for தமிழ், * prefix = Non-Veg)</span>
                  <textarea className="st2-input" rows={4} value={design.content.itemsText} onChange={(e) => updateContent({ itemsText: e.target.value })} />
                </label>
                {design.format === 'brochure' && (
                  <div className="st2-field">
                    <span>3-Tier Rate Card Packages</span>
                    {design.content.tiers.map((tier, idx) => (
                      <div key={idx} className="st2-r3">
                        <input className="st2-input" value={tier.name} onChange={(e) => updateContent({ tiers: design.content.tiers.map((t, i) => (i === idx ? { ...t, name: e.target.value } : t)) })} />
                        <input className="st2-input" value={tier.price} onChange={(e) => updateContent({ tiers: design.content.tiers.map((t, i) => (i === idx ? { ...t, price: e.target.value } : t)) })} />
                        <input className="st2-input" value={tier.note} onChange={(e) => updateContent({ tiers: design.content.tiers.map((t, i) => (i === idx ? { ...t, note: e.target.value } : t)) })} />
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {tab === 'style' && (
              <>
                <div className="st2-r2">
                  <label className="st2-field">Bg start<input type="color" className="st2-color" value={design.style.palette.bg1} onChange={(e) => updatePalette({ bg1: e.target.value })} /></label>
                  <label className="st2-field">Bg end<input type="color" className="st2-color" value={design.style.palette.bg2} onChange={(e) => updatePalette({ bg2: e.target.value })} /></label>
                  <label className="st2-field">Accent<input type="color" className="st2-color" value={design.style.palette.accent} onChange={(e) => updatePalette({ accent: e.target.value })} /></label>
                  <label className="st2-field">Text<input type="color" className="st2-color" value={design.style.palette.ink} onChange={(e) => updatePalette({ ink: e.target.value })} /></label>
                  <label className="st2-field">Badge bg<input type="color" className="st2-color" value={design.style.palette.badgeBg} onChange={(e) => updatePalette({ badgeBg: e.target.value, badgeInk: readableOn(e.target.value) })} /></label>
                  <label className="st2-field">Border<input type="color" className="st2-color" value={design.style.palette.border.startsWith('#') ? design.style.palette.border : '#e0bd74'} onChange={(e) => updatePalette({ border: e.target.value })} /></label>
                </div>
                <label className="st2-field">Gradient angle ({design.style.palette.angle}°)<input type="range" min={0} max={360} value={design.style.palette.angle} onChange={(e) => updatePalette({ angle: Number(e.target.value) })} /></label>
                <label className="st2-field">Corner radius ({design.style.radius}px)<input type="range" min={0} max={32} value={design.style.radius} onChange={(e) => updateStyle({ radius: Number(e.target.value) })} /></label>
                <label className="st2-field">
                  Texture
                  <select className="st2-input" value={design.style.texture} onChange={(e) => updateStyle({ texture: e.target.value as TextureKind })}>
                    <option value="none">None</option>
                    <option value="dots">Soft Dots</option>
                    <option value="grid">Editorial Grid</option>
                    <option value="double">Double Festive Frame</option>
                    <option value="corners">Corner Brackets</option>
                  </select>
                </label>
                <label className="st2-field">
                  Price badge style
                  <select className="st2-input" value={design.style.priceStyle} onChange={(e) => updateStyle({ priceStyle: e.target.value as PriceStyle })}>
                    <option value="pill">Solid Pill (Auto Contrast)</option>
                    <option value="tag">Outlined Tag</option>
                    <option value="text">Bold Text</option>
                  </select>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                  <input type="checkbox" checked={design.style.showVegDots} onChange={(e) => updateStyle({ showVegDots: e.target.checked })} /> Crisp FSSAI Veg / Non-Veg marks
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                  <input type="checkbox" checked={design.style.showCutMarks} onChange={(e) => updateStyle({ showCutMarks: e.target.checked })} /> Print cut border
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                  <input type="checkbox" checked={design.style.showBrandFooter} onChange={(e) => updateStyle({ showBrandFooter: e.target.checked })} /> Powered-by footer
                </label>
              </>
            )}

            {tab === 'type' && (
              <>
                <label className="st2-field">
                  Font pairing (EN + தமிழ்)
                  <select className="st2-input" value={design.style.font} onChange={(e) => updateStyle({ font: e.target.value as FontPairing })}>
                    <option value="bricolage">Modern Sans (Anek Tamil + Marcellus)</option>
                    <option value="tamil-sans">Clean Tamil Sans (Anek Tamil)</option>
                    <option value="tamil-serif">Royal Wedding Serif (Noto Serif Tamil)</option>
                    <option value="classic">Classic Editorial Serif</option>
                  </select>
                </label>
                <label className="st2-field">Headline size ({design.style.headlineSize}px)<input type="range" min={18} max={46} value={design.style.headlineSize} onChange={(e) => updateStyle({ headlineSize: Number(e.target.value) })} /></label>
                <label className="st2-field">Body size ({design.style.bodySize}px)<input type="range" min={10} max={18} value={design.style.bodySize} onChange={(e) => updateStyle({ bodySize: Number(e.target.value) })} /></label>
                <label className="st2-field">Letter spacing ({design.style.letterSpacing}em)<input type="range" min={-0.05} max={0.12} step={0.01} value={design.style.letterSpacing} onChange={(e) => updateStyle({ letterSpacing: Number(e.target.value) })} /></label>
                <div className="st2-field">
                  Alignment
                  <div className="st2-r3">
                    {(['left', 'center', 'right'] as TextAlign[]).map((a) => (
                      <button key={a} type="button" className="st2-mini" onClick={() => updateStyle({ align: a })} style={{ background: design.style.align === a ? '#1f1d1b' : '#fff', color: design.style.align === a ? '#fff' : '#1f1d1b', textTransform: 'capitalize' }}>{a}</button>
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
                <label className="st2-field">
                  Upload background photo
                  <input type="file" accept="image/*" onChange={(e) => handleFileUpload('photoUrl', e.target.files?.[0])} />
                </label>
                {photoLibrary.length > 0 && (
                  <div className="st2-field">
                    <span>From your photo library</span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
                      {photoLibrary.slice(0, 8).map((ph) => (
                        <button key={ph.label} type="button" title={ph.label} onClick={() => updateContent({ photoUrl: ph.url })} style={{ padding: 0, border: design.content.photoUrl === ph.url ? '2px solid #ea580c' : '1px solid #e7d9ce', borderRadius: 7, overflow: 'hidden', cursor: 'pointer', aspectRatio: '1' }}>
                          <img src={ph.url} alt={ph.label} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {design.content.photoUrl && (
                  <>
                    <button type="button" className="st2-mini" onClick={() => updateContent({ photoUrl: null })}>Remove photo</button>
                    <label className="st2-field">Photo opacity ({Math.round(design.style.photoOpacity * 100)}%)<input type="range" min={0} max={1} step={0.05} value={design.style.photoOpacity} onChange={(e) => updateStyle({ photoOpacity: Number(e.target.value) })} /></label>
                    <label className="st2-field">Color scrim ({Math.round(design.style.photoOverlay * 100)}%)<input type="range" min={0} max={0.95} step={0.05} value={design.style.photoOverlay} onChange={(e) => updateStyle({ photoOverlay: Number(e.target.value) })} /></label>
                  </>
                )}
                <label className="st2-field">Upload logo<input type="file" accept="image/*" onChange={(e) => handleFileUpload('logoUrl', e.target.files?.[0])} /></label>
                <div className="st2-r2">
                  <label className="st2-field">
                    Shape
                    <select className="st2-input" value={design.style.logoShape} onChange={(e) => updateStyle({ logoShape: e.target.value as LogoShape })}>
                      <option value="rounded">Rounded</option>
                      <option value="circle">Circle</option>
                      <option value="square">Square</option>
                    </select>
                  </label>
                  <label className="st2-field">Size ({design.style.logoSize}px)<input type="range" min={24} max={64} value={design.style.logoSize} onChange={(e) => updateStyle({ logoSize: Number(e.target.value) })} /></label>
                </div>
                <label className="st2-field">QR URL<input className="st2-input" value={design.content.qrUrl} onChange={(e) => updateContent({ qrUrl: e.target.value })} /></label>
                <div className="st2-r2">
                  <label className="st2-field">
                    QR frame
                    <select className="st2-input" value={design.style.qrStyle} onChange={(e) => updateStyle({ qrStyle: e.target.value as QrStyle })}>
                      <option value="badge">Scan Me Badge</option>
                      <option value="card">White Card</option>
                      <option value="dark">Dark Frame</option>
                      <option value="plain">Plain</option>
                    </select>
                  </label>
                  <label className="st2-field">QR size ({design.style.qrSize}px)<input type="range" min={56} max={132} value={design.style.qrSize} onChange={(e) => updateStyle({ qrSize: Number(e.target.value) })} /></label>
                </div>
              </>
            )}

            {tab === 'layers' && (
              <>
                <p style={{ fontSize: 11, color: '#5a4d46', margin: 0 }}>Click blocks to select. Double-click text on the poster to edit inline.</p>
                {design.elements.length > 0 && (
                  <div className="st2-field">
                    <span>Added Elements ({design.elements.length})</span>
                    {design.elements.map((el) => (
                      <div key={el.id} className={`st2-layer ${selectedElementId === el.id ? 'on' : ''}`} onClick={() => { setSelectedLayer(null); setSelectedElementId(el.id); }}>
                        <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{el.text || el.kind}</span>
                        <button type="button" className="st2-mini" onClick={(e) => { e.stopPropagation(); deleteElement(el.id); }}>Del</button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="st2-field">
                  <span>Base Layers</span>
                  {ALL_LAYERS.map(({ id, label }) => {
                    const l = design.layers[id];
                    return (
                      <div key={id} className={`st2-layer ${selectedLayer === id && !selectedElementId ? 'on' : ''}`} onClick={() => { setSelectedElementId(null); setSelectedLayer(id); }}>
                        <span style={{ fontWeight: 700, opacity: l.visible ? 1 : 0.45 }}>{label}</span>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button type="button" className="st2-mini" onClick={(e) => { e.stopPropagation(); setLayerField(id, { visible: !l.visible }); }}>{l.visible ? 'Hide' : 'Show'}</button>
                          <button type="button" className="st2-mini" onClick={(e) => { e.stopPropagation(); setLayerField(id, { locked: !l.locked }); }}>{l.locked ? 'Unlock' : 'Lock'}</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <button type="button" className="st2-mini" onClick={() => commit((d) => ({ ...d, layers: DEFAULT_LAYER_STATE() }))}>Reset all positions</button>
              </>
            )}

            {tab === 'saved' && (
              <>
                <div className="st2-field" style={{ borderBottom: '1px solid #e7d9ce', paddingBottom: 10 }}>
                  <span>Brand Kit</span>
                  <div className="st2-r2">
                    <button type="button" className="st2-mini" onClick={saveBrandKit}>Save Brand Kit</button>
                    <button type="button" className="st2-mini" disabled={!brandKit} onClick={applyBrandKit}>Apply</button>
                  </div>
                </div>
                <div className="st2-field">
                  <span>Save current design</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input className="st2-input" placeholder="e.g. Pongal Feast Offer" value={draftName} onChange={(e) => setDraftName(e.target.value)} />
                    <button type="button" className="st2-mini" onClick={saveDraft}>Save</button>
                  </div>
                </div>
                {savedDesigns.length === 0 ? (
                  <p style={{ fontSize: 12, color: '#5a4d46', margin: 0 }}>No saved drafts yet.</p>
                ) : (
                  savedDesigns.map((sd) => (
                    <div key={sd.id} className="st2-layer">
                      <div style={{ display: 'grid', cursor: 'pointer' }} onClick={() => { setDesign({ ...sd, elements: sd.elements ?? [] }); notify(`Loaded "${sd.name}".`); }}>
                        <strong style={{ fontSize: 12 }}>{sd.name}</strong>
                        <span style={{ fontSize: 10, color: '#5a4d46' }}>{sd.format}</span>
                      </div>
                      <button type="button" className="st2-mini" onClick={() => deleteDraft(sd.id)}>Del</button>
                    </div>
                  ))
                )}
              </>
            )}
          </aside>

          {/* Draftboard Stage + Floating Mini Toolbar */}
          <section className="st2-stage">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 11.5, color: '#4d413b', fontWeight: 700 }}>
              <span>{activeFormat.label} ({activeFormat.size})</span>
              <span>Double-click any text to edit inline · Drag to reposition</span>
            </div>

            {/* Floating Context Toolbar */}
            {selectedEl ? (
              <div className="st2-float">
                <span>Element</span>
                <button type="button" className="st2-fbtn" onClick={() => updateElement(selectedEl.id, { scale: Math.max(0.5, +(selectedEl.scale - 0.1).toFixed(2)) })}>−</button>
                <span>{Math.round(selectedEl.scale * 100)}%</span>
                <button type="button" className="st2-fbtn" onClick={() => updateElement(selectedEl.id, { scale: Math.min(2, +(selectedEl.scale + 0.1).toFixed(2)) })}>+</button>
                <button type="button" className="st2-fbtn" onClick={() => updateElement(selectedEl.id, { rotation: selectedEl.rotation - 5 })}>↺</button>
                <button type="button" className="st2-fbtn" onClick={() => updateElement(selectedEl.id, { rotation: selectedEl.rotation + 5 })}>↻</button>
                <input type="color" title="Badge color" value={selectedEl.bg.startsWith('#') ? selectedEl.bg : '#ea580c'} onChange={(e) => updateElement(selectedEl.id, { bg: e.target.value, color: readableOn(e.target.value) })} style={{ width: 22, height: 22, border: 0, borderRadius: 99, padding: 0, cursor: 'pointer' }} />
                <button type="button" className="st2-fbtn" onClick={() => duplicateElement(selectedEl.id)}>Copy</button>
                <button type="button" className="st2-fbtn" onClick={() => deleteElement(selectedEl.id)} style={{ background: '#b91c1c' }}>Delete</button>
              </div>
            ) : selectedLayer ? (
              <div className="st2-float">
                <span style={{ textTransform: 'capitalize' }}>{selectedLayer}</span>
                <button type="button" className="st2-fbtn" onClick={() => setLayerField(selectedLayer, { scale: Math.max(0.6, +(design.layers[selectedLayer].scale - 0.1).toFixed(2)) })}>−</button>
                <span>{Math.round(design.layers[selectedLayer].scale * 100)}%</span>
                <button type="button" className="st2-fbtn" onClick={() => setLayerField(selectedLayer, { scale: Math.min(1.6, +(design.layers[selectedLayer].scale + 0.1).toFixed(2)) })}>+</button>
                <button type="button" className="st2-fbtn" onClick={() => setLayerField(selectedLayer, { x: 0, y: 0, scale: 1 })}>Reset</button>
                <button type="button" className="st2-fbtn" onClick={() => setLayerField(selectedLayer, { locked: !design.layers[selectedLayer].locked })}>{design.layers[selectedLayer].locked ? 'Unlock' : 'Lock'}</button>
                <button type="button" className="st2-fbtn" onClick={() => { setLayerField(selectedLayer, { visible: false }); setSelectedLayer(null); }}>Hide</button>
              </div>
            ) : null}

            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 450, overflow: 'auto', padding: '8px 4px' }}>
              <div id="pro-print-target" style={{ transform: `scale(${zoom})`, transformOrigin: 'top center', transition: 'transform 0.15s ease', width: '100%' }}>
                <StudioCanvas
                  design={design}
                  qrPathFn={qrPathFn}
                  selectedLayer={selectedLayer}
                  selectedElementId={selectedElementId}
                  dragEnabled={dragEnabled}
                  onSelectLayer={setSelectedLayer}
                  onSelectElement={setSelectedElementId}
                  onMoveLayer={(id, x, y) => setDesign((d) => ({ ...d, layers: { ...d.layers, [id]: { ...d.layers[id], x, y } } }))}
                  onMoveElement={(id, x, y) => setDesign((d) => ({ ...d, elements: d.elements.map((e) => (e.id === id ? { ...e, x: Math.max(4, Math.min(96, x)), y: Math.max(4, Math.min(96, y)) } : e)) }))}
                  onUpdateElement={updateElement}
                  onDeleteElement={deleteElement}
                  onInlineEdit={(field, value) => updateContent({ [field]: value })}
                  exportRef={exportRef}
                  brandLabel={brandLabel}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
              <Button variant="primary" busy={exporting === 'png'} disabled={exporting !== null} onClick={() => void downloadImage('png')}>Download PNG (2x HD)</Button>
              <Button busy={exporting === 'jpg'} disabled={exporting !== null} onClick={() => void downloadImage('jpg')}>Download JPG</Button>
              <Button onClick={() => window.print()}>Print / PDF</Button>
              <Button onClick={() => void copyCaption()}>Copy Caption</Button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
