import { useRef } from 'react';
import { Button, ExternalButton } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { TextArea } from '../components/Field';
import type { Language, PublicBusiness, PublicMenu } from '../types';
import { comboText } from '../utils/combo';
import { isOpenAt } from '../utils/hours';
import { localized, localizedLang } from '../utils/localized';
import { formatInr, lineTotal } from '../utils/money';
import { isPhone, telHref } from '../utils/phone';
import { NOTE_MAX, buildOrderMessage, orderSubtotal, whatsAppUrl } from '../utils/whatsapp';
import { PhoneIcon, WhatsAppIcon } from './Icons';
import { MenuImage } from './MenuImage';
import { orderName, sameDishes, type CartChange, type CartLine } from './menuModel';
import { QuantityControl } from './QuantityControl';
import { STRINGS, type Strings } from './strings';
import { useFreshOrder } from './useFreshOrder';
import { useNow } from './useNow';

interface Props {
  business: PublicBusiness;
  language: Language;
  tableCode: string | null;
  lines: CartLine[];
  note: string;
  changes: CartChange[];
  sent: boolean;
  fetchMenu: () => Promise<PublicMenu | null>;
  onLatestMenu: (menu: PublicMenu | null) => void;
  onAcceptChanges: () => void;
  onChange: (id: string, by: number) => void;
  onRemove: (ids: string[]) => void;
  onNote: (note: string) => void;
  onSend: () => void;
  onNewOrder: () => void;
  onClose: () => void;
}

export function CartSheet({ business, language, tableCode, lines, note, changes, sent, fetchMenu, onLatestMenu, ...on }: Props) {
  const t = STRINGS[language];
  const { status, check } = useFreshOrder(fetchMenu, onLatestMenu);
  const list = useRef<HTMLUListElement>(null);
  const closed = !isOpenAt(business.openingHours, useNow()) && business.openingHours.some((day) => day.length);

  const orderLines = lines.map(({ item, quantity }) => ({ name: orderName(item), quantity, price: item.price }));
  const url = whatsAppUrl(business.whatsapp, buildOrderMessage({ restaurantName: business.name, tableCode, lines: orderLines, note }));
  const canSend = status === 'ready' && changes.length === 0;

  return (
    <Dialog title={t.yourOrder} variant="sheet" closeLabel={t.close} onClose={on.onClose} className="pm-sheet">
      <div className="pm-cart">
        {tableCode && <p className="pm-cart-table">{t.table(tableCode)}</p>}
        <ChangesNotice changes={changes} language={language} t={t} onAccept={on.onAcceptChanges} />

        {lines.length === 0 ? <p className="pm-cart-empty">{t.emptyOrder}</p> : (
          <>
            <ul className="pm-lines" ref={list} tabIndex={-1}>
              {lines.map(({ item, quantity }) => {
                const name = localized(language, item.nameEn, item.nameTa);
                return (
                  <li key={item.id}>
                    <MenuImage path={item.imagePath ?? item.dishes?.find((dish) => dish.imagePath)?.imagePath ?? null} width={56} height={56} className="pm-line-photo" />
                    <span className="pm-line-name" lang={localizedLang(language, item.nameTa)}>{name}</span>
                    <strong className="pm-price">{formatInr(lineTotal(item.price, quantity))}</strong>
                    <span className="pm-line-each">{t.each(formatInr(item.price))}</span>
                    {item.dishes && <span className="pm-line-dishes" lang={language}>{comboText(item.dishes, (dish) => localized(language, dish.nameEn, dish.nameTa))}</span>}
                    <div className="pm-line-actions">
                      <button
                        type="button" className="pm-remove" aria-label={t.removeNamed(name)}
                        onClick={() => { on.onRemove([item.id]); list.current?.focus(); }}
                      >
                        {t.remove}
                      </button>
                      <QuantityControl id={item.id} name={name} quantity={quantity} onChange={on.onChange} t={t} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="pm-subtotal"><span>{t.subtotal}</span><strong>{formatInr(orderSubtotal(orderLines))}</strong></p>
            <TextArea label={t.note} hint={`${note.length} / ${NOTE_MAX}`} rows={2} maxLength={NOTE_MAX} placeholder={t.noteExample} value={note} onChange={(event) => on.onNote(event.target.value)} />

            <div className="pm-send">
              {closed && <p className="pm-hint">{t.closedWarning}</p>}
              {url === null ? <CallInstead phone={business.phone} t={t} /> : (
                <>
                  <p className="sr-only" role="status">{status === 'checking' ? t.checking : ''}</p>
                  {status === 'failed' && <div className="pm-hint pm-check-failed" role="alert"><p>{t.checkFailed}</p><Button onClick={check}>{t.retry}</Button></div>}
                  {/* Always the same link, so focus survives while prices are rechecked; without href it cannot be followed. */}
                  <ExternalButton variant="primary" className="pm-whatsapp" href={canSend ? url : undefined} role="link" tabIndex={0} aria-disabled={!canSend} onClick={() => { if (canSend) on.onSend(); }}>
                    {status === 'checking' ? t.checking : <><WhatsAppIcon />{t.send}</>}
                  </ExternalButton>
                  <p className="pm-send-info">{t.sendInfo}</p>
                  {sent && <div className="pm-after-send" role="status"><p>{t.afterSend}</p><Button onClick={on.onNewOrder}>{t.newOrder}</Button></div>}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}

function ChangesNotice({ changes, language, t, onAccept }: { changes: CartChange[]; language: Language; t: Strings; onAccept: () => void }) {
  if (!changes.length) return null;
  const describe = (change: CartChange) => {
    const name = change.item && localized(language, change.item.nameEn, change.item.nameTa);
    if (change.kind === 'changed') {
      const { from, item } = change;
      return [
        from.price !== item.price && t.priceChanged(name ?? '', formatInr(from.price), formatInr(item.price)),
        !sameDishes(from, item) && t.contentsChanged(name ?? '', comboText(item.dishes ?? [], (dish) => localized(language, dish.nameEn, dish.nameTa))),
      ].filter(Boolean).join(' ');
    }
    return change.kind === 'soldOut' ? t.becameSoldOut(name ?? '') : t.wasRemoved(name);
  };
  return (
    <div className="pm-changes" role="alert">
      <h3>{t.changesTitle}</h3>
      <ul>{changes.map((change) => <li key={change.id}>{describe(change)}</li>)}</ul>
      <Button onClick={onAccept}>{t.acceptChanges}</Button>
    </div>
  );
}

function CallInstead({ phone, t }: { phone: string; t: Strings }) {
  if (!isPhone(phone)) return <p className="pm-hint">{t.askStaff}</p>;
  return (
    <>
      <p className="pm-hint">{t.callInstead}</p>
      <a className="btn btn-primary" href={telHref(phone)}><PhoneIcon />{t.call(phone)}</a>
    </>
  );
}
