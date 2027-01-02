import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { fontFamilyFor } from './presets';
import { readableOn, type CustomElement, type LayerId, type StudioDesign } from './types';

interface Props {
  design: StudioDesign;
  qrPathFn: (url: string) => { size: number; path: string };
  selectedLayer: LayerId | null;
  selectedElementId: string | null;
  dragEnabled: boolean;
  onSelectLayer: (id: LayerId | null) => void;
  onSelectElement: (id: string | null) => void;
  onMoveLayer: (id: LayerId, x: number, y: number) => void;
  onMoveElement: (id: string, x: number, y: number) => void;
  onUpdateElement: (id: string, patch: Partial<CustomElement>) => void;
  onDeleteElement: (id: string) => void;
  onInlineEdit: (field: 'businessName' | 'badge' | 'headline' | 'subtitle' | 'price' | 'phone', value: string) => void;
  exportRef: React.RefObject<HTMLDivElement | null>;
  brandLabel: string;
}

function QrBlock({
  url,
  qrPathFn,
  size,
  style,
  accent,
  ink,
}: {
  url: string;
  qrPathFn: (url: string) => { size: number; path: string };
  size: number;
  style: StudioDesign['style']['qrStyle'];
  accent: string;
  ink: string;
}) {
  const { size: vb, path } = useMemo(() => qrPathFn(url || 'https://septaspark.in'), [qrPathFn, url]);
  const isDark = style === 'dark';
  const bg = isDark ? '#1f1d1b' : '#ffffff';
  const fg = isDark ? '#fff9f5' : ink;
  const labelColor = readableOn('#ffffff') === '#1f1d1b' && accent.toLowerCase() === '#e0bd74' ? '#8a6a1c' : accent;
  const wrapStyle: React.CSSProperties =
    style === 'plain'
      ? { display: 'inline-flex', background: '#fff', padding: 4, borderRadius: 6 }
      : style === 'badge'
        ? { display: 'inline-flex', flexDirection: 'column', alignItems: 'center', background: '#fff', padding: 7, borderRadius: 12, border: `2px solid ${accent}`, boxShadow: '0 8px 20px -10px rgba(0,0,0,0.3)' }
        : { display: 'inline-flex', background: bg, padding: 7, borderRadius: 12, border: `1px solid ${isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.1)'}`, boxShadow: '0 8px 18px -10px rgba(0,0,0,0.26)' };

  return (
    <div style={wrapStyle}>
      <svg viewBox={`0 0 ${vb} ${vb}`} width={size} height={size} role="img" aria-label="Scannable QR code">
        <rect width={vb} height={vb} fill={bg} />
        <path d={path} fill={fg} />
      </svg>
      {style === 'badge' && (
        <span style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.1em', color: labelColor, marginTop: 3 }}>SCAN ME</span>
      )}
    </div>
  );
}

function TextureOverlay({ kind, color }: { kind: StudioDesign['style']['texture']; color: string }) {
  if (kind === 'none') return null;
  if (kind === 'dots') {
    return (
      <div
        aria-hidden="true"
        style={{
          position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.2,
          backgroundImage: `radial-gradient(${color} 1px, transparent 1px)`,
          backgroundSize: '16px 16px',
        }}
      />
    );
  }
  if (kind === 'grid') {
    return (
      <div
        aria-hidden="true"
        style={{
          position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.14,
          backgroundImage: `linear-gradient(${color} 1px, transparent 1px), linear-gradient(90deg, ${color} 1px, transparent 1px)`,
          backgroundSize: '24px 24px',
        }}
      />
    );
  }
  if (kind === 'double') {
    return (
      <div
        aria-hidden="true"
        style={{
          position: 'absolute', inset: 10, pointerEvents: 'none',
          border: `1.5px solid ${color}`, borderRadius: 12, opacity: 0.48,
          boxShadow: `inset 0 0 0 4px transparent, inset 0 0 0 5px ${color}`,
        }}
      />
    );
  }
  return (
    <div aria-hidden="true" style={{ position: 'absolute', inset: 10, pointerEvents: 'none', opacity: 0.6 }}>
      <div style={{ position: 'absolute', top: 0, left: 0, width: 22, height: 22, borderTop: `3px solid ${color}`, borderLeft: `3px solid ${color}` }} />
      <div style={{ position: 'absolute', top: 0, right: 0, width: 22, height: 22, borderTop: `3px solid ${color}`, borderRight: `3px solid ${color}` }} />
      <div style={{ position: 'absolute', bottom: 0, left: 0, width: 22, height: 22, borderBottom: `3px solid ${color}`, borderLeft: `3px solid ${color}` }} />
      <div style={{ position: 'absolute', bottom: 0, right: 0, width: 22, height: 22, borderBottom: `3px solid ${color}`, borderRight: `3px solid ${color}` }} />
    </div>
  );
}

/** Authentic high-contrast Indian FSSAI Veg / Non-Veg mark — white square backdrop so it pops on dark themes. */
function FssaiMark({ nonVeg }: { nonVeg: boolean }) {
  const c = nonVeg ? '#dc2626' : '#15803d';
  return (
    <span
      title={nonVeg ? 'Non-Veg' : 'Pure Veg'}
      style={{
        width: 12, height: 12, background: '#ffffff',
        border: `1.5px solid ${c}`, borderRadius: 2,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: 99, background: c }} />
    </span>
  );
}

export function StudioCanvas({
  design,
  qrPathFn,
  selectedLayer,
  selectedElementId,
  dragEnabled,
  onSelectLayer,
  onSelectElement,
  onMoveLayer,
  onMoveElement,
  onUpdateElement,
  onDeleteElement,
  onInlineEdit,
  exportRef,
  brandLabel,
}: Props) {
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const dragLayer = useRef<{ id: LayerId; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const dragEl = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const { content, style, format, layers, elements } = design;
  const { palette } = style;
  const fonts = fontFamilyFor(style.font);
  const items = content.itemsText.split('\n').map((s) => s.trim()).filter(Boolean);
  const bgGradient = `linear-gradient(${palette.angle}deg, ${palette.bg1} 0%, ${palette.bg2} 100%)`;

  const isLightInk = readableOn(palette.bg1) === '#fff9f5';
  const itemTextColor = palette.surface === '#ffffff' ? '#1f1d1b' : palette.ink;
  const pillInk = readableOn(palette.accent);
  const badgeInk = readableOn(palette.badgeBg);

  const editableText = (
    field: 'businessName' | 'badge' | 'headline' | 'subtitle' | 'price' | 'phone',
    value: string,
    textStyle?: React.CSSProperties,
  ) => {
    const active = editingKey === field;
    return (
      <span
        contentEditable={active}
        suppressContentEditableWarning
        onDoubleClick={(e) => {
          e.stopPropagation();
          setEditingKey(field);
        }}
        onBlur={(e) => {
          const next = (e.currentTarget.textContent ?? '').trim();
          if (next && next !== value) onInlineEdit(field, next);
          setEditingKey(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && field !== 'subtitle') {
            e.preventDefault();
            (e.currentTarget as HTMLElement).blur();
          }
          if (e.key === 'Escape') {
            setEditingKey(null);
          }
        }}
        title="Double-click to edit directly on poster"
        style={{
          outline: active ? '2px solid #ea580c' : 'none',
          borderRadius: active ? 4 : 0,
          background: active ? 'rgba(255,255,255,0.22)' : 'transparent',
          cursor: active ? 'text' : 'inherit',
          display: 'inline-block',
          minWidth: 16,
          ...textStyle,
        }}
      >
        {value}
      </span>
    );
  };

  const layerWrap = (id: LayerId, children: ReactNode, extra?: React.CSSProperties) => {
    const l = layers[id];
    if (!l.visible) return null;
    const isSel = selectedLayer === id && !selectedElementId;
    const isEditingInside = editingKey !== null && (id === 'headline' || id === 'subtitle' || id === 'badge' || id === 'price' || id === 'header' || id === 'footer');

    const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      onSelectElement(null);
      onSelectLayer(id);
      if (!dragEnabled || l.locked || isEditingInside) return;
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
      dragLayer.current = { id, startX: e.clientX, startY: e.clientY, origX: l.x, origY: l.y };
    };
    const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
      const st = dragLayer.current;
      if (!st || st.id !== id) return;
      onMoveLayer(id, Math.round(st.origX + (e.clientX - st.startX)), Math.round(st.origY + (e.clientY - st.startY)));
    };
    const handlePointerUp = () => { dragLayer.current = null; };

    return (
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{
          position: 'relative',
          transform: `translate(${l.x}px, ${l.y}px) scale(${l.scale})`,
          transformOrigin: style.align === 'center' ? 'center' : style.align === 'right' ? 'right center' : 'left center',
          outline: isSel ? '2px dashed #ea580c' : '1px dashed transparent',
          outlineOffset: 3,
          borderRadius: 6,
          cursor: dragEnabled && !l.locked ? 'grab' : 'pointer',
          touchAction: dragEnabled && !l.locked ? 'none' : 'auto',
          zIndex: isSel ? 20 : 5,
          ...extra,
        }}
      >
        {children}
      </div>
    );
  };

  const renderCustomElements = () =>
    elements.map((el) => {
      const isSel = selectedElementId === el.id;
      const isEditing = editingKey === `el_${el.id}`;
      const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
        e.stopPropagation();
        onSelectLayer(null);
        onSelectElement(el.id);
        if (!dragEnabled || el.locked || isEditing) return;
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        dragEl.current = { id: el.id, startX: e.clientX, startY: e.clientY, origX: el.x, origY: el.y };
      };
      const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
        const st = dragEl.current;
        if (!st || st.id !== el.id) return;
        onMoveElement(el.id, Math.round(st.origX + (e.clientX - st.startX)), Math.round(st.origY + (e.clientY - st.startY)));
      };
      const onUp = () => { dragEl.current = null; };

      const common: React.CSSProperties = {
        position: 'absolute',
        left: `${el.x}%`,
        top: `${el.y}%`,
        transform: `translate(-50%, -50%) scale(${el.scale}) rotate(${el.rotation}deg)`,
        zIndex: isSel ? 45 : 30,
        outline: isSel ? '2px dashed #ea580c' : 'none',
        outlineOffset: 3,
        cursor: dragEnabled && !el.locked ? 'grab' : 'pointer',
        touchAction: dragEnabled && !el.locked ? 'none' : 'auto',
      };

      if (el.kind === 'divider') {
        return (
          <div key={el.id} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} style={{ ...common, width: '60%', padding: '6px 0' }}>
            <div style={{ height: 3, borderRadius: 99, background: el.bg }} />
          </div>
        );
      }

      const boxStyle: React.CSSProperties =
        el.kind === 'coupon'
          ? { padding: '8px 14px', borderRadius: 10, border: `2px dashed ${el.color}`, background: el.bg, color: el.color, fontWeight: 900, fontSize: 12, letterSpacing: '0.08em', boxShadow: '0 8px 18px -8px rgba(0,0,0,0.28)' }
          : el.kind === 'trust'
            ? { padding: '5px 12px', borderRadius: 99, border: '1px solid rgba(0,0,0,0.12)', background: el.bg, color: el.color, fontWeight: 800, fontSize: 11, boxShadow: '0 6px 14px -6px rgba(0,0,0,0.22)' }
            : el.kind === 'text'
              ? { padding: '4px 8px', background: el.bg, color: el.color, fontWeight: 700, fontSize: 11 }
              : { padding: '6px 12px', borderRadius: 8, background: el.bg, color: el.color, fontWeight: 900, fontSize: 12, letterSpacing: '0.07em', boxShadow: '0 10px 20px -10px rgba(0,0,0,0.38)' };

      return (
        <div
          key={el.id}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onDoubleClick={(e) => { e.stopPropagation(); setEditingKey(`el_${el.id}`); }}
          style={common}
        >
          <div style={boxStyle}>
            <span
              contentEditable={isEditing}
              suppressContentEditableWarning
              onBlur={(e) => {
                const next = (e.currentTarget.textContent ?? '').trim();
                if (next) onUpdateElement(el.id, { text: next });
                setEditingKey(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); (e.currentTarget as HTMLElement).blur(); }
              }}
              style={{ outline: 'none' }}
            >
              {el.text}
            </span>
          </div>
          {isSel && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onDeleteElement(el.id); }}
              title="Remove element"
              style={{
                position: 'absolute', top: -10, right: -10, width: 18, height: 18, borderRadius: 99,
                border: '1px solid #fff', background: '#dc2626', color: '#fff', fontSize: 11, fontWeight: 900,
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', lineHeight: 1,
              }}
            >
              ×
            </button>
          )}
        </div>
      );
    });

  const renderLogo = () => {
    if (!content.logoUrl) return null;
    const br = style.logoShape === 'circle' ? '999px' : style.logoShape === 'rounded' ? '10px' : '2px';
    return (
      <img
        src={content.logoUrl}
        alt=""
        style={{ width: style.logoSize, height: style.logoSize, borderRadius: br, objectFit: 'cover', flexShrink: 0, border: `1px solid ${palette.border}` }}
      />
    );
  };

  const renderPrice = () => {
    if (!content.price.trim()) return null;
    if (style.priceStyle === 'pill') {
      return (
        <span style={{ display: 'inline-block', padding: '7px 16px', borderRadius: 99, background: palette.accent, color: pillInk, fontWeight: 900, fontSize: 17, boxShadow: '0 8px 18px -10px rgba(0,0,0,0.35)' }}>
          {editableText('price', content.price)}
        </span>
      );
    }
    if (style.priceStyle === 'tag') {
      return (
        <span style={{ display: 'inline-block', padding: '6px 13px', borderRadius: 8, background: isLightInk ? 'rgba(255,255,255,0.92)' : palette.surface, border: `2px solid ${palette.accent}`, color: isLightInk ? '#1f1d1b' : palette.accent, fontWeight: 900, fontSize: 17 }}>
          {editableText('price', content.price)}
        </span>
      );
    }
    return <span style={{ fontWeight: 900, fontSize: 21, color: palette.accent, fontFamily: fonts.heading }}>{editableText('price', content.price)}</span>;
  };

  const renderItems = (max = 5) => (
    <div style={{ display: 'grid', gap: 5 }}>
      {items.slice(0, max).map((it, i) => {
        const isNonVeg = /^\*/.test(it);
        const clean = it.replace(/^\*\s*/, '');
        const [en, ta] = clean.split('|').map((s) => s.trim());
        return (
          <div
            key={i}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              fontSize: style.bodySize - 1, fontWeight: 600,
              padding: '6px 10px', borderRadius: 9,
              background: palette.surface, border: `1px solid ${palette.border}`,
              color: itemTextColor,
              justifyContent: style.align === 'center' ? 'center' : style.align === 'right' ? 'flex-end' : 'flex-start',
            }}
          >
            {style.showVegDots && <FssaiMark nonVeg={isNonVeg} />}
            <span>{en}{ta ? ` · ${ta}` : ''}</span>
          </div>
        );
      })}
    </div>
  );

  const shellStyle = (w: number | string): React.CSSProperties => ({
    width: w,
    position: 'relative',
    overflow: 'hidden',
    borderRadius: style.radius,
    background: bgGradient,
    color: palette.ink,
    border: `1px solid ${palette.border}`,
    fontFamily: fonts.body,
    textAlign: style.align,
    boxShadow: '0 22px 48px -20px rgba(20,16,14,0.38)',
  });

  const photoBg = layers.photo.visible && content.photoUrl && format !== 'tents' && format !== 'card' ? (
    <>
      <img
        src={content.photoUrl}
        alt=""
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: style.photoOpacity, pointerEvents: 'none' }}
      />
      <div
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, background: bgGradient, opacity: style.photoOverlay, pointerEvents: 'none' }}
      />
    </>
  ) : null;

  const cutMarks = style.showCutMarks ? (
    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', border: '1.5px dashed rgba(0,0,0,0.35)', borderRadius: style.radius, zIndex: 40 }} />
  ) : null;

  if (format === 'card') {
    return (
      <div ref={exportRef} onPointerDown={() => { onSelectLayer(null); onSelectElement(null); }} style={{ display: 'grid', gap: 16, width: '100%', maxWidth: 460, margin: '0 auto' }}>
        <div style={{ ...shellStyle('100%'), aspectRatio: '1.75 / 1', padding: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <TextureOverlay kind={style.texture} color={palette.accent} />
          {cutMarks}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 2 }}>
            {layerWrap('badge', <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', color: palette.accent }}>{editableText('badge', content.badge)}</span>)}
            <span style={{ fontSize: 10, color: palette.muted }}>{content.location}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative', zIndex: 2 }}>
            {renderLogo()}
            <div>
              {layerWrap('header', <div style={{ fontSize: 22, fontWeight: 900, fontFamily: fonts.heading, letterSpacing: `${style.letterSpacing}em` }}>{editableText('businessName', content.businessName)}</div>)}
              {layerWrap('headline', <div style={{ fontSize: 12, color: palette.muted, marginTop: 3 }}>{editableText('headline', content.headline)}</div>)}
            </div>
          </div>
          {layerWrap('footer', <div style={{ fontSize: 12, fontWeight: 700, color: palette.accent }}>{editableText('phone', content.phone)}{content.handle ? ` · ${content.handle}` : ''}</div>)}
          {renderCustomElements()}
        </div>

        <div style={{ width: '100%', aspectRatio: '1.75 / 1', borderRadius: style.radius, padding: 20, background: '#fff9f5', color: '#1f1d1b', border: `1px solid ${palette.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, position: 'relative', boxShadow: '0 14px 28px -14px rgba(0,0,0,0.2)' }}>
          {cutMarks}
          <div style={{ display: 'grid', gap: 6, textAlign: 'left' }}>
            <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', color: palette.accent === '#e0bd74' ? '#8a6a1c' : palette.accent }}>SCAN FOR MENU &amp; QUOTES</span>
            <strong style={{ fontSize: 18, fontFamily: fonts.heading, lineHeight: 1.15 }}>{content.businessName}</strong>
            <span style={{ fontSize: 12, color: '#5a4d46' }}>{content.subtitle.slice(0, 74)}</span>
            <span style={{ fontSize: 11, fontWeight: 700 }}>{content.phone}</span>
          </div>
          {layerWrap('qr', <QrBlock url={content.qrUrl} qrPathFn={qrPathFn} size={Math.min(112, style.qrSize + 10)} style={style.qrStyle} accent={palette.accent} ink="#1f1d1b" />)}
        </div>
      </div>
    );
  }

  if (format === 'tents') {
    return (
      <div ref={exportRef} onPointerDown={() => { onSelectLayer(null); onSelectElement(null); }} style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, width: '100%', maxWidth: 500, margin: '0 auto', padding: 10, background: '#fff', borderRadius: 12 }}>
        {items.slice(0, 4).map((it, i) => {
          const isNonVeg = /^\*/.test(it);
          const clean = it.replace(/^\*\s*/, '');
          const [en, ta] = clean.split('|').map((s) => s.trim());
          return (
            <div key={i} style={{ background: bgGradient, color: palette.ink, border: `1.5px solid ${palette.border}`, borderRadius: 12, padding: 14, textAlign: 'center', display: 'grid', gap: 6, position: 'relative' }}>
              <TextureOverlay kind={style.texture} color={palette.accent} />
              <div style={{ borderBottom: `1px dashed ${palette.border}`, paddingBottom: 4, fontSize: 9, fontWeight: 800, color: palette.accent, letterSpacing: '0.12em', position: 'relative' }}>FOLD HERE</div>
              <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, position: 'relative' }}>
                {style.showVegDots && <FssaiMark nonVeg={isNonVeg} />}
                <strong style={{ fontSize: 15, fontFamily: fonts.heading }}>{en}</strong>
              </div>
              {ta && <div style={{ fontSize: 12, color: palette.muted, position: 'relative' }}>{ta}</div>}
              <div style={{ fontSize: 9, color: palette.accent, fontWeight: 700, position: 'relative' }}>{content.businessName}</div>
            </div>
          );
        })}
      </div>
    );
  }

  if (format === 'brochure') {
    return (
      <div ref={exportRef} onPointerDown={() => { onSelectLayer(null); onSelectElement(null); }} style={{ ...shellStyle('100%'), maxWidth: 480, margin: '0 auto', padding: 26, display: 'grid', gap: 16 }}>
        {photoBg}
        <TextureOverlay kind={style.texture} color={palette.accent} />
        {cutMarks}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${palette.border}`, paddingBottom: 12, position: 'relative', zIndex: 2 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left' }}>
            {renderLogo()}
            <div>
              {layerWrap('badge', <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', color: palette.accent }}>{editableText('badge', content.badge)}</div>)}
              {layerWrap('header', <div style={{ fontSize: 21, fontWeight: 900, fontFamily: fonts.heading }}>{editableText('businessName', content.businessName)}</div>)}
            </div>
          </div>
          {layerWrap('qr', <QrBlock url={content.qrUrl} qrPathFn={qrPathFn} size={Math.min(82, style.qrSize - 16)} style={style.qrStyle} accent={palette.accent} ink="#1f1d1b" />)}
        </div>
        {layerWrap('headline', <div style={{ fontSize: style.headlineSize - 4, fontWeight: 900, fontFamily: fonts.heading, lineHeight: 1.08, textTransform: style.uppercase ? 'uppercase' : 'none' }}>{editableText('headline', content.headline)}</div>)}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, position: 'relative', zIndex: 2 }}>
          {content.tiers.map((tier, idx) => (
            <div key={tier.name} style={{ padding: 12, borderRadius: 12, background: palette.surface, border: idx === 1 ? `2px solid ${palette.accent}` : `1px solid ${palette.border}`, color: itemTextColor, display: 'grid', gap: 4, textAlign: 'left' }}>
              <span style={{ fontSize: 10, fontWeight: 800, color: palette.accent, letterSpacing: '0.06em' }}>{tier.name.toUpperCase()}</span>
              <strong style={{ fontSize: 19, fontFamily: fonts.heading }}>{tier.price}</strong>
              <span style={{ fontSize: 10, color: palette.muted, lineHeight: 1.35 }}>{tier.note}</span>
            </div>
          ))}
        </div>
        {layerWrap('items', renderItems(4))}
        {layerWrap('footer', (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, fontWeight: 700, paddingTop: 10, borderTop: `1px solid ${palette.border}` }}>
            <span>{content.location}</span>
            <span style={{ color: palette.accent }}>{editableText('phone', content.phone)}</span>
          </div>
        ))}
        {renderCustomElements()}
      </div>
    );
  }

  const dims: Record<string, { w: string; aspect: string; pad: number; maxW: number }> = {
    square: { w: '100%', aspect: '1 / 1', pad: 28, maxW: 460 },
    portrait: { w: '100%', aspect: '4 / 5', pad: 28, maxW: 420 },
    story: { w: '100%', aspect: '9 / 16', pad: 26, maxW: 320 },
    banner: { w: '100%', aspect: '16 / 9', pad: 24, maxW: 540 },
    feast: { w: '100%', aspect: '3 / 4', pad: 28, maxW: 430 },
  };
  const d = dims[format] ?? dims.square!;

  return (
    <div
      ref={exportRef}
      onPointerDown={() => { onSelectLayer(null); onSelectElement(null); }}
      style={{
        ...shellStyle(d.w),
        maxWidth: d.maxW,
        aspectRatio: d.aspect,
        margin: '0 auto',
        padding: d.pad,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      {photoBg}
      <TextureOverlay kind={style.texture} color={palette.accent} />
      {cutMarks}

      {/* Top Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, position: 'relative', zIndex: 2 }}>
        {layerWrap('header', (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {renderLogo()}
            <span style={{ fontWeight: 800, fontSize: 14, fontFamily: fonts.heading }}>{editableText('businessName', content.businessName)}</span>
          </div>
        ))}
        {layerWrap('badge', (
          <span style={{ padding: '4px 11px', borderRadius: 99, fontSize: 10, fontWeight: 800, letterSpacing: '0.07em', background: palette.badgeBg, color: badgeInk }}>
            {editableText('badge', content.badge)}
          </span>
        ))}
      </div>

      {/* Main Content */}
      <div style={{ display: 'grid', gap: format === 'banner' ? 8 : 11, position: 'relative', zIndex: 2, margin: 'auto 0' }}>
        {layerWrap('headline', (
          <div style={{
            fontSize: format === 'banner' ? Math.max(20, style.headlineSize - 6) : style.headlineSize,
            fontWeight: 900,
            lineHeight: 1.05,
            fontFamily: fonts.heading,
            letterSpacing: `${style.letterSpacing}em`,
            textTransform: style.uppercase ? 'uppercase' : 'none',
          }}>
            {editableText('headline', content.headline)}
          </div>
        ))}
        {layerWrap('subtitle', (
          <div style={{ fontSize: style.bodySize, color: palette.muted, lineHeight: 1.45 }}>
            {editableText('subtitle', content.subtitle)}
          </div>
        ))}
        {format === 'banner' ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            {layerWrap('price', renderPrice())}
            {layerWrap('qr', <QrBlock url={content.qrUrl} qrPathFn={qrPathFn} size={Math.min(78, style.qrSize - 14)} style={style.qrStyle} accent={palette.accent} ink="#1f1d1b" />)}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: layers.qr.visible && format !== 'story' ? '1fr auto' : '1fr', gap: 12, alignItems: 'end' }}>
            {layerWrap('items', renderItems(format === 'story' ? 4 : 5))}
            {format !== 'story' && layerWrap('qr', <QrBlock url={content.qrUrl} qrPathFn={qrPathFn} size={style.qrSize} style={style.qrStyle} accent={palette.accent} ink="#1f1d1b" />)}
          </div>
        )}
        {format === 'story' && (
          <div style={{ display: 'grid', justifyItems: style.align === 'center' ? 'center' : style.align === 'right' ? 'end' : 'start', gap: 8, marginTop: 4 }}>
            {layerWrap('qr', <QrBlock url={content.qrUrl} qrPathFn={qrPathFn} size={style.qrSize} style={style.qrStyle} accent={palette.accent} ink="#1f1d1b" />)}
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderTop: `1px solid ${palette.border}`, paddingTop: 10, position: 'relative', zIndex: 2 }}>
        {format !== 'banner' ? layerWrap('price', renderPrice()) : <span style={{ fontSize: 11, fontWeight: 700, color: palette.muted }}>{content.location}</span>}
        {layerWrap('footer', (
          <span style={{ fontSize: 11, fontWeight: 700, color: palette.muted }}>
            {editableText('phone', content.phone)}{style.showBrandFooter ? ` · ${brandLabel}` : ''}
          </span>
        ))}
      </div>

      {/* Unlimited draggable / inline-editable Elements */}
      {renderCustomElements()}
    </div>
  );
}
